"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Flame,
  Package,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatKesCents } from "@/lib/shipping";
import type { AdminOverviewData } from "@/lib/admin/analytics";

export function OverviewDashboard({ data }: { data: AdminOverviewData }) {
  const [pnlScope, setPnlScope] = useState<"30d" | "all">("30d");
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const pnl = pnlScope === "30d" ? data.pnl30d : data.pnlAllTime;
  const maxDayVal = Math.max(
    100_000,
    ...data.dailySeries.map((d) =>
      Math.max(d.revenueCents, Math.abs(d.netProfitCents))
    )
  );
  const hoveredDay =
    hoveredDayIdx !== null ? data.dailySeries[hoveredDayIdx] : null;

  const totalPayMix =
    data.paymentMix.mpesaRevenueCents + data.paymentMix.paystackRevenueCents;
  const mpesaSharePct =
    totalPayMix > 0
      ? Math.round((data.paymentMix.mpesaRevenueCents / totalPayMix) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Top Command Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--ny-line)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
            Nairobi Yetu · Executive Analytics &amp; Predictive Engine
          </p>
          <h1 className="ny-display mt-1.5 text-2xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-3xl">
            Command Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="P&L reporting window"
            className="inline-flex border border-[var(--ny-line-strong)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setPnlScope("30d")}
              className={`px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                pnlScope === "30d"
                  ? "bg-[var(--fg-strong)] text-[var(--bg)]"
                  : "text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
              }`}
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => setPnlScope("all")}
              className={`px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                pnlScope === "all"
                  ? "bg-[var(--fg-strong)] text-[var(--bg)]"
                  : "text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
              }`}
            >
              All Time
            </button>
          </div>

          <Link href="/admin/inventory" className="ny-pill h-9 px-4 text-[10px]">
            <span>+ Manage Catalog</span>
          </Link>
        </div>
      </div>

      {/* Actionable Operations Alert Strip */}
      {(data.alerts.backorderCount > 0 ||
        data.alerts.readyToShipCount > 0 ||
        data.alerts.stockoutSkusCount > 0 ||
        data.alerts.criticalSkusCount > 0) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.alerts.backorderCount > 0 && (
            <Link
              href="/admin/orders"
              className="flex items-center justify-between border border-[#c93b32]/60 bg-[#c93b32]/12 px-4 py-3 text-xs text-[#e55c54] transition hover:bg-[#c93b32]/20"
            >
              <span className="flex items-center gap-2 font-semibold uppercase tracking-[0.12em]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{data.alerts.backorderCount} Paid Backorder(s)</span>
              </span>
              <span>Resolve →</span>
            </Link>
          )}
          <Link
            href="/admin/orders"
            className="flex items-center justify-between border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-4 py-3 text-xs text-[var(--fg-strong)] transition hover:border-[var(--fg-strong)]"
          >
            <span className="flex items-center gap-2 uppercase tracking-[0.12em]">
              <Package className="h-4 w-4 text-[var(--fg-soft)]" />
              <span>{data.alerts.readyToShipCount} Ready to Dispatch</span>
            </span>
            <span className="text-[var(--fg-soft)]">Fulfill →</span>
          </Link>
          <Link
            href="/admin/inventory"
            className="flex items-center justify-between border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-4 py-3 text-xs text-[var(--fg-strong)] transition hover:border-[var(--fg-strong)]"
          >
            <span className="flex items-center gap-2 uppercase tracking-[0.12em]">
              <Flame className="h-4 w-4 text-amber-500" />
              <span>
                {data.alerts.stockoutSkusCount} Out · {data.alerts.criticalSkusCount}{" "}
                Critical SKUs
              </span>
            </span>
            <span className="text-[var(--fg-soft)]">Restock →</span>
          </Link>
          <Link
            href="/admin/ledger"
            className="flex items-center justify-between border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-4 py-3 text-xs text-[var(--fg-strong)] transition hover:border-[var(--fg-strong)]"
          >
            <span className="flex items-center gap-2 uppercase tracking-[0.12em]">
              <Wallet className="h-4 w-4 text-[var(--fg-soft)]" />
              <span>{data.alerts.pendingPaymentCount} Pending Checkout</span>
            </span>
            <span className="text-[var(--fg-soft)]">Inspect →</span>
          </Link>
        </div>
      )}

      {/* Top 4 Executive Financial & Predictive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Net Revenue"
          value={formatKesCents(pnl.netRevenueCents)}
          sub={`${pnl.paidOrdersCount} paid orders · AOV ${formatKesCents(pnl.averageOrderValueCents)}`}
          trendPct={data.forecast.revenueTrendPct}
        />
        <KpiCard
          label="Gross Profit"
          value={formatKesCents(pnl.grossProfitCents)}
          sub={`Gross Margin ${pnl.grossMarginPct}% · COGS ${formatKesCents(pnl.cogsCents)}`}
        />
        <KpiCard
          label="Net Profit / (Loss)"
          value={formatKesCents(pnl.netProfitCents)}
          sub={`Net Margin ${pnl.netMarginPct}% · After fees, courier & OpEx`}
          accent={pnl.netProfitCents >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          label="Projected Next 30D Revenue"
          value={formatKesCents(data.forecast.next30dRevenueCents)}
          sub={`Est. Net Profit ${formatKesCents(data.forecast.next30dNetProfitCents)} (${data.forecast.confidence.replace("_", " ")})`}
          icon={<TrendingUp className="h-4 w-4 text-[var(--fg-soft)]" />}
        />
      </div>

      {/* Middle Analytical Row: Interactive 30-Day Revenue vs Net Profit Chart + Live P&L Waterfall */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* 30-Day Performance Chart */}
        <section className="ny-doc-card p-5 sm:p-6 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ny-line)] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                30-Day Daily Ledger (EAT)
              </p>
              <h2 className="ny-display mt-1 text-sm font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
                Revenue vs. Net Profit Curve
              </h2>
            </div>

            {hoveredDay ? (
              <div className="ny-tnum text-right text-[11px]">
                <p className="font-semibold text-[var(--fg-strong)]">
                  {hoveredDay.label} ({hoveredDay.ordersCount} orders)
                </p>
                <p className="text-[var(--fg-soft)]">
                  Rev {formatKesCents(hoveredDay.revenueCents)} · Net{" "}
                  <span
                    className={
                      hoveredDay.netProfitCents >= 0
                        ? "text-emerald-500"
                        : "text-[#e55c54]"
                    }
                  >
                    {formatKesCents(hoveredDay.netProfitCents)}
                  </span>
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-4 text-[10px] uppercase tracking-[0.16em] text-[var(--fg-subtle)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 bg-[var(--fg-strong)]" /> Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 bg-emerald-500" /> Net Profit
                </span>
              </div>
            )}
          </div>

          <div className="mt-5 h-[220px] w-full">
            <div className="flex h-full items-end gap-1">
              {data.dailySeries.map((day, idx) => {
                const revH = Math.max(
                  day.revenueCents > 0 ? 4 : 1,
                  Math.round((day.revenueCents / maxDayVal) * 100)
                );
                const profH = Math.max(
                  day.netProfitCents !== 0 ? 4 : 0,
                  Math.round((Math.abs(day.netProfitCents) / maxDayVal) * 100)
                );
                const isActive = hoveredDayIdx === idx;

                return (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    onFocus={() => setHoveredDayIdx(idx)}
                    onMouseLeave={() => setHoveredDayIdx(null)}
                    aria-label={`${day.label}: Revenue ${formatKesCents(day.revenueCents)}, Net Profit ${formatKesCents(day.netProfitCents)}`}
                    className={`group relative flex h-full flex-1 flex-col justify-end gap-0.5 transition-opacity ${
                      hoveredDayIdx !== null && !isActive ? "opacity-45" : "opacity-100"
                    }`}
                  >
                    <div className="flex h-full w-full items-end justify-center gap-[2px]">
                      <span
                        className="w-1/2 bg-[var(--fg-strong)]/80 transition-all"
                        style={{ height: `${revH}%` }}
                      />
                      <span
                        className={`w-1/2 transition-all ${
                          day.netProfitCents >= 0 ? "bg-emerald-500" : "bg-[#c93b32]"
                        }`}
                        style={{ height: `${profH}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ny-tnum mt-2 flex justify-between text-[9px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
            <span>{data.dailySeries[0]?.label}</span>
            <span>{data.dailySeries[14]?.label}</span>
            <span>{data.dailySeries[29]?.label}</span>
          </div>
        </section>

        {/* Precision Profit & Loss Statement */}
        <section className="ny-doc-card p-5 sm:p-6 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                Accounting Summary ({pnlScope === "30d" ? "30D" : "All Time"})
              </p>
              <h2 className="ny-display mt-1 text-sm font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
                Profit &amp; Loss Statement
              </h2>
            </div>
            <Link
              href="/admin/ledger"
              className="ny-ulink text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]"
            >
              Full Ledger →
            </Link>
          </div>

          <dl className="ny-tnum mt-4 space-y-2.5 text-xs">
            <PnlRow label="Gross Merchandise Sales" amount={pnl.grossMerchandiseCents} bold />
            <PnlRow label="Shipping Fees Collected" amount={pnl.shippingCollectedCents} />
            <PnlRow label="Less: Refunds Issued" amount={-pnl.refundsCents} muted={pnl.refundsCents === 0} />
            <PnlRow label="Less: Cost of Goods Sold (COGS)" amount={-pnl.cogsCents} />
            <div className="border-t border-dashed border-[var(--ny-line)] pt-2">
              <PnlRow
                label={`Gross Profit (${pnl.grossMarginPct}%)`}
                amount={pnl.grossProfitCents}
                bold
              />
            </div>
            <PnlRow label="Less: M-Pesa & Paystack Fees" amount={-pnl.gatewayFeesCents} />
            <PnlRow label="Less: Actual Courier Outlay" amount={-pnl.actualCourierCostCents} />
            <PnlRow label="Less: Operating Expenses (OpEx)" amount={-pnl.operatingExpensesCents} />
            <div className="border-t border-[var(--ny-line-strong)] pt-3 text-sm">
              <PnlRow
                label={`NET OPERATING PROFIT (${pnl.netMarginPct}%)`}
                amount={pnl.netProfitCents}
                bold
                highlight
              />
            </div>
            <div className="flex items-center justify-between pt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
              <span>Memo: Included 16% Kenya VAT</span>
              <span>{formatKesCents(pnl.includedKenyaVatCents)}</span>
            </div>
          </dl>
        </section>
      </div>

      {/* Predictive Inventory Stockout Radar & Capital Valuation */}
      <section className="ny-doc-card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ny-line)] pb-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
              Weighted 7D/30D Velocity · ABC Classification · 21-Day Cover Model
            </p>
            <h2 className="ny-display mt-1 text-sm font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
              Predictive Stockout &amp; Restock Radar
            </h2>
          </div>

          <div className="ny-tnum flex flex-wrap items-center gap-4 text-[11px]">
            <span className="text-[var(--fg-soft)]">
              Stock Capital:{" "}
              <strong className="text-[var(--fg-strong)]">
                {formatKesCents(data.alerts.totalInventoryCostCents)}
              </strong>
            </span>
            <span className="text-[var(--fg-soft)]">
              Retail Value:{" "}
              <strong className="text-[var(--fg-strong)]">
                {formatKesCents(data.alerts.totalInventoryRetailCents)}
              </strong>
            </span>
            <Link
              href="/admin/inventory"
              className="ny-ulink text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--fg-strong)]"
            >
              Adjust Stock →
            </Link>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="ny-doc-table">
            <thead>
              <tr>
                <th>SKU / Piece</th>
                <th>ABC</th>
                <th>On Hand</th>
                <th>7D / 30D Sold</th>
                <th>Velocity</th>
                <th>Runway / Stockout</th>
                <th>Unit Margin</th>
                <th>Restock Suggestion</th>
              </tr>
            </thead>
            <tbody className="ny-tnum">
              {data.skuForecasts.slice(0, 12).map((sku) => (
                <tr key={sku.variantId}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-8 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                        <Image
                          src={sku.imageSrc}
                          alt={sku.productName}
                          fill
                          sizes="32px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--fg-strong)]">
                          {sku.productName} ({sku.size})
                        </p>
                        <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                          {sku.sku} · {sku.colorway}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg-strong)]">
                      {sku.abcClass}
                    </span>
                  </td>
                  <td className="font-semibold text-[var(--fg-strong)]">
                    {sku.stockQuantity}
                  </td>
                  <td>
                    {sku.sold7d} / {sku.sold30d}
                  </td>
                  <td>{sku.weightedDailyVelocity.toFixed(2)}/day</td>
                  <td>
                    <StatusBadge
                      status={sku.status}
                      days={sku.daysOfInventory}
                      date={sku.predictedStockoutDate}
                    />
                  </td>
                  <td>{sku.unitMarginPct}%</td>
                  <td className="font-semibold text-[var(--fg-strong)]">
                    {sku.suggestedRestockQty > 0
                      ? `+${sku.suggestedRestockQty} units`
                      : "Optimal"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Row: Payment Mix + Recent Orders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="ny-doc-card p-5 sm:p-6 lg:col-span-5">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            30-Day Settlement Split
          </p>
          <h2 className="ny-display mt-1 text-sm font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
            Gateway &amp; Category Performance
          </h2>

          <div className="mt-5">
            <div className="ny-tnum flex justify-between text-xs">
              <span>M-Pesa ({data.paymentMix.mpesaCount})</span>
              <span>Paystack ({data.paymentMix.paystackCount})</span>
            </div>
            <div className="mt-2 flex h-2 w-full overflow-hidden bg-[var(--ny-line)]">
              <div
                className="bg-emerald-500"
                style={{ width: `${mpesaSharePct}%` }}
              />
              <div
                className="bg-[var(--fg-strong)]"
                style={{ width: `${totalPayMix > 0 ? 100 - mpesaSharePct : 0}%` }}
              />
            </div>
            <div className="ny-tnum mt-1.5 flex justify-between text-[11px] text-[var(--fg-soft)]">
              <span>{formatKesCents(data.paymentMix.mpesaRevenueCents)}</span>
              <span>{formatKesCents(data.paymentMix.paystackRevenueCents)}</span>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-[var(--ny-line)] pt-4">
            {data.categoryBreakdown.length === 0 ? (
              <p className="text-xs text-[var(--fg-subtle)]">
                Category profit breakdown populates as orders settle.
              </p>
            ) : (
              data.categoryBreakdown.map((cat) => (
                <div
                  key={cat.category}
                  className="ny-tnum flex items-center justify-between text-xs"
                >
                  <span className="text-[var(--fg-strong)]">
                    {cat.category}{" "}
                    <span className="text-[var(--fg-subtle)]">
                      ({cat.unitsSold}u)
                    </span>
                  </span>
                  <span className="text-[var(--fg-soft)]">
                    Rev {formatKesCents(cat.revenueCents)} ·{" "}
                    <strong className="text-emerald-500">
                      GP {formatKesCents(cat.profitCents)}
                    </strong>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="ny-doc-card p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                Live Order Stream
              </p>
              <h2 className="ny-display mt-1 text-sm font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
                Recent Orders
              </h2>
            </div>
            <Link
              href="/admin/orders"
              className="ny-ulink text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]"
            >
              Manage All →
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-[var(--fg-subtle)]">
              <Boxes className="mb-2 h-6 w-6 opacity-50" />
              No orders logged yet.
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="ny-doc-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Destination</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody className="ny-tnum">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="font-medium text-[var(--fg-strong)]">
                        {o.orderNumber}
                      </td>
                      <td>{o.customerName}</td>
                      <td>
                        {o.city}, {o.countryCode}
                      </td>
                      <td>
                        <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-strong)]">
                          {o.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="font-semibold text-[var(--fg-strong)]">
                        {formatKesCents(o.totalAmountCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  trendPct,
  accent,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  trendPct?: number;
  accent?: "positive" | "negative";
  icon?: React.ReactNode;
}) {
  return (
    <div className="ny-doc-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
          {label}
        </span>
        {trendPct !== undefined ? (
          <span
            className={`ny-tnum inline-flex items-center gap-0.5 text-[10px] font-semibold ${
              trendPct >= 0 ? "text-emerald-500" : "text-[#e55c54]"
            }`}
          >
            {trendPct >= 0 ? (
              <ArrowUpRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" />
            )}
            {Math.abs(trendPct)}%
          </span>
        ) : (
          icon ?? null
        )}
      </div>

      <p
        className={`ny-display ny-tnum mt-3 text-2xl font-semibold tracking-tight ${
          accent === "positive"
            ? "text-emerald-500"
            : accent === "negative"
              ? "text-[#e55c54]"
              : "text-[var(--fg-strong)]"
        }`}
      >
        {value}
      </p>
      <p className="ny-tnum mt-1.5 text-[11px] text-[var(--fg-soft)]">{sub}</p>
    </div>
  );
}

function PnlRow({
  label,
  amount,
  bold,
  muted,
  highlight,
}: {
  label: string;
  amount: number;
  bold?: boolean;
  muted?: boolean;
  highlight?: boolean;
}) {
  const negative = amount < 0;
  const formatted = `${negative ? "−" : ""}${formatKesCents(Math.abs(amount))}`;
  return (
    <div className="flex items-center justify-between gap-4">
      <dt
        className={
          bold
            ? "font-semibold text-[var(--fg-strong)]"
            : "text-[var(--fg-soft)]"
        }
      >
        {label}
      </dt>
      <dd
        className={
          highlight
            ? amount >= 0
              ? "font-bold text-emerald-500"
              : "font-bold text-[#e55c54]"
            : muted
              ? "text-[var(--fg-subtle)]"
              : bold
                ? "font-semibold text-[var(--fg-strong)]"
                : negative
                  ? "text-[#e55c54]"
                  : "text-[var(--fg-strong)]"
        }
      >
        {formatted}
      </dd>
    </div>
  );
}

function StatusBadge({
  status,
  days,
  date,
}: {
  status: string;
  days: number | null;
  date: string | null;
}) {
  if (status === "stockout") {
    return (
      <span className="border border-[#c93b32]/60 bg-[#c93b32]/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e55c54]">
        Stockout
      </span>
    );
  }
  if (status === "critical") {
    return (
      <span className="border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-amber-400">
        {days !== null ? `${days}d · ${date}` : "Critical Low"}
      </span>
    );
  }
  if (status === "dead_stock") {
    return (
      <span className="border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] uppercase tracking-[0.16em] text-[var(--fg-subtle)]">
        Slow / 0 sold 30d
      </span>
    );
  }
  return (
    <span className="text-[11px] text-emerald-500">
      {days !== null ? `${days}d cover` : "Healthy"}
    </span>
  );
}