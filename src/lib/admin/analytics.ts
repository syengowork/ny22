import { createSupabaseAdminClient } from "@/lib/supabase/server";

export interface DailySeriesPoint {
  date: string; // YYYY-MM-DD (EAT)
  label: string; // e.g. "12 Dec"
  revenueCents: number;
  cogsCents: number;
  feesAndShippingCostCents: number;
  opexCents: number;
  netProfitCents: number;
  ordersCount: number;
}

export interface PnlStatement {
  periodDays: number;
  grossMerchandiseCents: number;
  shippingCollectedCents: number;
  refundsCents: number;
  netRevenueCents: number;
  includedKenyaVatCents: number;
  cogsCents: number;
  grossProfitCents: number;
  grossMarginPct: number;
  gatewayFeesCents: number;
  actualCourierCostCents: number;
  operatingExpensesCents: number;
  netProfitCents: number;
  netMarginPct: number;
  paidOrdersCount: number;
  averageOrderValueCents: number;
  shippingNetContributionCents: number;
}

export interface PredictiveSkuForecast {
  variantId: string;
  productId: string;
  sku: string;
  productName: string;
  colorway: string;
  size: string;
  imageSrc: string;
  stockQuantity: number;
  unitCostCents: number;
  effectivePriceCents: number;
  unitMarginPct: number;
  capitalLockedCents: number;
  sold7d: number;
  sold30d: number;
  weightedDailyVelocity: number;
  daysOfInventory: number | null; // null = infinite (0 velocity)
  predictedStockoutDate: string | null; // ISO YYYY-MM-DD
  suggestedRestockQty: number;
  status: "stockout" | "critical" | "low" | "healthy" | "dead_stock";
  abcClass: "A" | "B" | "C";
  revenue30dCents: number;
}

export interface ForecastProjection {
  next30dRevenueCents: number;
  next30dNetProfitCents: number;
  revenueTrendPct: number; // recent 14d vs prior 14d
  dailyRunRateCents: number;
  confidence: "high" | "moderate" | "early_signal";
}

export interface OpsAlertsSummary {
  pendingPaymentCount: number;
  backorderCount: number;
  readyToShipCount: number;
  criticalSkusCount: number;
  stockoutSkusCount: number;
  deadStockCapitalCents: number;
  totalInventoryCostCents: number;
  totalInventoryRetailCents: number;
}

export interface AdminOverviewData {
  generatedAtIso: string;
  pnl30d: PnlStatement;
  pnlAllTime: PnlStatement;
  dailySeries: DailySeriesPoint[];
  forecast: ForecastProjection;
  skuForecasts: PredictiveSkuForecast[];
  alerts: OpsAlertsSummary;
  paymentMix: {
    mpesaRevenueCents: number;
    paystackRevenueCents: number;
    mpesaCount: number;
    paystackCount: number;
  };
  categoryBreakdown: {
    category: string;
    revenueCents: number;
    profitCents: number;
    unitsSold: number;
  }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    city: string;
    countryCode: string;
    totalAmountCents: number;
    status: string;
    paymentProvider: string;
    createdAt: string;
  }[];
}

const PAID_STATUSES = new Set([
  "paid",
  "paid_backorder",
  "processing",
  "shipped",
  "delivered",
]);

function toEatDateKey(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const pick = (t: string) => parts.find((p) => p.type === t)?.value ?? "01";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function addDaysToIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 86_400_000);
  return toEatDateKey(next);
}

interface RawOrderRow {
  id: string;
  order_number: string;
  customer_name: string;
  city: string;
  country_code: string;
  subtotal_cents: number;
  delivery_fee_cents: number;
  total_amount_cents: number;
  actual_shipping_cost_cents: number | null;
  gateway_fee_cents: number | null;
  refunded_amount_cents: number | null;
  payment_provider: string;
  status: string;
  paid_at: string | null;
  created_at: string;
  order_items: {
    product_id: string;
    variant_id: string;
    quantity: number;
    unit_price_cents: number;
    unit_cost_cents: number;
  }[];
}

interface RawExpenseRow {
  expense_date: string;
  amount_cents: number;
  category: string;
}

interface RawVariantRow {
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
        category_label: string;
        base_price_cents: number;
        sale_price_cents: number | null;
        cost_price_cents: number;
        image_src: string;
        is_active: boolean;
      }
    | {
        id: string;
        name: string;
        category_label: string;
        base_price_cents: number;
        sale_price_cents: number | null;
        cost_price_cents: number;
        image_src: string;
        is_active: boolean;
      }[]
    | null;
}

function buildPnl(
  orders: RawOrderRow[],
  expenses: RawExpenseRow[],
  periodDays: number
): PnlStatement {
  let grossMerchandiseCents = 0;
  let shippingCollectedCents = 0;
  let refundsCents = 0;
  let includedKenyaVatCents = 0;
  let cogsCents = 0;
  let gatewayFeesCents = 0;
  let actualCourierCostCents = 0;
  let paidOrdersCount = 0;

  for (const o of orders) {
    if (PAID_STATUSES.has(o.status)) {
      paidOrdersCount++;
      grossMerchandiseCents += o.subtotal_cents;
      shippingCollectedCents += o.delivery_fee_cents;

      if (o.country_code === "KE") {
        includedKenyaVatCents += Math.round((o.subtotal_cents * 0.16) / 1.16);
      }

      const orderCogs = (o.order_items ?? []).reduce(
        (sum, item) => sum + (item.unit_cost_cents || 0) * item.quantity,
        0
      );
      cogsCents += orderCogs;

      const fee =
        o.gateway_fee_cents && o.gateway_fee_cents > 0
          ? o.gateway_fee_cents
          : o.payment_provider === "paystack"
            ? Math.round(o.total_amount_cents * 0.029)
            : Math.min(10500, Math.round(o.total_amount_cents * 0.0055));
      gatewayFeesCents += fee;

      actualCourierCostCents += o.actual_shipping_cost_cents ?? 0;
    } else if (o.status === "refunded") {
      refundsCents += o.refunded_amount_cents || o.total_amount_cents;
    }
  }

  const operatingExpensesCents = expenses.reduce(
    (sum, e) => sum + e.amount_cents,
    0
  );

  const netRevenueCents =
    grossMerchandiseCents + shippingCollectedCents - refundsCents;
  const grossProfitCents = grossMerchandiseCents - refundsCents - cogsCents;
  const grossMarginPct =
    grossMerchandiseCents > 0
      ? Math.round((grossProfitCents / grossMerchandiseCents) * 1000) / 10
      : 0;

  const netProfitCents =
    netRevenueCents -
    cogsCents -
    gatewayFeesCents -
    actualCourierCostCents -
    operatingExpensesCents;
  const netMarginPct =
    netRevenueCents > 0
      ? Math.round((netProfitCents / netRevenueCents) * 1000) / 10
      : 0;

  const averageOrderValueCents =
    paidOrdersCount > 0
      ? Math.round((grossMerchandiseCents + shippingCollectedCents) / paidOrdersCount)
      : 0;

  return {
    periodDays,
    grossMerchandiseCents,
    shippingCollectedCents,
    refundsCents,
    netRevenueCents,
    includedKenyaVatCents,
    cogsCents,
    grossProfitCents,
    grossMarginPct,
    gatewayFeesCents,
    actualCourierCostCents,
    operatingExpensesCents,
    netProfitCents,
    netMarginPct,
    paidOrdersCount,
    averageOrderValueCents,
    shippingNetContributionCents: shippingCollectedCents - actualCourierCostCents,
  };
}

export async function getAdminOverviewAnalytics(): Promise<AdminOverviewData> {
  const supabase = createSupabaseAdminClient();
  const now = new Date();
  const ms30dAgo = now.getTime() - 30 * 86_400_000;
  const ms7dAgo = now.getTime() - 7 * 86_400_000;
  const date30dIso = toEatDateKey(new Date(ms30dAgo));

  const [ordersRes, expensesRes, variantsRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, city, country_code, subtotal_cents, delivery_fee_cents, total_amount_cents, actual_shipping_cost_cents, gateway_fee_cents, refunded_amount_cents, payment_provider, status, paid_at, created_at, order_items(product_id, variant_id, quantity, unit_price_cents, unit_cost_cents)"
      )
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("operating_expenses")
      .select("expense_date, amount_cents, category")
      .order("expense_date", { ascending: false })
      .limit(1000),
    supabase
      .from("variants")
      .select(
        "id, product_id, sku, size, color, price_adjustment_cents, stock_quantity, is_active, products(id, name, category_label, base_price_cents, sale_price_cents, cost_price_cents, image_src, is_active)"
      )
      .eq("is_active", true),
  ]);

  const allOrders = (ordersRes.data ?? []) as unknown as RawOrderRow[];
  const allExpenses = (expensesRes.data ?? []) as unknown as RawExpenseRow[];
  const allVariants = (variantsRes.data ?? []) as unknown as RawVariantRow[];

  const orders30d = allOrders.filter(
    (o) => new Date(o.paid_at || o.created_at).getTime() >= ms30dAgo
  );
  const expenses30d = allExpenses.filter((e) => e.expense_date >= date30dIso);

  const pnl30d = buildPnl(orders30d, expenses30d, 30);
  const pnlAllTime = buildPnl(allOrders, allExpenses, 0);

  // Build 30-day continuous daily time series (EAT)
  const dayBuckets = new Map<string, DailySeriesPoint>();
  for (let i = 29; i >= 0; i--) {
    const key = toEatDateKey(new Date(now.getTime() - i * 86_400_000));
    dayBuckets.set(key, {
      date: key,
      label: formatShortDay(key),
      revenueCents: 0,
      cogsCents: 0,
      feesAndShippingCostCents: 0,
      opexCents: 0,
      netProfitCents: 0,
      ordersCount: 0,
    });
  }

  const paymentMix = {
    mpesaRevenueCents: 0,
    paystackRevenueCents: 0,
    mpesaCount: 0,
    paystackCount: 0,
  };

  // Velocity & category accumulators
  const sold7dByVariant = new Map<string, number>();
  const sold30dByVariant = new Map<string, number>();
  const rev30dByVariant = new Map<string, number>();
  const productCategoryMap = new Map<string, string>();
  const categoryStats = new Map<
    string,
    { revenueCents: number; profitCents: number; unitsSold: number }
  >();

  for (const v of allVariants) {
    const prod = Array.isArray(v.products) ? v.products[0] : v.products;
    if (prod) productCategoryMap.set(prod.id, prod.category_label);
  }

  for (const o of orders30d) {
    const ts = new Date(o.paid_at || o.created_at).getTime();
    const dayKey = toEatDateKey(o.paid_at || o.created_at);
    const bucket = dayBuckets.get(dayKey);

    if (PAID_STATUSES.has(o.status)) {
      if (o.payment_provider === "paystack") {
        paymentMix.paystackRevenueCents += o.total_amount_cents;
        paymentMix.paystackCount++;
      } else {
        paymentMix.mpesaRevenueCents += o.total_amount_cents;
        paymentMix.mpesaCount++;
      }

      const orderCogs = (o.order_items ?? []).reduce(
        (s, i) => s + (i.unit_cost_cents || 0) * i.quantity,
        0
      );
      const fee =
        o.gateway_fee_cents && o.gateway_fee_cents > 0
          ? o.gateway_fee_cents
          : o.payment_provider === "paystack"
            ? Math.round(o.total_amount_cents * 0.029)
            : Math.min(10500, Math.round(o.total_amount_cents * 0.0055));

      if (bucket) {
        bucket.revenueCents += o.total_amount_cents;
        bucket.cogsCents += orderCogs;
        bucket.feesAndShippingCostCents +=
          fee + (o.actual_shipping_cost_cents ?? 0);
        bucket.ordersCount += 1;
      }

      for (const item of o.order_items ?? []) {
        sold30dByVariant.set(
          item.variant_id,
          (sold30dByVariant.get(item.variant_id) ?? 0) + item.quantity
        );
        rev30dByVariant.set(
          item.variant_id,
          (rev30dByVariant.get(item.variant_id) ?? 0) +
            item.unit_price_cents * item.quantity
        );
        if (ts >= ms7dAgo) {
          sold7dByVariant.set(
            item.variant_id,
            (sold7dByVariant.get(item.variant_id) ?? 0) + item.quantity
          );
        }

        const cat = productCategoryMap.get(item.product_id) ?? "Archive";
        const prevCat = categoryStats.get(cat) ?? {
          revenueCents: 0,
          profitCents: 0,
          unitsSold: 0,
        };
        prevCat.revenueCents += item.unit_price_cents * item.quantity;
        prevCat.profitCents +=
          (item.unit_price_cents - (item.unit_cost_cents || 0)) * item.quantity;
        prevCat.unitsSold += item.quantity;
        categoryStats.set(cat, prevCat);
      }
    } else if (o.status === "refunded" && bucket) {
      bucket.revenueCents -= o.refunded_amount_cents || o.total_amount_cents;
    }
  }

  for (const exp of expenses30d) {
    const bucket = dayBuckets.get(exp.expense_date);
    if (bucket) bucket.opexCents += exp.amount_cents;
  }

  const dailySeries = Array.from(dayBuckets.values()).map((pt) => ({
    ...pt,
    netProfitCents:
      pt.revenueCents -
      pt.cogsCents -
      pt.feesAndShippingCostCents -
      pt.opexCents,
  }));

  // Predictive 30-day revenue & profit projection (weighted recent 14d vs prior 14d)
  const prior14 = dailySeries.slice(2, 16);
  const recent14 = dailySeries.slice(16, 30);
  const priorRev = prior14.reduce((s, d) => s + d.revenueCents, 0);
  const recentRev = recent14.reduce((s, d) => s + d.revenueCents, 0);
  const recentNet = recent14.reduce((s, d) => s + d.netProfitCents, 0);

  const revenueTrendPct =
    priorRev > 0
      ? Math.round(((recentRev - priorRev) / priorRev) * 1000) / 10
      : recentRev > 0
        ? 100
        : 0;

  const dailyRunRateCents = Math.round(
    (recentRev / 14) * 0.65 + (pnl30d.netRevenueCents / 30) * 0.35
  );
  const dailyProfitRunRateCents = Math.round(
    (recentNet / 14) * 0.65 + (pnl30d.netProfitCents / 30) * 0.35
  );

  // Dampen growth multiplier conservatively (+/- 35% cap) for realistic projection
  const clampedTrend = Math.max(-0.35, Math.min(0.35, revenueTrendPct / 100));
  const forecast: ForecastProjection = {
    next30dRevenueCents: Math.max(
      0,
      Math.round(dailyRunRateCents * 30 * (1 + clampedTrend * 0.4))
    ),
    next30dNetProfitCents: Math.round(
      dailyProfitRunRateCents * 30 * (1 + clampedTrend * 0.35)
    ),
    revenueTrendPct,
    dailyRunRateCents,
    confidence:
      pnl30d.paidOrdersCount >= 25
        ? "high"
        : pnl30d.paidOrdersCount >= 8
          ? "moderate"
          : "early_signal",
  };

  // Predictive SKU Inventory Radar + ABC Classification
  let totalInventoryCostCents = 0;
  let totalInventoryRetailCents = 0;
  let deadStockCapitalCents = 0;

  const rawForecasts: Omit<PredictiveSkuForecast, "abcClass">[] = [];

  for (const v of allVariants) {
    const prod = Array.isArray(v.products) ? v.products[0] : v.products;
    if (!prod || !prod.is_active) continue;

    const effectivePriceCents =
      (prod.sale_price_cents ?? prod.base_price_cents) +
      (v.price_adjustment_cents ?? 0);
    const unitCostCents = prod.cost_price_cents ?? 0;
    const unitMarginPct =
      effectivePriceCents > 0
        ? Math.round(((effectivePriceCents - unitCostCents) / effectivePriceCents) * 1000) / 10
        : 0;

    const capitalLockedCents = v.stock_quantity * unitCostCents;
    totalInventoryCostCents += capitalLockedCents;
    totalInventoryRetailCents += v.stock_quantity * effectivePriceCents;

    const sold7d = sold7dByVariant.get(v.id) ?? 0;
    const sold30d = sold30dByVariant.get(v.id) ?? 0;
    const revenue30dCents = rev30dByVariant.get(v.id) ?? 0;

    // Exponentially weighted daily sell-through velocity
    const weightedDailyVelocity =
      Math.round(((sold7d / 7) * 0.6 + (sold30d / 30) * 0.4) * 100) / 100;

    const daysOfInventory =
      weightedDailyVelocity > 0
        ? Math.floor(v.stock_quantity / weightedDailyVelocity)
        : null;

    const predictedStockoutDate =
      daysOfInventory !== null && daysOfInventory <= 180
        ? addDaysToIso(now, daysOfInventory)
        : null;

    // 14-day supplier lead time + 7-day safety buffer = 21-day target cover
    const targetCoverUnits = Math.ceil(weightedDailyVelocity * 21);
    const suggestedRestockQty =
      v.stock_quantity === 0
        ? Math.max(10, targetCoverUnits)
        : Math.max(0, targetCoverUnits - v.stock_quantity);

    let status: PredictiveSkuForecast["status"] = "healthy";
    if (v.stock_quantity === 0) {
      status = "stockout";
    } else if (
      (daysOfInventory !== null && daysOfInventory <= 7) ||
      v.stock_quantity <= 2
    ) {
      status = "critical";
    } else if (
      (daysOfInventory !== null && daysOfInventory <= 21) ||
      v.stock_quantity <= 5
    ) {
      status = "low";
    } else if (sold30d === 0 && v.stock_quantity >= 8) {
      status = "dead_stock";
      deadStockCapitalCents += capitalLockedCents;
    }

    rawForecasts.push({
      variantId: v.id,
      productId: prod.id,
      sku: v.sku,
      productName: prod.name,
      colorway: v.color,
      size: v.size,
      imageSrc: prod.image_src,
      stockQuantity: v.stock_quantity,
      unitCostCents,
      effectivePriceCents,
      unitMarginPct,
      capitalLockedCents,
      sold7d,
      sold30d,
      weightedDailyVelocity,
      daysOfInventory,
      predictedStockoutDate,
      suggestedRestockQty,
      status,
      revenue30dCents,
    });
  }

  // Assign ABC classes by cumulative 30d revenue contribution (80% A, 95% B, rest C)
  const totalSkuRev = rawForecasts.reduce((s, r) => s + r.revenue30dCents, 0);
  const byRev = [...rawForecasts].sort((a, b) => b.revenue30dCents - a.revenue30dCents);
  const abcMap = new Map<string, "A" | "B" | "C">();
  let cumulative = 0;
  for (const item of byRev) {
    if (totalSkuRev === 0 || item.revenue30dCents === 0) {
      abcMap.set(item.variantId, "C");
      continue;
    }
    const shareBefore = cumulative / totalSkuRev;
    cumulative += item.revenue30dCents;
    abcMap.set(
      item.variantId,
      shareBefore < 0.8 ? "A" : shareBefore < 0.95 ? "B" : "C"
    );
  }

  const urgencyRank: Record<PredictiveSkuForecast["status"], number> = {
    stockout: 0,
    critical: 1,
    low: 2,
    dead_stock: 3,
    healthy: 4,
  };

  const skuForecasts: PredictiveSkuForecast[] = rawForecasts
    .map((r) => ({ ...r, abcClass: abcMap.get(r.variantId) ?? "C" }))
    .sort((a, b) => {
      if (urgencyRank[a.status] !== urgencyRank[b.status]) {
        return urgencyRank[a.status] - urgencyRank[b.status];
      }
      return b.weightedDailyVelocity - a.weightedDailyVelocity;
    });

  const alerts: OpsAlertsSummary = {
    pendingPaymentCount: allOrders.filter((o) => o.status === "pending_payment").length,
    backorderCount: allOrders.filter((o) => o.status === "paid_backorder").length,
    readyToShipCount: allOrders.filter(
      (o) => o.status === "paid" || o.status === "processing"
    ).length,
    criticalSkusCount: skuForecasts.filter((s) => s.status === "critical").length,
    stockoutSkusCount: skuForecasts.filter((s) => s.status === "stockout").length,
    deadStockCapitalCents,
    totalInventoryCostCents,
    totalInventoryRetailCents,
  };

  return {
    generatedAtIso: now.toISOString(),
    pnl30d,
    pnlAllTime,
    dailySeries,
    forecast,
    skuForecasts,
    alerts,
    paymentMix,
    categoryBreakdown: Array.from(categoryStats.entries())
      .map(([category, stats]) => ({ category, ...stats }))
      .sort((a, b) => b.revenueCents - a.revenueCents),
    recentOrders: allOrders.slice(0, 8).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customerName: o.customer_name,
      city: o.city,
      countryCode: o.country_code,
      totalAmountCents: o.total_amount_cents,
      status: o.status,
      paymentProvider: o.payment_provider,
      createdAt: o.created_at,
    })),
  };
}