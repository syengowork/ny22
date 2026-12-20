import { createSupabaseAdminClient } from "@/lib/supabase/server";

export interface AdminVariantItem {
  id: string;
  productId: string;
  sku: string;
  size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | "OS";
  color: string;
  priceAdjustmentCents: number;
  stockQuantity: number;
  isActive: boolean;
  sold30d: number;
}

export interface AdminProductItem {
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
  swatchSecondary: string | null;
  basePriceCents: number;
  salePriceCents: number | null;
  costPriceCents: number;
  weightGrams: number;
  fabricSpec: string;
  gsm: number | null;
  fit: string;
  badge: string | null;
  isNew: boolean;
  isBestseller: boolean;
  isActive: boolean;
  imageSrc: string;
  hoverImageSrc: string | null;
  gallery: { src: string; alt: string; position?: string }[];
  imageAlt: string;
  objectPosition: string;
  hoverObjectPos: string | null;
  description: string;
  details: string[];
  tags: string[];
  variants: AdminVariantItem[];
  totalStock: number;
  sold30d: number;
}

export interface AdminOrderLineItem {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  size: string;
  color: string;
  imageSrc: string | null;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;
  unitWeightGrams: number;
}

export interface AdminOrderRecord {
  id: string;
  orderNumber: string;
  trackingToken: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  recipientName: string;
  recipientPhone: string;
  deliveryMethod: "delivery" | "pickup";
  shippingZone: string;
  shippingCarrier: string;
  countryCode: string;
  countryName: string;
  city: string;
  postalCode: string | null;
  streetAddress: string;
  apartmentDetails: string | null;
  deliveryCoordinates: string | null;
  distanceKm: number | null;
  parcelWeightGrams: number;
  subtotalCents: number;
  deliveryFeeCents: number;
  totalAmountCents: number;
  actualShippingCostCents: number;
  gatewayFeeCents: number;
  refundedAmountCents: number;
  cogsCents: number;
  netProfitCents: number;
  paymentMethod: string;
  paymentProvider: string;
  paymentReference: string | null;
  mpesaRequestId: string | null;
  paymentReceipt: string | null;
  status: string;
  stockDeducted: boolean;
  trackingCode: string | null;
  notes: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  items: AdminOrderLineItem[];
}

export interface FinancialLedgerRow {
  id: string;
  entryKey: string;
  entryDate: string;
  entryType: string;
  amountCents: number;
  orderId: string | null;
  expenseId: string | null;
  provider: string | null;
  description: string;
  actorEmail: string;
}

export interface InventoryLedgerRow {
  id: string;
  sku: string;
  productId: string;
  reason: string;
  qtyBefore: number;
  qtyDelta: number;
  qtyAfter: number;
  unitCostCents: number;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  actorEmail: string;
  createdAt: string;
}

export interface OperatingExpenseRow {
  id: string;
  expenseDate: string;
  category: string;
  title: string;
  vendor: string | null;
  amountCents: number;
  paymentRef: string | null;
  notes: string | null;
  actorEmail: string;
  createdAt: string;
}

export interface PaymentEventRow {
  id: string;
  provider: string;
  eventKey: string;
  eventType: string;
  orderId: string | null;
  amountCents: number | null;
  status: string;
  rawPayload: unknown;
  createdAt: string;
}

export interface AdminLedgerBundle {
  todayEatIso: string;
  financialEntries: FinancialLedgerRow[];
  inventoryEntries: InventoryLedgerRow[];
  expenses: OperatingExpenseRow[];
  paymentEvents: PaymentEventRow[];
}

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "OS"];
const PAID_STATUSES = new Set([
  "paid",
  "paid_backorder",
  "processing",
  "shipped",
  "delivered",
]);

export function getTodayEatIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? "01";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export async function getAdminInventoryData(): Promise<AdminProductItem[]> {
  const supabase = createSupabaseAdminClient();
  const since30d = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [prodsRes, salesRes] = await Promise.all([
    supabase
      .from("products")
      .select("*, variants(*)")
      .order("popularity_score", { ascending: false }),
    supabase
      .from("orders")
      .select("status, order_items(variant_id, quantity)")
      .gte("created_at", since30d),
  ]);

  const soldByVariant = new Map<string, number>();
  for (const ord of (salesRes.data ?? []) as Array<{
    status: string;
    order_items: { variant_id: string; quantity: number }[];
  }>) {
    if (!PAID_STATUSES.has(ord.status)) continue;
    for (const item of ord.order_items ?? []) {
      soldByVariant.set(
        item.variant_id,
        (soldByVariant.get(item.variant_id) ?? 0) + item.quantity
      );
    }
  }

  return ((prodsRes.data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const rawVars = (Array.isArray(row.variants) ? row.variants : []) as Array<
      Record<string, unknown>
    >;

    const variants: AdminVariantItem[] = rawVars
      .map((v) => ({
        id: String(v.id),
        productId: String(v.product_id),
        sku: String(v.sku),
        size: String(v.size) as AdminVariantItem["size"],
        color: String(v.color),
        priceAdjustmentCents: Number(v.price_adjustment_cents ?? 0),
        stockQuantity: Number(v.stock_quantity ?? 0),
        isActive: Boolean(v.is_active),
        sold30d: soldByVariant.get(String(v.id)) ?? 0,
      }))
      .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size));

    const totalStock = variants.reduce((s, v) => s + v.stockQuantity, 0);
    const sold30d = variants.reduce((s, v) => s + v.sold30d, 0);

    return {
      id: String(row.id),
      sku: String(row.sku),
      slug: String(row.slug),
      name: String(row.name),
      subtitle: String(row.subtitle ?? ""),
      category: String(row.category) as AdminProductItem["category"],
      categoryLabel: String(row.category_label),
      collection: String(row.collection) as AdminProductItem["collection"],
      collectionLabel: String(row.collection_label),
      colorway: String(row.colorway),
      colorFamily: String(row.color_family) as AdminProductItem["colorFamily"],
      swatchPrimary: String(row.swatch_primary),
      swatchSecondary: row.swatch_secondary ? String(row.swatch_secondary) : null,
      basePriceCents: Number(row.base_price_cents),
      salePriceCents:
        row.sale_price_cents !== null && row.sale_price_cents !== undefined
          ? Number(row.sale_price_cents)
          : null,
      costPriceCents: Number(row.cost_price_cents ?? 0),
      weightGrams: Number(row.weight_grams ?? 350),
      fabricSpec: String(row.fabric_spec ?? ""),
      gsm: row.gsm !== null && row.gsm !== undefined ? Number(row.gsm) : null,
      fit: String(row.fit ?? ""),
      badge: row.badge ? String(row.badge) : null,
      isNew: Boolean(row.is_new),
      isBestseller: Boolean(row.is_bestseller),
      isActive: Boolean(row.is_active),
      imageSrc: String(row.image_src),
      hoverImageSrc: row.hover_image_src ? String(row.hover_image_src) : null,
      gallery: Array.isArray(row.gallery)
        ? (row.gallery as { src: string; alt: string; position?: string }[])
        : [],
      imageAlt: String(row.image_alt ?? row.name),
      objectPosition: String(row.object_position ?? "50% 50%"),
      hoverObjectPos: row.hover_object_pos ? String(row.hover_object_pos) : null,
      description: String(row.description ?? ""),
      details: Array.isArray(row.details) ? (row.details as string[]) : [],
      tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
      variants,
      totalStock,
      sold30d,
    };
  });
}

export async function getAdminOrdersData(): Promise<AdminOrderRecord[]> {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false })
    .limit(400);

  return ((data ?? []) as Array<Record<string, unknown>>).map((o) => {
    const rawItems = (Array.isArray(o.order_items) ? o.order_items : []) as Array<
      Record<string, unknown>
    >;
    const items: AdminOrderLineItem[] = rawItems.map((i) => ({
      id: String(i.id),
      productId: String(i.product_id),
      variantId: String(i.variant_id),
      sku: String(i.sku),
      productName: String(i.product_name),
      variantLabel: String(i.variant_label),
      size: String(i.size),
      color: String(i.color),
      imageSrc: i.image_src ? String(i.image_src) : null,
      quantity: Number(i.quantity),
      unitPriceCents: Number(i.unit_price_cents),
      unitCostCents: Number(i.unit_cost_cents ?? 0),
      unitWeightGrams: Number(i.unit_weight_grams ?? 350),
    }));

    const subtotalCents = Number(o.subtotal_cents);
    const deliveryFeeCents = Number(o.delivery_fee_cents ?? 0);
    const totalAmountCents = Number(o.total_amount_cents);
    const actualShippingCostCents = Number(o.actual_shipping_cost_cents ?? 0);
    const paymentProvider = String(o.payment_provider);
    const storedFee = Number(o.gateway_fee_cents ?? 0);
    const gatewayFeeCents =
      storedFee > 0
        ? storedFee
        : paymentProvider === "paystack"
          ? Math.round(totalAmountCents * 0.029)
          : Math.min(10500, Math.round(totalAmountCents * 0.0055));
    const refundedAmountCents = Number(o.refunded_amount_cents ?? 0);
    const cogsCents = items.reduce(
      (sum, item) => sum + item.unitCostCents * item.quantity,
      0
    );
    const status = String(o.status);
    const netProfitCents = PAID_STATUSES.has(status)
      ? totalAmountCents - cogsCents - gatewayFeeCents - actualShippingCostCents
      : status === "refunded"
        ? -(refundedAmountCents + actualShippingCostCents)
        : 0;

    return {
      id: String(o.id),
      orderNumber: String(o.order_number),
      trackingToken: String(o.tracking_token),
      customerName: String(o.customer_name),
      customerEmail: String(o.customer_email),
      customerPhone: String(o.customer_phone),
      recipientName: String(o.recipient_name),
      recipientPhone: String(o.recipient_phone),
      deliveryMethod: (o.delivery_method === "pickup" ? "pickup" : "delivery") as
        | "delivery"
        | "pickup",
      shippingZone: String(o.shipping_zone),
      shippingCarrier: String(o.shipping_carrier),
      countryCode: String(o.country_code),
      countryName: String(o.country_name),
      city: String(o.city),
      postalCode: o.postal_code ? String(o.postal_code) : null,
      streetAddress: String(o.street_address),
      apartmentDetails: o.apartment_details ? String(o.apartment_details) : null,
      deliveryCoordinates: o.delivery_coordinates ? String(o.delivery_coordinates) : null,
      distanceKm:
        o.distance_km !== null && o.distance_km !== undefined
          ? Number(o.distance_km)
          : null,
      parcelWeightGrams: Number(o.parcel_weight_grams ?? 0),
      subtotalCents,
      deliveryFeeCents,
      totalAmountCents,
      actualShippingCostCents,
      gatewayFeeCents,
      refundedAmountCents,
      cogsCents,
      netProfitCents,
      paymentMethod: String(o.payment_method),
      paymentProvider,
      paymentReference: o.payment_reference ? String(o.payment_reference) : null,
      mpesaRequestId: o.mpesa_request_id ? String(o.mpesa_request_id) : null,
      paymentReceipt: o.payment_receipt ? String(o.payment_receipt) : null,
      status,
      stockDeducted: Boolean(o.stock_deducted),
      trackingCode: o.tracking_code ? String(o.tracking_code) : null,
      notes: o.notes ? String(o.notes) : null,
      paidAt: o.paid_at ? String(o.paid_at) : null,
      shippedAt: o.shipped_at ? String(o.shipped_at) : null,
      deliveredAt: o.delivered_at ? String(o.delivered_at) : null,
      createdAt: String(o.created_at),
      items,
    };
  });
}

export async function getAdminLedgerData(): Promise<AdminLedgerBundle> {
  const supabase = createSupabaseAdminClient();

  const [finRes, invRes, expRes, evRes] = await Promise.all([
    supabase
      .from("financial_ledger")
      .select("*")
      .order("entry_date", { ascending: false })
      .limit(500),
    supabase
      .from("inventory_ledger")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("operating_expenses")
      .select("*")
      .order("expense_date", { ascending: false })
      .limit(300),
    supabase
      .from("payment_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  return {
    todayEatIso: getTodayEatIso(),
    financialEntries: ((finRes.data ?? []) as Array<Record<string, unknown>>).map(
      (r) => ({
        id: String(r.id),
        entryKey: String(r.entry_key),
        entryDate: String(r.entry_date),
        entryType: String(r.entry_type),
        amountCents: Number(r.amount_cents),
        orderId: r.order_id ? String(r.order_id) : null,
        expenseId: r.expense_id ? String(r.expense_id) : null,
        provider: r.provider ? String(r.provider) : null,
        description: String(r.description),
        actorEmail: String(r.actor_email ?? "system"),
      })
    ),
    inventoryEntries: ((invRes.data ?? []) as Array<Record<string, unknown>>).map(
      (r) => ({
        id: String(r.id),
        sku: String(r.sku),
        productId: String(r.product_id),
        reason: String(r.reason),
        qtyBefore: Number(r.qty_before),
        qtyDelta: Number(r.qty_delta),
        qtyAfter: Number(r.qty_after),
        unitCostCents: Number(r.unit_cost_cents ?? 0),
        referenceType: r.reference_type ? String(r.reference_type) : null,
        referenceId: r.reference_id ? String(r.reference_id) : null,
        note: r.note ? String(r.note) : null,
        actorEmail: String(r.actor_email ?? "system"),
        createdAt: String(r.created_at),
      })
    ),
    expenses: ((expRes.data ?? []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      expenseDate: String(r.expense_date),
      category: String(r.category),
      title: String(r.title),
      vendor: r.vendor ? String(r.vendor) : null,
      amountCents: Number(r.amount_cents),
      paymentRef: r.payment_ref ? String(r.payment_ref) : null,
      notes: r.notes ? String(r.notes) : null,
      actorEmail: String(r.actor_email ?? "system"),
      createdAt: String(r.created_at),
    })),
    paymentEvents: ((evRes.data ?? []) as Array<Record<string, unknown>>).map(
      (r) => ({
        id: String(r.id),
        provider: String(r.provider),
        eventKey: String(r.event_key),
        eventType: String(r.event_type),
        orderId: r.order_id ? String(r.order_id) : null,
        amountCents:
          r.amount_cents !== null && r.amount_cents !== undefined
            ? Number(r.amount_cents)
            : null,
        status: String(r.status),
        rawPayload: r.raw_payload,
        createdAt: String(r.created_at),
      })
    ),
  };
}