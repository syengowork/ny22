"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin/auth";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

// ============================================================================
// 1. AUTHENTICATION ACTIONS
// ============================================================================
export async function adminSignInAction(
  formData: FormData
): Promise<ActionResult> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { ok: false, error: "Invalid studio credentials." };
  }

  // Verify admin_users allowlist before granting console access
  const adminDb = createSupabaseAdminClient();
  const { data: allowed } = await adminDb
    .from("admin_users")
    .select("id, is_active")
    .eq("email", email)
    .eq("is_active", true)
    .maybeSingle();

  if (!allowed) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: "This account is not authorized for the Nairobi Yetu Admin Console.",
    };
  }

  return { ok: true };
}

export async function adminSignOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ============================================================================
// 2. PRODUCT MEDIA UPLOAD (SUPABASE STORAGE `product-media` BUCKET)
// ============================================================================
const ALLOWED_MIME = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
  "image/avif",
]);
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB

export async function uploadProductMediaAction(
  formData: FormData
): Promise<ActionResult<{ publicUrl: string; storagePath: string }>> {
  await requireAdmin(["owner", "manager"]);

  const file = formData.get("file");
  const folderRaw = String(formData.get("folder") || "products")
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "");
  const folder = folderRaw || "products";

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Please select an image file to upload." };
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return {
      ok: false,
      error: "Unsupported image format. Upload WebP, AVIF, PNG, or JPEG.",
    };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "File exceeds 6 MB limit. Compress to WebP first." };
  }

  const ext =
    file.type === "image/webp"
      ? "webp"
      : file.type === "image/avif"
        ? "avif"
        : file.type === "image/png"
          ? "png"
          : "jpg";

  const safeSlug = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  const storagePath = `${folder}/${Date.now()}-${crypto.randomBytes(3).toString("hex")}-${safeSlug || "asset"}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const adminDb = createSupabaseAdminClient();
  const { error: uploadErr } = await adminDb.storage
    .from("product-media")
    .upload(storagePath, buffer, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadErr) {
    console.error("[ADMIN_MEDIA_UPLOAD_ERR]", uploadErr);
    return { ok: false, error: uploadErr.message };
  }

  const {
    data: { publicUrl },
  } = adminDb.storage.from("product-media").getPublicUrl(storagePath);

  return { ok: true, data: { publicUrl, storagePath } };
}

// ============================================================================
// 3. PRODUCT & PRICING ENGINE (COST, SELLING, OFFER + MEDIA + VARIANTS)
// ============================================================================
export interface UpsertProductInput {
  id: string;
  sku: string;
  slug: string;
  name: string;
  subtitle: string;
  category: "tees" | "jerseys" | "headwear" | "bags";
  categoryLabel: string;
  collection: "nairobi-edition" | "047-kits" | "047-essentials";
  collectionLabel: string;
  colorway: string;
  colorFamily: "Black" | "White" | "Red" | "Blue" | "Gold" | "Pink" | "Cream";
  swatchPrimary: string;
  swatchSecondary?: string | null;
  basePriceKes: number;
  salePriceKes?: number | null;
  costPriceKes: number;
  weightGrams: number;
  fabricSpec: string;
  gsm?: number | null;
  fit: string;
  badge?: string | null;
  isNew: boolean;
  isBestseller: boolean;
  isActive: boolean;
  imageSrc: string;
  hoverImageSrc?: string | null;
  gallery: { src: string; alt: string; position?: string }[];
  imageAlt: string;
  objectPosition: string;
  hoverObjectPos?: string | null;
  description: string;
  details: string[];
  tags: string[];
  initialSizes?: { size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | "OS"; stock: number }[];
}

export async function upsertProductAction(
  input: UpsertProductInput
): Promise<ActionResult<{ id: string }>> {
  const admin = await requireAdmin(["owner", "manager"]);

  const basePriceCents = Math.round(Number(input.basePriceKes) * 100);
  const costPriceCents = Math.round(Number(input.costPriceKes) * 100);
  const salePriceCents =
    input.salePriceKes && Number(input.salePriceKes) > 0
      ? Math.round(Number(input.salePriceKes) * 100)
      : null;

  if (!Number.isFinite(basePriceCents) || basePriceCents <= 0) {
    return { ok: false, error: "Selling price must be greater than KES 0." };
  }
  if (!Number.isFinite(costPriceCents) || costPriceCents < 0) {
    return { ok: false, error: "Cost price cannot be negative." };
  }
  if (salePriceCents !== null && salePriceCents >= basePriceCents) {
    return {
      ok: false,
      error: "Offer / sale price must be strictly lower than the regular selling price.",
    };
  }

  const cleanSlug = input.slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  const cleanId = input.id.trim() || `ny-${cleanSlug}`;

  const adminDb = createSupabaseAdminClient();

  const { error: prodErr } = await adminDb.from("products").upsert(
    {
      id: cleanId,
      sku: input.sku.trim().toUpperCase(),
      slug: cleanSlug,
      name: input.name.trim(),
      subtitle: input.subtitle.trim(),
      category: input.category,
      category_label: input.categoryLabel.trim(),
      collection: input.collection,
      collection_label: input.collectionLabel.trim(),
      colorway: input.colorway.trim(),
      color_family: input.colorFamily,
      swatch_primary: input.swatchPrimary.trim(),
      swatch_secondary: input.swatchSecondary?.trim() || null,
      base_price_cents: basePriceCents,
      sale_price_cents: salePriceCents,
      cost_price_cents: costPriceCents,
      weight_grams: Math.max(50, Math.min(10000, Math.round(input.weightGrams || 350))),
      fabric_spec: input.fabricSpec.trim(),
      gsm: input.gsm ? Math.round(input.gsm) : null,
      fit: input.fit.trim(),
      badge: input.badge?.trim() || null,
      is_new: input.isNew,
      is_bestseller: input.isBestseller,
      is_active: input.isActive,
      image_src: input.imageSrc.trim(),
      hover_image_src: input.hoverImageSrc?.trim() || null,
      gallery: input.gallery,
      image_alt: input.imageAlt.trim() || input.name.trim(),
      object_position: input.objectPosition.trim() || "50% 50%",
      hover_object_pos: input.hoverObjectPos?.trim() || null,
      description: input.description.trim(),
      details: input.details.filter(Boolean),
      tags: input.tags.filter(Boolean),
    },
    { onConflict: "id" }
  );

  if (prodErr) {
    console.error("[ADMIN_UPSERT_PRODUCT_ERR]", prodErr);
    return { ok: false, error: prodErr.message };
  }

  // Provision any newly added sizes cleanly with ledger entries
  if (input.initialSizes && input.initialSizes.length > 0) {
    for (const s of input.initialSizes) {
      const { data: existingVar } = await adminDb
        .from("variants")
        .select("id")
        .eq("product_id", cleanId)
        .eq("size", s.size)
        .maybeSingle();

      if (!existingVar) {
        const { data: created } = await adminDb
          .from("variants")
          .insert({
            product_id: cleanId,
            sku: `${input.sku.trim().toUpperCase()}-${s.size}`,
            size: s.size,
            color: input.colorway.trim(),
            stock_quantity: 0,
            is_active: true,
          })
          .select("id")
          .single();

        if (created && s.stock > 0) {
          await adminDb.rpc("admin_adjust_stock", {
            p_variant_id: created.id,
            p_qty_delta: Math.round(s.stock),
            p_reason: "initial_seed",
            p_note: `Initial stock for ${input.name} (${s.size})`,
            p_actor_email: admin.email,
            p_ref_type: "product_create",
            p_ref_id: cleanId,
          });
        }
      }
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/inventory");
  revalidatePath("/shop");
  revalidatePath(`/shop/${cleanSlug}`);

  return { ok: true, data: { id: cleanId } };
}

// ============================================================================
// 4. ATOMIC INVENTORY STOCK ADJUSTMENT (WRITES TO `inventory_ledger`)
// ============================================================================
export async function adjustVariantStockAction(params: {
  variantId: string;
  qtyDelta: number;
  reason: "restock" | "return_restock" | "damage" | "shrinkage" | "audit_adjustment";
  note: string;
}): Promise<ActionResult<{ qtyBefore: number; qtyAfter: number }>> {
  const admin = await requireAdmin(["owner", "manager", "fulfillment"]);

  const delta = Math.trunc(Number(params.qtyDelta));
  if (!Number.isFinite(delta) || delta === 0) {
    return { ok: false, error: "Quantity change must be a non-zero integer." };
  }

  const adminDb = createSupabaseAdminClient();
  const { data, error } = await adminDb.rpc("admin_adjust_stock", {
    p_variant_id: params.variantId,
    p_qty_delta: delta,
    p_reason: params.reason,
    p_note: params.note.trim() || `Manual ${params.reason}`,
    p_actor_email: admin.email,
    p_ref_type: "admin_console",
    p_ref_id: null,
  });

  if (error || !data?.ok) {
    return {
      ok: false,
      error: error?.message || data?.error || "Stock adjustment failed.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/ledger");
  revalidatePath("/shop");

  return {
    ok: true,
    data: { qtyBefore: data.qty_before, qtyAfter: data.qty_after },
  };
}

// ============================================================================
// 5. ORDER FULFILLMENT, COURIER COSTING & REFUND ACTIONS
// ============================================================================
export async function updateOrderFulfillmentAction(params: {
  orderId: string;
  status: "processing" | "shipped" | "delivered" | "cancelled";
  trackingCode?: string;
  actualShippingCostKes?: number;
  notes?: string;
}): Promise<ActionResult> {
  const admin = await requireAdmin(["owner", "manager", "fulfillment"]);
  const adminDb = createSupabaseAdminClient();

  const { data: order, error: fetchErr } = await adminDb
    .from("orders")
    .select("id, order_number, shipping_carrier, actual_shipping_cost_cents")
    .eq("id", params.orderId)
    .maybeSingle();

  if (fetchErr || !order) {
    return { ok: false, error: "Order not found." };
  }

  const actualShipCents =
    params.actualShippingCostKes !== undefined &&
    Number.isFinite(params.actualShippingCostKes) &&
    params.actualShippingCostKes >= 0
      ? Math.round(params.actualShippingCostKes * 100)
      : order.actual_shipping_cost_cents;

  const patch: Record<string, unknown> = {
    status: params.status,
    actual_shipping_cost_cents: actualShipCents,
  };
  if (params.trackingCode !== undefined) {
    patch.tracking_code = params.trackingCode.trim() || null;
  }
  if (params.notes !== undefined) {
    patch.notes = params.notes.trim() || null;
  }
  if (params.status === "shipped") {
    patch.shipped_at = new Date().toISOString();
  }
  if (params.status === "delivered") {
    patch.delivered_at = new Date().toISOString();
  }

  const { error: updErr } = await adminDb
    .from("orders")
    .update(patch)
    .eq("id", order.id);

  if (updErr) return { ok: false, error: updErr.message };

  // Upsert actual courier outlay into financial_ledger for accurate P&L
  if (actualShipCents > 0) {
    await adminDb.from("financial_ledger").upsert(
      {
        entry_key: `ord_courier_${order.id}`,
        entry_date: new Date().toISOString(),
        entry_type: "courier_cost",
        amount_cents: -actualShipCents,
        order_id: order.id,
        provider: order.shipping_carrier,
        description: `Courier dispatch cost for ${order.order_number} (${order.shipping_carrier})`,
        actor_email: admin.email,
      },
      { onConflict: "entry_key" }
    );
  }

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/ledger");
  revalidatePath(`/track-order/${order.order_number}`);

  return { ok: true };
}

export async function refundOrderAction(params: {
  orderId: string;
  refundKes: number;
  restock: boolean;
  note: string;
}): Promise<ActionResult> {
  const admin = await requireAdmin(["owner", "manager"]);
  const refundCents = Math.round(Number(params.refundKes) * 100);

  if (!Number.isFinite(refundCents) || refundCents <= 0) {
    return { ok: false, error: "Enter a valid refund amount in KES." };
  }

  const adminDb = createSupabaseAdminClient();
  const { data, error } = await adminDb.rpc("admin_refund_order", {
    p_order_id: params.orderId,
    p_refund_cents: refundCents,
    p_restock: params.restock,
    p_note: params.note.trim(),
    p_actor_email: admin.email,
  });

  if (error || !data?.ok) {
    return { ok: false, error: error?.message || data?.error || "Refund failed." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/ledger");
  revalidatePath("/shop");

  return { ok: true };
}

// ============================================================================
// 6. OPERATING EXPENSES (AUTO-SYNCED TO `financial_ledger`)
// ============================================================================
export async function recordOperatingExpenseAction(params: {
  expenseDate: string;
  category:
    | "marketing_ads"
    | "packaging"
    | "studio_rent"
    | "production_shoot"
    | "logistics_subsidy"
    | "software_infra"
    | "salaries_stipends"
    | "other";
  title: string;
  vendor?: string;
  amountKes: number;
  paymentRef?: string;
  notes?: string;
}): Promise<ActionResult> {
  const admin = await requireAdmin(["owner", "manager"]);
  const amountCents = Math.round(Number(params.amountKes) * 100);

  if (!params.title.trim()) {
    return { ok: false, error: "Expense title is required." };
  }
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return { ok: false, error: "Expense amount must be greater than KES 0." };
  }

  const adminDb = createSupabaseAdminClient();
  const { data: expense, error: expErr } = await adminDb
    .from("operating_expenses")
    .insert({
      expense_date: params.expenseDate,
      category: params.category,
      title: params.title.trim(),
      vendor: params.vendor?.trim() || null,
      amount_cents: amountCents,
      payment_ref: params.paymentRef?.trim() || null,
      notes: params.notes?.trim() || null,
      actor_email: admin.email,
    })
    .select("id")
    .single();

  if (expErr || !expense) {
    return { ok: false, error: expErr?.message || "Failed to record expense." };
  }

  await adminDb.from("financial_ledger").insert({
    entry_key: `opex_${expense.id}`,
    entry_date: `${params.expenseDate}T12:00:00+03:00`,
    entry_type: "operating_expense",
    amount_cents: -amountCents,
    expense_id: expense.id,
    provider: params.vendor?.trim() || params.category,
    description: `${params.title.trim()} (${params.category.replace(/_/g, " ")})`,
    actor_email: admin.email,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/ledger");
  return { ok: true };
}

export async function deleteOperatingExpenseAction(
  expenseId: string
): Promise<ActionResult> {
  await requireAdmin(["owner"]);
  const adminDb = createSupabaseAdminClient();
  const { error } = await adminDb
    .from("operating_expenses")
    .delete()
    .eq("id", expenseId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/ledger");
  return { ok: true };
}