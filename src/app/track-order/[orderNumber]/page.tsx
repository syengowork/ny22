import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  ShieldAlert,
  Truck,
} from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatKesCents } from "@/lib/shipping";
import {
  reconcileMpesaOrder,
  reconcilePaystackReturn,
  retryMpesaPayment,
  verifyMpesaPaymentNow,
} from "@/app/checkout/actions";
import { OrderPoller } from "@/components/checkout/OrderPoller";
import {
  ReceiptDownloader,
  type ReceiptLineItem,
  type ReceiptOrderData,
} from "@/components/checkout/ReceiptDownloader";

interface TrackPageProps {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string; reference?: string; warn?: string }>;
}

interface TrackedLineItem extends ReceiptLineItem {
  id?: string;
  image_src?: string | null;
}

interface TrackedOrderPayload extends Omit<ReceiptOrderData, "order_items"> {
  payment_provider: string;
  tracking_code?: string | null;
  paid_at?: string | null;
  apartment_details?: string | null;
  order_items: TrackedLineItem[];
}

const STATUS_STEPS = [
  { key: "paid", label: "Payment Verified" },
  { key: "processing", label: "Packed at 047 Studio" },
  { key: "shipped", label: "In Transit" },
  { key: "delivered", label: "Delivered" },
];

function getStepIndex(status: string): number {
  switch (status) {
    case "paid":
    case "paid_backorder":
      return 0;
    case "processing":
      return 1;
    case "shipped":
      return 2;
    case "delivered":
      return 3;
    default:
      return -1;
  }
}

async function TrackOrderContent({ params, searchParams }: TrackPageProps) {
  const { orderNumber } = await params;
  const { token, reference, warn } = await searchParams;

  if (!token || token.length < 32) {
    return (
      <div className="ny-wrap py-20 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-soft)]" />
        <h1 className="ny-display mt-4 text-2xl font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
          Tracking Link Incomplete
        </h1>
        <p className="mx-auto mt-2 max-w-[40ch] text-xs text-[var(--fg-soft)]">
          For your privacy, Nairobi Yetu orders require the full secure tracking
          token from your confirmation link.
        </p>
        <Link href="/shop" className="ny-pill mt-6 h-11 px-6">
          <span>Return to Shop</span>
        </Link>
      </div>
    );
  }

  // Reconcile Paystack return OR active Daraja M-Pesa STK Query fallback before rendering
  if (reference) {
    await reconcilePaystackReturn(orderNumber, token, reference);
  } else {
    await reconcileMpesaOrder(orderNumber, token);
  }

  const supabase = await createSupabaseServerClient();
  const { data: order } = await supabase.rpc("get_order_by_tracking_token", {
    p_order_number: orderNumber,
    p_token: token,
  });

  if (!order) {
    return (
      <div className="ny-wrap py-20 text-center">
        <h1 className="ny-display text-2xl font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)]">
          Order Not Found
        </h1>
        <p className="mt-2 text-xs text-[var(--fg-soft)]">
          Verify your order number and secure tracking token, or contact +254 704
          372 003.
        </p>
        <Link href="/shop" className="ny-pill mt-6 h-11 px-6">
          <span>Browse Archive</span>
        </Link>
      </div>
    );
  }

  const typedOrder = order as TrackedOrderPayload;

  const isPending = typedOrder.status === "pending_payment";
  const isFailed =
    typedOrder.status === "failed" || typedOrder.status === "cancelled";
  const isBackorder = typedOrder.status === "paid_backorder";
  const activeStep = getStepIndex(typedOrder.status);
  const isPaid = activeStep >= 0;

  const handleRetryAction = async () => {
    "use server";
    await retryMpesaPayment(orderNumber, token);
  };

  const handleVerifyNowAction = async () => {
    "use server";
    await verifyMpesaPaymentNow(orderNumber, token);
  };

  return (
    <div className="ny-wrap max-w-[960px]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ny-line)] pb-5">
        <div>
          <p className="text-[10px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
            Live Order Dispatch · 047
          </p>
          <h1 className="ny-display ny-tnum mt-1 text-2xl font-medium uppercase tracking-[0.12em] text-[var(--fg-strong)] sm:text-3xl">
            {typedOrder.order_number}
          </h1>
        </div>

        <span
          className={`border px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] ${
            isFailed
              ? "border-[#c93b32]/50 bg-[#c93b32]/10 text-[#e55c54]"
              : "border-[var(--ny-line-strong)] bg-[var(--ny-surface)] text-[var(--fg-strong)]"
          }`}
        >
          {typedOrder.status.replace(/_/g, " ")}
        </span>
      </div>

      {warn && isPending && (
        <div className="mb-5 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/65 p-4 text-xs text-[var(--fg)]">
          {warn}
        </div>
      )}

      {isFailed && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 border border-[#c93b32]/40 bg-[#c93b32]/10 p-4 text-xs text-[#e55c54]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            The M-Pesa payment prompt was cancelled or timed out before
            completion. Tap <strong>Resend M-Pesa Prompt</strong> below to try
            again safely.
          </p>
        </div>
      )}

      {isBackorder && (
        <div className="mb-6 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/55 p-4 text-xs text-[var(--fg)]">
          <strong>Payment Confirmed — Priority Studio Allocation:</strong> Your
          funds are secured, and our 047 Nairobi team is prioritizing fulfillment
          from fresh studio stock and will reach out shortly.
        </div>
      )}

      {/* Live Payment Polling while pending */}
      {isPending && (
        <div className="mb-6">
          <OrderPoller active={isPending} />
        </div>
      )}

      {/* M-Pesa Verification & Double-Charge-Safe Retry Controls */}
      {(isPending || isFailed) && typedOrder.payment_provider === "daraja" && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-[var(--ny-line)] bg-[var(--ny-surface)]/35 p-4">
          <div className="text-xs text-[var(--fg-soft)]">
            {isPending
              ? "Already entered your M-Pesa PIN, or didn't receive the prompt?"
              : "Ready to complete payment on your handset?"}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isPending && (
              <form action={handleVerifyNowAction}>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-4 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>I&apos;ve Paid — Verify Now</span>
                </button>
              </form>
            )}

            <form action={handleRetryAction}>
              <button type="submit" className="ny-pill h-10 px-5">
                <span>Resend M-Pesa Prompt</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Fulfillment Progress Stepper */}
      {isPaid && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATUS_STEPS.map((step, idx) => {
            const done = idx <= activeStep;
            return (
              <div
                key={step.key}
                className={`border p-3.5 ${
                  done
                    ? "border-[var(--fg-strong)] bg-[var(--ny-surface)]"
                    : "border-[var(--ny-line)] opacity-50"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em]">
                  <span className="ny-tnum">0{idx + 1}</span>
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fg-strong)]" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                </div>
                <p className="ny-display mt-2 text-xs font-medium uppercase tracking-[0.08em] text-[var(--fg-strong)]">
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details + Line Items */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        <div className="space-y-6 md:col-span-7">
          <div className="border border-[var(--ny-line)] bg-[var(--ny-surface)]/30 p-5">
            <h2 className="ny-display mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--fg-strong)]">
              <Package className="h-3.5 w-3.5 text-[var(--fg-soft)]" />
              <span>Items Ordered</span>
            </h2>
            <ul className="divide-y divide-[var(--ny-line)]">
              {typedOrder.order_items.map((item, idx) => (
                <li
                  key={item.id ?? `${item.product_name}-${idx}`}
                  className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                    {item.image_src ? (
                      <Image
                        src={item.image_src}
                        alt={item.product_name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="ny-display truncate text-xs font-medium uppercase tracking-[0.04em] text-[var(--fg-strong)]">
                      {item.product_name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--fg-soft)]">
                      {item.variant_label} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="ny-tnum shrink-0 text-xs font-medium text-[var(--fg-strong)]">
                    {formatKesCents(item.unit_price_cents * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-5 md:col-span-5">
          <div className="border border-[var(--ny-line)] bg-[var(--ny-surface)]/30 p-5 text-xs">
            <h2 className="ny-display mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--fg-strong)]">
              <Truck className="h-3.5 w-3.5 text-[var(--fg-soft)]" />
              <span>Dispatch &amp; Totals</span>
            </h2>

            <dl className="space-y-2.5 text-[var(--fg-soft)]">
              <div className="flex justify-between gap-3">
                <dt>Recipient</dt>
                <dd className="text-right font-medium text-[var(--fg-strong)]">
                  {typedOrder.recipient_name}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Destination</dt>
                <dd className="text-right text-[var(--fg-strong)]">
                  {typedOrder.street_address}
                  {typedOrder.apartment_details
                    ? ` (${typedOrder.apartment_details})`
                    : ""}
                  , {typedOrder.city}, {typedOrder.country_name}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Carrier</dt>
                <dd className="text-right text-[var(--fg-strong)]">
                  {typedOrder.shipping_carrier}
                </dd>
              </div>
              {typedOrder.payment_receipt && (
                <div className="flex justify-between gap-3">
                  <dt>Receipt</dt>
                  <dd className="ny-tnum font-semibold text-[var(--fg-strong)]">
                    {typedOrder.payment_receipt}
                  </dd>
                </div>
              )}
              {typedOrder.tracking_code && (
                <div className="flex justify-between gap-3">
                  <dt>Airwaybill</dt>
                  <dd className="ny-tnum font-semibold text-[var(--fg-strong)]">
                    {typedOrder.tracking_code}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-4 space-y-2 border-t border-[var(--ny-line)] pt-4">
              <div className="flex justify-between">
                <span className="text-[var(--fg-soft)]">Subtotal</span>
                <span className="ny-tnum">
                  {formatKesCents(typedOrder.subtotal_cents)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--fg-soft)]">Shipping</span>
                <span className="ny-tnum">
                  {typedOrder.delivery_fee_cents === 0
                    ? "FREE"
                    : formatKesCents(typedOrder.delivery_fee_cents)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--ny-line-strong)] pt-3 text-sm font-bold text-[var(--fg-strong)]">
                <span>TOTAL</span>
                <span className="ny-tnum">
                  {formatKesCents(typedOrder.total_amount_cents)}
                </span>
              </div>
            </div>
          </div>

          {isPaid && <ReceiptDownloader order={typedOrder} />}
        </div>
      </div>
    </div>
  );
}

export default function TrackOrderPage(props: TrackPageProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="ny-section min-h-screen w-full pb-28 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+28px)]"
    >
      <Suspense
        fallback={
          <div className="ny-wrap py-20 text-center text-xs uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            Loading live order status...
          </div>
        }
      >
        <TrackOrderContent {...props} />
      </Suspense>
    </main>
  );
}