"use client";

import { useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
  X,
} from "lucide-react";
import { formatKesCents } from "@/lib/shipping";
import { verifyMpesaPaymentNow } from "@/app/checkout/actions";
import {
  refundOrderAction,
  updateOrderFulfillmentAction,
} from "@/app/admin/actions";
import { ReceiptDownloader } from "@/components/checkout/ReceiptDownloader";
import type { AdminRole } from "@/lib/admin/auth";
import type { AdminOrderRecord } from "@/lib/admin/queries";

type StatusBucket = "all" | "action_needed" | "shipped" | "delivered" | "pending" | "closed";

export function OrdersConsole({
  orders,
  role,
}: {
  orders: AdminOrderRecord[];
  role: AdminRole;
}) {
  const router = useRouter();
  const canRefund = role === "owner" || role === "manager";

  const [bucket, setBucket] = useState<StatusBucket>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminOrderRecord | null>(null);

  // Fulfillment form state
  const [nextStatus, setNextStatus] = useState<
    "processing" | "shipped" | "delivered" | "cancelled"
  >("processing");
  const [trackingCode, setTrackingCode] = useState("");
  const [actualCourierKes, setActualCourierKes] = useState("");
  const [notes, setNotes] = useState("");
  const [savingFulfillment, setSavingFulfillment] = useState(false);

  // Refund panel state
  const [showRefund, setShowRefund] = useState(false);
  const [refundKes, setRefundKes] = useState("");
  const [restockOnRefund, setRestockOnRefund] = useState(true);
  const [refundNote, setRefundNote] = useState("");
  const [savingRefund, setSavingRefund] = useState(false);

  const [verifyingMpesa, setVerifyingMpesa] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const openOrder = (order: AdminOrderRecord) => {
    setSelected(order);
    setBanner(null);
    setShowRefund(false);
    setNextStatus(
      order.status === "shipped"
        ? "delivered"
        : order.status === "processing"
          ? "shipped"
          : "processing"
    );
    setTrackingCode(order.trackingCode ?? "");
    setActualCourierKes(
      order.actualShippingCostCents > 0
        ? String(Math.round(order.actualShippingCostCents / 100))
        : ""
    );
    setNotes(order.notes ?? "");
    setRefundKes(String(Math.round(order.totalAmountCents / 100)));
    setRefundNote("");
  };

  const counts = useMemo(
    () => ({
      all: orders.length,
      action_needed: orders.filter((o) =>
        ["paid", "paid_backorder", "processing"].includes(o.status)
      ).length,
      shipped: orders.filter((o) => o.status === "shipped").length,
      delivered: orders.filter((o) => o.status === "delivered").length,
      pending: orders.filter((o) => o.status === "pending_payment").length,
      closed: orders.filter((o) =>
        ["failed", "cancelled", "refunded"].includes(o.status)
      ).length,
    }),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (
        bucket === "action_needed" &&
        !["paid", "paid_backorder", "processing"].includes(o.status)
      ) {
        return false;
      }
      if (bucket === "shipped" && o.status !== "shipped") return false;
      if (bucket === "delivered" && o.status !== "delivered") return false;
      if (bucket === "pending" && o.status !== "pending_payment") return false;
      if (
        bucket === "closed" &&
        !["failed", "cancelled", "refunded"].includes(o.status)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        (o.paymentReceipt ?? "").toLowerCase().includes(q) ||
        (o.trackingCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, bucket, search]);

  const handleSaveFulfillment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBanner(null);
    setSavingFulfillment(true);

    const res = await updateOrderFulfillmentAction({
      orderId: selected.id,
      status: nextStatus,
      trackingCode,
      actualShippingCostKes: actualCourierKes ? Number(actualCourierKes) : undefined,
      notes,
    });

    setSavingFulfillment(false);
    if (!res.ok) {
      setBanner({ type: "err", text: res.error || "Update failed." });
      return;
    }

    setBanner({
      type: "ok",
      text: `Order ${selected.orderNumber} updated to ${nextStatus.toUpperCase()}.`,
    });
    router.refresh();
  };

  const handleVerifyMpesa = async () => {
    if (!selected) return;
    setVerifyingMpesa(true);
    setBanner(null);
    try {
      const { outcome } = await verifyMpesaPaymentNow(
        selected.orderNumber,
        selected.trackingToken
      );
      setBanner({
        type: outcome === "paid" ? "ok" : "err",
        text: `Daraja query result: ${outcome.toUpperCase()}.`,
      });
      router.refresh();
    } finally {
      setVerifyingMpesa(false);
    }
  };

  const handleRefundSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSavingRefund(true);
    setBanner(null);

    const res = await refundOrderAction({
      orderId: selected.id,
      refundKes: Number(refundKes),
      restock: restockOnRefund,
      note: refundNote,
    });

    setSavingRefund(false);
    if (!res.ok) {
      setBanner({ type: "err", text: res.error || "Refund failed." });
      return;
    }

    setBanner({
      type: "ok",
      text: `Order ${selected.orderNumber} refunded and logged to financial & stock ledgers.`,
    });
    setShowRefund(false);
    router.refresh();
  };

  const TABS: { id: StatusBucket; label: string; count: number }[] = [
    { id: "all", label: "All Orders", count: counts.all },
    { id: "action_needed", label: "Ready to Dispatch", count: counts.action_needed },
    { id: "shipped", label: "In Transit", count: counts.shipped },
    { id: "delivered", label: "Delivered", count: counts.delivered },
    { id: "pending", label: "Pending Payment", count: counts.pending },
    { id: "closed", label: "Failed / Refunded", count: counts.closed },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--ny-line)] pb-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
          Nairobi Rider &amp; DHL Express Dispatch · Per-Order P&amp;L
        </p>
        <h1 className="ny-display mt-1.5 text-2xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-3xl">
          Orders &amp; Fulfillment
        </h1>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setBucket(t.id)}
              className={`inline-flex h-9 items-center gap-2 border px-3 text-[10px] font-medium uppercase tracking-[0.16em] transition-colors ${
                bucket === t.id
                  ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                  : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
              }`}
            >
              <span>{t.label}</span>
              <span className="ny-tnum opacity-70">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, name, phone, receipt..."
            className="h-9 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 pl-9 pr-3 text-xs text-[var(--fg-strong)]"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-x-auto border border-[var(--ny-line)]">
        <table className="ny-doc-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Destination &amp; Zone</th>
              <th>Gateway &amp; Receipt</th>
              <th>Status</th>
              <th>Total / Net Profit</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody className="ny-tnum">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-xs text-[var(--fg-subtle)]">
                  No orders match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((o) => (
                <tr key={o.id}>
                  <td>
                    <p className="font-semibold text-[var(--fg-strong)]">
                      {o.orderNumber}
                    </p>
                    <p className="text-[10px] text-[var(--fg-subtle)]">
                      {new Intl.DateTimeFormat("en-GB", {
                        timeZone: "Africa/Nairobi",
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(o.createdAt))}{" "}
                      EAT
                    </p>
                  </td>
                  <td>
                    <p className="font-medium text-[var(--fg-strong)]">
                      {o.customerName}
                    </p>
                    <p className="text-[10px] text-[var(--fg-subtle)]">
                      {o.customerPhone}
                    </p>
                  </td>
                  <td>
                    <p className="text-[var(--fg-strong)]">
                      {o.city}, {o.countryCode}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--fg-subtle)]">
                      {o.shippingZone} · {(o.parcelWeightGrams / 1000).toFixed(2)} kg
                    </p>
                  </td>
                  <td>
                    <p className="uppercase text-[var(--fg-strong)]">
                      {o.paymentProvider}
                    </p>
                    <p className="text-[10px] text-[var(--fg-subtle)]">
                      {o.paymentReceipt || "Awaiting settlement"}
                    </p>
                  </td>
                  <td>
                    <span
                      className={`inline-block border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] ${
                        o.status === "paid_backorder" || o.status === "failed"
                          ? "border-[#c93b32]/60 bg-[#c93b32]/15 text-[#e55c54]"
                          : o.status === "delivered"
                            ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                            : "border-[var(--ny-line-strong)] text-[var(--fg-strong)]"
                      }`}
                    >
                      {o.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td>
                    <p className="font-semibold text-[var(--fg-strong)]">
                      {formatKesCents(o.totalAmountCents)}
                    </p>
                    <p
                      className={`text-[10px] ${
                        o.netProfitCents > 0
                          ? "text-emerald-500"
                          : o.netProfitCents < 0
                            ? "text-[#e55c54]"
                            : "text-[var(--fg-subtle)]"
                      }`}
                    >
                      Net {formatKesCents(o.netProfitCents)}
                    </p>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => openOrder(o)}
                      className="h-8 border border-[var(--ny-line-strong)] px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] hover:border-[var(--fg-strong)]"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ====================================================================
          SLIDE-OVER ORDER DOSSIER, DISPATCH & REFUND DRAWER
         ==================================================================== */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selected.orderNumber}`}
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
        >
          <div
            data-lenis-prevent
            className="ny-drawer ny-drawer--right flex h-full w-[min(96vw,640px)] flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--ny-line)] px-6 py-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                  Order Dossier · {selected.status.replace(/_/g, " ")}
                </p>
                <h2 className="ny-display ny-tnum mt-0.5 text-base font-medium uppercase tracking-[0.12em] text-[var(--fg-strong)]">
                  {selected.orderNumber}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/track-order/${selected.orderNumber}?token=${selected.trackingToken}`}
                  target="_blank"
                  className="inline-flex h-8 items-center gap-1 border border-[var(--ny-line-strong)] px-2.5 text-[9px] uppercase tracking-[0.16em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
                >
                  <span>Track Link</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close order drawer"
                  className="ny-icon-btn h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {banner && (
                <div
                  className={`flex items-center gap-2 border p-3 text-xs ${
                    banner.type === "ok"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                      : "border-[#c93b32]/40 bg-[#c93b32]/10 text-[#e55c54]"
                  }`}
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{banner.text}</span>
                </div>
              )}

              {/* Pending M-Pesa Active Reconciliation */}
              {selected.status === "pending_payment" &&
                selected.paymentProvider === "daraja" && (
                  <div className="flex items-center justify-between gap-3 border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
                    <span className="text-amber-300">
                      M-Pesa prompt still pending. Query Safaricom Daraja directly?
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleVerifyMpesa()}
                      disabled={verifyingMpesa}
                      className="ny-pill h-8 shrink-0 px-3.5 text-[10px]"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${verifyingMpesa ? "animate-spin" : ""}`}
                      />
                      <span>Query Daraja</span>
                    </button>
                  </div>
                )}

              {/* Customer & Destination Card */}
              <div className="grid grid-cols-1 gap-4 border border-[var(--ny-line)] bg-[var(--bg)]/55 p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                    Buyer &amp; Recipient
                  </p>
                  <p className="mt-1.5 font-semibold text-[var(--fg-strong)]">
                    {selected.customerName}
                  </p>
                  <p className="text-[var(--fg-soft)]">{selected.customerEmail}</p>
                  <p className="ny-tnum text-[var(--fg-soft)]">
                    {selected.customerPhone}
                  </p>
                  {selected.recipientName !== selected.customerName && (
                    <p className="mt-1.5 text-[11px] text-amber-400">
                      Gift Recipient: {selected.recipientName} ({selected.recipientPhone})
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                    Fulfillment ({selected.shippingCarrier})
                  </p>
                  <p className="mt-1.5 text-[var(--fg-strong)]">
                    {selected.streetAddress}
                    {selected.apartmentDetails ? ` (${selected.apartmentDetails})` : ""}
                  </p>
                  <p className="text-[var(--fg-soft)]">
                    {selected.city}, {selected.countryName}{" "}
                    {selected.postalCode ? `· ${selected.postalCode}` : ""}
                  </p>
                  {selected.deliveryCoordinates && (
                    <a
                      href={`https://www.google.com/maps?q=${encodeURIComponent(selected.deliveryCoordinates)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[var(--fg-strong)] underline"
                    >
                      <MapPin className="h-3 w-3" />
                      <span>Open GPS Pin ({selected.distanceKm ?? "?"} km)</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Line Items */}
              <div className="border border-[var(--ny-line)] p-4">
                <p className="mb-3 text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  Items ({selected.items.length}) · {(selected.parcelWeightGrams / 1000).toFixed(2)} kg
                </p>
                <ul className="divide-y divide-[var(--ny-line)]">
                  {selected.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="relative h-12 w-10 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                        {item.imageSrc && (
                          <Image
                            src={item.imageSrc}
                            alt={item.productName}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="truncate font-medium text-[var(--fg-strong)]">
                          {item.productName}
                        </p>
                        <p className="ny-tnum text-[10px] text-[var(--fg-subtle)]">
                          {item.sku} · {item.variantLabel} · Qty {item.quantity}
                        </p>
                      </div>
                      <div className="ny-tnum text-right text-xs">
                        <p className="font-semibold text-[var(--fg-strong)]">
                          {formatKesCents(item.unitPriceCents * item.quantity)}
                        </p>
                        <p className="text-[10px] text-[var(--fg-subtle)]">
                          COGS {formatKesCents(item.unitCostCents * item.quantity)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Order Unit Economics P&L */}
              <div className="ny-tnum space-y-1.5 border border-[var(--ny-line)] bg-[var(--bg)]/55 p-4 text-xs">
                <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  Per-Order Profit &amp; Loss Breakdown
                </p>
                <div className="flex justify-between">
                  <span className="text-[var(--fg-soft)]">Merchandise Subtotal</span>
                  <span>{formatKesCents(selected.subtotalCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--fg-soft)]">Shipping Collected</span>
                  <span>{formatKesCents(selected.deliveryFeeCents)}</span>
                </div>
                <div className="flex justify-between text-[#e55c54]">
                  <span>Less: COGS</span>
                  <span>−{formatKesCents(selected.cogsCents)}</span>
                </div>
                <div className="flex justify-between text-[#e55c54]">
                  <span>Less: Gateway Fee ({selected.paymentProvider})</span>
                  <span>−{formatKesCents(selected.gatewayFeeCents)}</span>
                </div>
                <div className="flex justify-between text-[#e55c54]">
                  <span>Less: Actual Courier Outlay</span>
                  <span>−{formatKesCents(selected.actualShippingCostCents)}</span>
                </div>
                <div className="flex justify-between border-t border-[var(--ny-line-strong)] pt-2 font-bold">
                  <span>ESTIMATED ORDER NET PROFIT</span>
                  <span
                    className={
                      selected.netProfitCents >= 0 ? "text-emerald-500" : "text-[#e55c54]"
                    }
                  >
                    {formatKesCents(selected.netProfitCents)}
                  </span>
                </div>
              </div>

              {/* Dispatch & Courier Costing Form */}
              <form
                onSubmit={handleSaveFulfillment}
                className="space-y-3 border border-[var(--ny-line-strong)] p-4"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-strong)]">
                  Update Fulfillment &amp; Courier Cost
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Status
                    </label>
                    <select
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as typeof nextStatus)
                      }
                      className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                    >
                      <option value="processing">Processing / Packing</option>
                      <option value="shipped">Shipped / Rider Dispatched</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                      Actual Courier Cost (KES)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={actualCourierKes}
                      onChange={(e) => setActualCourierKes(e.target.value)}
                      placeholder="e.g. 250 (auto-posted to P&L)"
                      className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    DHL Airwaybill / Rider Tracking Code
                  </label>
                  <input
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    placeholder="e.g. DHL-7845123490 or Rider John (KME 123A)"
                    className="ny-tnum h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-[var(--fg-soft)]">
                    Internal Dispatch Notes
                  </label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="h-10 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3 text-xs text-[var(--fg-strong)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingFulfillment}
                  className="ny-pill h-10 w-full"
                >
                  {savingFulfillment ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Truck className="h-3.5 w-3.5" />
                  )}
                  <span>Save Dispatch Update</span>
                </button>
              </form>

              {/* Invoice Print + Refund Controls */}
              <div className="space-y-3">
                <ReceiptDownloader
                  order={{
                    order_number: selected.orderNumber,
                    status: selected.status,
                    customer_name: selected.customerName,
                    recipient_name: selected.recipientName,
                    delivery_method: selected.deliveryMethod,
                    shipping_zone: selected.shippingZone,
                    shipping_carrier: selected.shippingCarrier,
                    country_code: selected.countryCode,
                    country_name: selected.countryName,
                    city: selected.city,
                    street_address: selected.streetAddress,
                    parcel_weight_grams: selected.parcelWeightGrams,
                    subtotal_cents: selected.subtotalCents,
                    delivery_fee_cents: selected.deliveryFeeCents,
                    total_amount_cents: selected.totalAmountCents,
                    payment_method: selected.paymentMethod,
                    payment_receipt: selected.paymentReceipt,
                    created_at: selected.createdAt,
                    order_items: selected.items.map((i) => ({
                      product_name: i.productName,
                      variant_label: i.variantLabel,
                      quantity: i.quantity,
                      unit_price_cents: i.unitPriceCents,
                    })),
                  }}
                />

                {canRefund &&
                  ["paid", "paid_backorder", "processing", "shipped", "delivered"].includes(
                    selected.status
                  ) && (
                    <div className="border border-[#c93b32]/35 p-4">
                      {!showRefund ? (
                        <button
                          type="button"
                          onClick={() => setShowRefund(true)}
                          className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e55c54] hover:underline"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Issue Refund &amp; Restock</span>
                        </button>
                      ) : (
                        <form onSubmit={handleRefundSubmit} className="space-y-3">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e55c54]">
                            Record Order Refund (Financial + Stock Ledger)
                          </p>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="mb-1 block text-[10px] uppercase text-[var(--fg-soft)]">
                                Refund Amount (KES)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max={Math.round(selected.totalAmountCents / 100)}
                                required
                                value={refundKes}
                                onChange={(e) => setRefundKes(e.target.value)}
                                className="ny-tnum h-9 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg-strong)]"
                              />
                            </div>
                            <div className="flex items-end pb-1">
                              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--fg)]">
                                <input
                                  type="checkbox"
                                  checked={restockOnRefund}
                                  onChange={(e) => setRestockOnRefund(e.target.checked)}
                                  className="ny-checkbox"
                                />
                                <span>Auto-Restock Items</span>
                              </label>
                            </div>
                          </div>
                          <input
                            required
                            value={refundNote}
                            onChange={(e) => setRefundNote(e.target.value)}
                            placeholder="Reason (e.g. Size unavailable, M-Pesa reversed)"
                            className="h-9 w-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg-strong)]"
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              disabled={savingRefund}
                              className="h-9 bg-[#c93b32] px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-white disabled:opacity-50"
                            >
                              {savingRefund ? "Processing..." : "Confirm Refund"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowRefund(false)}
                              className="h-9 border border-[var(--ny-line-strong)] px-3 text-[10px] uppercase text-[var(--fg-soft)]"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}