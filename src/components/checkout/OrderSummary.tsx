"use client";

import Image from "next/image";
import { AlertCircle, ChevronDown, ChevronUp, Info, Loader2, Lock } from "lucide-react";
import { formatKesCents, type ShippingQuote } from "@/lib/shipping";
import type { CheckoutPaymentMethod } from "@/components/checkout/PaymentMethodSection";

export interface CheckoutSummaryItem {
  key: string;
  name: string;
  colorway: string;
  size: string;
  quantity: number;
  unitPriceCents: number;
  imageSrc?: string;
}

interface OrderSummaryProps {
  items: CheckoutSummaryItem[];
  subtotalCents: number;
  quote: ShippingQuote;
  grandTotalCents: number;
  paymentMethod: CheckoutPaymentMethod;
  phone: string;
  loading: boolean;
  error: string | null;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
  acceptedTerms: boolean;
  setAcceptedTerms: (v: boolean) => void;
  isSubmitDisabled: boolean;
}

export function OrderSummary({
  items,
  subtotalCents,
  quote,
  grandTotalCents,
  paymentMethod,
  phone,
  loading,
  error,
  mobileOpen,
  setMobileOpen,
  acceptedTerms,
  setAcceptedTerms,
  isSubmitDisabled,
}: OrderSummaryProps) {
  const totalQty = items.reduce((s, i) => s + i.quantity, 0);
  const freeProgressPct =
    quote.freeThresholdCents && quote.freeThresholdCents > 0
      ? Math.min(100, Math.round((subtotalCents / quote.freeThresholdCents) * 100))
      : 100;

  return (
    <div className="sticky top-[calc(var(--ny-topbar-h)+24px)] space-y-4">
      {/* Mobile Collapsible Header */}
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-expanded={mobileOpen}
        className="flex w-full items-center justify-between border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/55 px-4 py-3.5 text-left lg:hidden"
      >
        <span className="ny-display text-xs font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]">
          Order Summary ({totalQty})
        </span>
        <span className="flex items-center gap-2">
          <span className="ny-tnum text-xs font-semibold text-[var(--fg-strong)]">
            {formatKesCents(grandTotalCents)}
          </span>
          {mobileOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--fg-soft)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--fg-soft)]" />
          )}
        </span>
      </button>

      <div
        className={`border border-[var(--ny-line)] bg-[var(--ny-surface)]/35 p-5 sm:p-6 ${
          mobileOpen ? "block" : "hidden lg:block"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-4">
          <h2 className="ny-display text-xs font-medium uppercase tracking-[0.24em] text-[var(--fg-strong)]">
            Your Bag ({totalQty})
          </h2>
          <span className="ny-tnum text-[10px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
            {(quote.parcelWeightGrams / 1000).toFixed(2)} kg
          </span>
        </div>

        {/* Free Shipping Progress Meter */}
        {quote.freeThresholdCents !== null && (
          <div className="mt-4 border border-[var(--ny-line)] bg-[var(--bg)]/55 p-3">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em]">
              <span className="text-[var(--fg-soft)]">
                {quote.isFreeShipping
                  ? `Free ${quote.zoneLabel} Unlocked`
                  : `Add ${formatKesCents(quote.amountToFreeShippingCents)} for Free ${quote.zoneLabel}`}
              </span>
              <span className="ny-tnum font-semibold text-[var(--fg-strong)]">
                {freeProgressPct}%
              </span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden bg-[var(--ny-line)]">
              <div
                className="h-full bg-[var(--fg-strong)] transition-all duration-500"
                style={{ width: `${freeProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Itemized Bag List */}
        <ul
          data-lenis-prevent
          className="my-5 max-h-[34svh] divide-y divide-[var(--ny-line)] overflow-y-auto pr-1"
        >
          {items.map((item) => (
            <li key={item.key} className="flex gap-3.5 py-3 first:pt-0 last:pb-0">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                {item.imageSrc ? (
                  <Image
                    src={item.imageSrc}
                    alt={item.name}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Image
                      src="/logo.svg"
                      alt=""
                      width={32}
                      height={14}
                      unoptimized
                      className="ny-brand-mark h-4 w-auto opacity-30"
                    />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="ny-display truncate text-xs font-medium uppercase tracking-[0.04em] text-[var(--fg-strong)]">
                  {item.name}
                </p>
                <p className="mt-0.5 truncate text-[10px] uppercase tracking-[0.14em] text-[var(--fg-soft)]">
                  {item.colorway} · Size {item.size}
                </p>
                <p className="ny-tnum mt-1 text-[10px] text-[var(--fg-subtle)]">
                  Qty {item.quantity}
                </p>
              </div>

              <span className="ny-tnum shrink-0 text-xs font-medium text-[var(--fg-strong)]">
                {formatKesCents(item.unitPriceCents * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        {/* Financial Breakdown */}
        <div className="space-y-2.5 border-t border-[var(--ny-line)] pt-4 text-xs">
          <div className="flex justify-between text-[var(--fg-soft)]">
            <span className="uppercase tracking-[0.16em]">Subtotal</span>
            <span className="ny-tnum font-medium text-[var(--fg-strong)]">
              {formatKesCents(subtotalCents)}
            </span>
          </div>

          <div className="flex justify-between text-[var(--fg-soft)]">
            <span className="uppercase tracking-[0.16em]">
              Shipping ({quote.zoneLabel})
            </span>
            <span className="ny-tnum font-semibold text-[var(--fg-strong)]">
              {quote.isFreeShipping
                ? "FREE"
                : formatKesCents(quote.deliveryFeeCents)}
            </span>
          </div>

          <div className="flex justify-between text-[11px] text-[var(--fg-subtle)]">
            <span>
              {quote.isInternational
                ? "Export Tax (DAP Incoterms® 2020)"
                : "Included Kenya VAT (16%)"}
            </span>
            <span className="ny-tnum">
              {quote.isInternational
                ? "0% KE VAT"
                : formatKesCents(quote.includedVatCents)}
            </span>
          </div>

          <div className="flex items-baseline justify-between border-t border-[var(--ny-line-strong)] pt-3.5">
            <span className="ny-display text-sm font-semibold uppercase tracking-[0.18em] text-[var(--fg-strong)]">
              Total Due
            </span>
            <span className="ny-tnum ny-display text-lg font-bold text-[var(--fg-strong)]">
              {formatKesCents(grandTotalCents)}
            </span>
          </div>
        </div>

        {/* Tax / Customs Legal Disclosure */}
        <div className="mt-4 flex items-start gap-2.5 border border-[var(--ny-line)] bg-[var(--bg)]/50 p-3 text-[10px] leading-relaxed text-[var(--fg-soft)]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fg-strong)]" />
          <p>{quote.taxDisclosure}</p>
        </div>

        {/* Terms Acceptance */}
        <div className="mt-4">
          <label
            htmlFor="ny-terms"
            className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-relaxed text-[var(--fg-soft)]"
          >
            <input
              id="ny-terms"
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="ny-checkbox mt-0.5"
            />
            <span>
              I confirm my shipping address, accept Nairobi Yetu dispatch &amp;
              {quote.isInternational ? " international customs (DAP)" : " return"}{" "}
              terms, and authorize{" "}
              {paymentMethod === "mpesa"
                ? `an M-Pesa STK prompt to ${phone || "my phone"}.`
                : "secure Paystack checkout."}
            </span>
          </label>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 border border-[#c93b32]/40 bg-[#c93b32]/10 p-3 text-xs text-[#e55c54]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Submit CTA */}
        <button
          type="submit"
          form="ny-checkout-form"
          disabled={isSubmitDisabled}
          className="ny-pill mt-5 h-12 w-full disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Securing Order...</span>
            </>
          ) : (
            <span>
              {paymentMethod === "mpesa"
                ? `Pay ${formatKesCents(grandTotalCents)} via M-Pesa`
                : `Continue to Pay ${formatKesCents(grandTotalCents)}`}
            </span>
          )}
        </button>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
          <Lock className="h-3 w-3" />
          <span>Daraja &amp; Paystack Verified</span>
        </p>
      </div>
    </div>
  );
}