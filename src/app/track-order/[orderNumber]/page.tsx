import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Clock, Package, ShieldAlert, Truck } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatKesCents } from "@/lib/shipping";
import { reconcilePaystackReturn, retryMpesaPayment } from "@/app/checkout/actions";
import { OrderPoller } from "@/components/checkout/OrderPoller";
import {
  ReceiptDownloader,
  type ReceiptOrderData,
} from "@/components/checkout/ReceiptDownloader";

interface TrackPageProps {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string; reference?: string; warn?: string }>;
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
          For your privacy, Nairobi Yetu orders require the full secure tracking token from your confirmation link.
        </p>
        <Link href="/shop" className="ny-pill mt-6 h-11 px-6">
          <span>Return to Shop</span>
        </Link>
      </div>
    );
  }

  // Reconcile instant Paystack redirect before rendering
  if (reference) {
    await reconcilePaystackReturn(orderNumber, token, reference);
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
          Verify your order number and secure tracking token, or contact +254 704 372 003.
        </p>
        <Link href="/shop" className="ny-pill mt-6 h-11 px-6">
          <span>Browse Archive</span>
        </Link>
      </div>
    );
  }

  const typedOrder = order as ReceiptOrderData & {
    payment_provider: string;
    tracking_code?: string | null;
    paid_at?: string | null;
    apartment_details?: string | null;
  };

  const isPending = typedOrder.status === "pending_payment";
  const isFailed = typedOrder.status === "failed" || typedOrder.status === "cancelled";
  const isPaid = getStepIndex(typedOrder.status) >= 0;
  const activeStep = getStepIndex(typedOrder.status);

  const handleRetryAction = async () => {
    "use server";
    await retryMpesaPayment(orderNumber, token);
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

        <span className="border border-[var(--ny-line-strong)] bg-[var(--ny-surface)] px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-strong)]">
          {typedOrder.status.replace(/_/g, " ")}
        </span>
      </div>

      {warn && isPending && (
        <div className="mb-5 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/65 p-4 text-xs text-[var(--fg)]">
          {warn}
        </div>
      )}

      {/* Live Payment Polling while pending */}
      <div className="mb-6">
        <OrderPoller active={isPending} />
      </div>

      {/* Retry STK Push option for M-Pesa pending/failed orders */}
      {(isPending || isFailed) && typedOrder.payment_provider === "daraja" && (
        <form
          action={handleRetryAction}
          className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-[var(--ny-line)] bg-[var(--ny-surface)]/35 p-4"
        >
          <div className="text-xs text-[var(--fg-soft)]">
            Didn&apos;t receive the M-Pesa PIN prompt or timed out?
          </div>
          <button type="submit" className="ny-pill h-10 px-5">
            <span>Resend M-Pesa Prompt</span>
          </button>
        </form>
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
                <li key={`${item.product_name}-${idx}`} className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0">
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                    {"image_src" in item && typeof item.image_src === "string" && item.image_src ? (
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
                  {typedOrder.street_address}, {typedOrder.city},{" "}
                  {typedOrder.country_name}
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
                <span className="ny-tnum">{formatKesCents(typedOrder.subtotal_cents)}</span>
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
                <span className="ny-tnum">{formatKesCents(typedOrder.total_amount_cents)}</span>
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