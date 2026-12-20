"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  calculateShippingQuote,
  getCountryByCode,
  type ShippingZoneConfig,
} from "@/lib/shipping";
import { initiateSTKPush } from "@/lib/services/mpesa";
import {
  initializePaystackTransaction,
  verifyPaystackTransaction,
} from "@/lib/services/paystack";

export interface CheckoutCartLine {
  productId: string;
  size: string;
  quantity: number;
}

export interface ProcessCheckoutResult {
  success: boolean;
  orderNumber?: string;
  trackingToken?: string;
  authorizationUrl?: string;
  warning?: string;
  error?: string;
  triggerSync?: boolean;
}

interface DbVariantJoin {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string;
  price_adjustment_cents: number;
  stock_quantity: number;
  is_active: boolean;
  products:
    | {
        id: string;
        name: string;
        base_price_cents: number;
        sale_price_cents: number | null;
        cost_price_cents: number;
        weight_grams: number;
        image_src: string;
        is_active: boolean;
      }
    | {
        id: string;
        name: string;
        base_price_cents: number;
        sale_price_cents: number | null;
        cost_price_cents: number;
        weight_grams: number;
        image_src: string;
        is_active: boolean;
      }[]
    | null;
}

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear().toString().slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `NY047-${y}${m}${d}-${rand}`;
}

export async function processCheckout(
  formData: FormData,
  cartLines: CheckoutCartLine[],
  expectedTotalCents: number
): Promise<ProcessCheckoutResult> {
  if (!Array.isArray(cartLines) || cartLines.length === 0) {
    return { success: false, error: "Your bag is empty." };
  }

  // 1. Parse & sanitize form inputs
  const deliveryMethod =
    formData.get("deliveryMethod") === "pickup" ? "pickup" : "delivery";
  const paymentMethodRaw = String(formData.get("paymentMethod") || "mpesa");
  const paymentMethod = (
    ["mpesa", "card", "google_pay", "apple_pay"].includes(paymentMethodRaw)
      ? paymentMethodRaw
      : "mpesa"
  ) as "mpesa" | "card" | "google_pay" | "apple_pay";

  const customerName = String(formData.get("customerName") || "").trim();
  const customerEmail = String(formData.get("customerEmail") || "").trim().toLowerCase();
  const customerPhone = String(formData.get("customerPhone") || "").replace(/\s+/g, "");
  const recipientName =
    String(formData.get("recipientName") || "").trim() || customerName;
  const recipientPhone =
    String(formData.get("recipientPhone") || "").replace(/\s+/g, "") ||
    customerPhone;

  const countryCode =
    deliveryMethod === "pickup"
      ? "KE"
      : String(formData.get("countryCode") || "KE").trim().toUpperCase();
  const countryMeta = getCountryByCode(countryCode);
  const city =
    deliveryMethod === "pickup"
      ? "Nairobi"
      : String(formData.get("city") || "").trim();
  const postalCode = String(formData.get("postalCode") || "").trim() || null;
  const streetAddress =
    deliveryMethod === "pickup"
      ? "Nairobi Yetu Studio Pickup"
      : String(formData.get("streetAddress") || "").trim();
  const apartmentDetails =
    String(formData.get("apartmentDetails") || "").trim() || null;
  const coordinatesStr = String(formData.get("coordinates") || "").trim() || null;
  const notes = String(formData.get("notes") || "").trim() || null;

  // Strict server-side input validation
  if (customerName.length < 2) {
    return { success: false, error: "Please enter your full name." };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customerEmail)) {
    return { success: false, error: "Please enter a valid email address for your receipt." };
  }
  if (customerPhone.length < 7) {
    return { success: false, error: "Please enter a valid phone number." };
  }
  if (deliveryMethod === "delivery") {
    if (!streetAddress || streetAddress.length < 3) {
      return { success: false, error: "Please enter your street address or delivery pin." };
    }
    if (!city || city.length < 2) {
      return { success: false, error: "Please enter your destination city." };
    }
    if (countryMeta.postalRequired && !postalCode) {
      return {
        success: false,
        error: `A postal / ZIP code is required for international courier delivery to ${countryMeta.name}.`,
      };
    }
  }
  if (paymentMethod === "mpesa" && countryCode !== "KE") {
    return {
      success: false,
      error: "M-Pesa Express is available for Kenya orders. Please select Card, Apple Pay, or Google Pay for international delivery.",
    };
  }

  let parsedCoords: { lat: number; lng: number } | null = null;
  if (coordinatesStr) {
    const [lat, lng] = coordinatesStr.split(",").map(Number);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      parsedCoords = { lat, lng };
    }
  }

  const supabase = createSupabaseAdminClient();

  try {
    // 2. Fetch authoritative catalog variants + shipping zones from Supabase
    const productIds = Array.from(new Set(cartLines.map((c) => c.productId)));

    const [{ data: variants, error: varErr }, { data: zonesData }] =
      await Promise.all([
        supabase
          .from("variants")
          .select(
            "id, product_id, sku, size, color, price_adjustment_cents, stock_quantity, is_active, products(id, name, base_price_cents, sale_price_cents, cost_price_cents, weight_grams, image_src, is_active)"
          )
          .in("product_id", productIds),
        supabase.from("shipping_zones").select("*").eq("is_active", true),
      ]);

    if (varErr || !variants || variants.length === 0) {
      console.error("[CHECKOUT_VARIANT_FETCH]", varErr);
      return {
        success: false,
        error: "Unable to verify live inventory right now. Please try again.",
      };
    }

    const typedVariants = variants as unknown as DbVariantJoin[];
    let subtotalCents = 0;
    let itemsWeightGrams = 0;

    const orderItemsPayload: {
      product_id: string;
      variant_id: string;
      sku: string;
      product_name: string;
      variant_label: string;
      size: string;
      color: string;
      image_src: string | null;
      quantity: number;
      unit_price_cents: number;
      unit_cost_cents: number;
      unit_weight_grams: number;
    }[] = [];

    for (const line of cartLines) {
      const qty = Math.floor(Number(line.quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
        return { success: false, error: "Invalid item quantity (1–25 allowed per line)." };
      }

      const dbVar = typedVariants.find(
        (v) => v.product_id === line.productId && v.size === line.size
      );
      if (!dbVar || !dbVar.is_active) {
        return {
          success: false,
          error: "One of the selected items is no longer available.",
          triggerSync: true,
        };
      }

      const prod = Array.isArray(dbVar.products)
        ? dbVar.products[0]
        : dbVar.products;
      if (!prod || !prod.is_active) {
        return {
          success: false,
          error: "One of the selected products has been retired.",
          triggerSync: true,
        };
      }

      if (dbVar.stock_quantity < qty) {
        return {
          success: false,
          error:
            dbVar.stock_quantity === 0
              ? `${prod.name} (Size ${dbVar.size}) just sold out.`
              : `Only ${dbVar.stock_quantity} left for ${prod.name} (Size ${dbVar.size}).`,
          triggerSync: true,
        };
      }

      const effectiveBase = prod.sale_price_cents ?? prod.base_price_cents;
      const unitPriceCents = effectiveBase + (dbVar.price_adjustment_cents ?? 0);
      subtotalCents += unitPriceCents * qty;
      itemsWeightGrams += (prod.weight_grams || 350) * qty;

      orderItemsPayload.push({
        product_id: prod.id,
        variant_id: dbVar.id,
        sku: dbVar.sku,
        product_name: prod.name,
        variant_label: `${dbVar.color} · Size ${dbVar.size}`,
        size: dbVar.size,
        color: dbVar.color,
        image_src: prod.image_src ?? null,
        quantity: qty,
        unit_price_cents: unitPriceCents,
        unit_cost_cents: prod.cost_price_cents ?? 0,
        unit_weight_grams: prod.weight_grams || 350,
      });
    }

    // 3. Authoritative worldwide shipping + weight calculation
    const shippingQuote = calculateShippingQuote({
      deliveryMethod,
      countryCode,
      city,
      coords: parsedCoords,
      subtotalCents,
      itemsWeightGrams,
      zones: (zonesData as ShippingZoneConfig[] | null) ?? undefined,
    });

    const totalAmountCents = subtotalCents + shippingQuote.deliveryFeeCents;

    // Anti-stale total lock (protects buyer against silent price/rate drift)
    if (Math.abs(totalAmountCents - expectedTotalCents) > 100) {
      return {
        success: false,
        error:
          "Pricing or shipping rates updated while you were reviewing your bag. Please confirm the refreshed total and try again.",
        triggerSync: true,
      };
    }

    // 4. Insert Order & Immutable Line-Item Snapshot
    const orderNumber = generateOrderNumber();
    const paymentProvider = paymentMethod === "mpesa" ? "daraja" : "paystack";
    const paymentReference =
      paymentProvider === "paystack"
        ? `NYPS_${orderNumber}_${crypto.randomBytes(3).toString("hex").toUpperCase()}`
        : null;

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        delivery_method: deliveryMethod,
        shipping_zone: shippingQuote.zoneCode,
        shipping_carrier: shippingQuote.carrier,
        country_code: countryMeta.code,
        country_name: countryMeta.name,
        city,
        postal_code: postalCode,
        street_address: streetAddress,
        apartment_details: apartmentDetails,
        delivery_coordinates: coordinatesStr,
        distance_km: shippingQuote.distanceKm,
        parcel_weight_grams: shippingQuote.parcelWeightGrams,
        currency: "KES",
        subtotal_cents: subtotalCents,
        delivery_fee_cents: shippingQuote.deliveryFeeCents,
        total_amount_cents: totalAmountCents,
        payment_method: paymentMethod,
        payment_provider: paymentProvider,
        payment_reference: paymentReference,
        status: "pending_payment",
        notes,
      })
      .select("id, order_number, tracking_token")
      .single();

    if (orderErr || !order) {
      console.error("[CHECKOUT_ORDER_INSERT]", orderErr);
      return { success: false, error: "Could not create your order. Please try again." };
    }

    const { error: itemsErr } = await supabase
      .from("order_items")
      .insert(orderItemsPayload.map((item) => ({ ...item, order_id: order.id })));

    if (itemsErr) {
      console.error("[CHECKOUT_ITEMS_INSERT]", itemsErr);
      await supabase.from("orders").delete().eq("id", order.id);
      return { success: false, error: "Could not save order items. Please try again." };
    }

    // 5A. Safaricom Daraja M-Pesa STK Push
    if (paymentProvider === "daraja") {
      try {
        const stk = await initiateSTKPush({
          phoneNumber: customerPhone,
          amountCents: totalAmountCents,
          orderNumber: order.order_number,
        });

        await supabase
          .from("orders")
          .update({ mpesa_request_id: stk.checkoutRequestId })
          .eq("id", order.id);

        return {
          success: true,
          orderNumber: order.order_number,
          trackingToken: order.tracking_token,
        };
      } catch (mpesaErr) {
        console.error("[DARAJA_STK_ERROR]", mpesaErr);
        return {
          success: true,
          orderNumber: order.order_number,
          trackingToken: order.tracking_token,
          warning:
            mpesaErr instanceof Error
              ? `${mpesaErr.message} You can retry the M-Pesa prompt directly from your tracking page.`
              : "M-Pesa prompt delayed. You can retry directly from your tracking page.",
        };
      }
    }

    // 5B. Paystack Card / Apple Pay / Google Pay Initialization
    try {
      const appUrl = (
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
      ).replace(/\/$/, "");
      const callbackUrl = `${appUrl}/track-order/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(order.tracking_token)}`;

      const ps = await initializePaystackTransaction({
        email: customerEmail,
        amountCents: totalAmountCents,
        reference: paymentReference!,
        callbackUrl,
        channels:
          paymentMethod === "apple_pay" ? ["apple_pay", "card"] : ["card", "apple_pay"],
        metadata: {
          order_id: order.id,
          order_number: order.order_number,
          country: countryMeta.code,
          shipping_zone: shippingQuote.zoneCode,
        },
      });

      return {
        success: true,
        orderNumber: order.order_number,
        trackingToken: order.tracking_token,
        authorizationUrl: ps.authorizationUrl,
      };
    } catch (psErr) {
      console.error("[PAYSTACK_INIT_FAILED]", psErr);
      return {
        success: false,
        error:
          psErr instanceof Error
            ? psErr.message
            : "Card payment gateway unavailable. Please try again.",
      };
    }
  } catch (err) {
    console.error("[CHECKOUT_GLOBAL_CRASH]", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Unexpected error during checkout. Please try again.",
    };
  }
}

/** Token-authenticated M-Pesa STK Push retry directly from the tracking page */
export async function retryMpesaPayment(orderNumber: string, token: string) {
  if (!orderNumber || !token || token.length < 32) {
    return { success: false, error: "Invalid tracking token." };
  }

  const supabase = createSupabaseAdminClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, status, customer_phone, total_amount_cents, payment_provider")
    .eq("order_number", orderNumber)
    .eq("tracking_token", token)
    .single();

  if (!order) return { success: false, error: "Order not found." };
  if (order.payment_provider !== "daraja") {
    return { success: false, error: "This order uses card checkout." };
  }
  if (!["pending_payment", "failed"].includes(order.status)) {
    return { success: false, error: "Order is already settled." };
  }

  try {
    const stk = await initiateSTKPush({
      phoneNumber: order.customer_phone,
      amountCents: order.total_amount_cents,
      orderNumber: order.order_number,
    });

    await supabase
      .from("orders")
      .update({
        status: "pending_payment",
        mpesa_request_id: stk.checkoutRequestId,
      })
      .eq("id", order.id);

    revalidatePath(`/track-order/${order.order_number}`);
    return { success: true, message: stk.customerMessage };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to resend M-Pesa prompt.",
    };
  }
}

/** Active server verification when Paystack redirects back to /track-order before webhook arrival */
export async function reconcilePaystackReturn(
  orderNumber: string,
  token: string,
  reference: string
) {
  if (!orderNumber || !token || !reference) return;

  const supabase = createSupabaseAdminClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, payment_reference")
    .eq("order_number", orderNumber)
    .eq("tracking_token", token)
    .single();

  if (!order || order.status !== "pending_payment" || order.payment_reference !== reference) {
    return;
  }

  const verified = await verifyPaystackTransaction(reference);
  if (verified && verified.status === "success" && verified.currency.toUpperCase() === "KES") {
    await supabase.rpc("confirm_order_payment", {
      p_order_id: order.id,
      p_provider: "paystack",
      p_event_key: `paystack_${verified.id}`,
      p_receipt: verified.reference,
      p_paid_cents: verified.amount,
      p_raw_payload: verified,
    });
  }
}