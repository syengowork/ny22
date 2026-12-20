"use client";

import { CreditCard, ShieldCheck, Smartphone } from "lucide-react";

export type CheckoutPaymentMethod = "mpesa" | "card" | "apple_pay" | "google_pay";

interface PaymentMethodSectionProps {
  paymentMethod: CheckoutPaymentMethod;
  setPaymentMethod: (m: CheckoutPaymentMethod) => void;
  countryCode: string;
}

export function PaymentMethodSection({
  paymentMethod,
  setPaymentMethod,
  countryCode,
}: PaymentMethodSectionProps) {
  const isKenya = countryCode === "KE";

  const options: {
    id: CheckoutPaymentMethod;
    title: string;
    subtitle: string;
    badge: string;
    disabled?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: "mpesa",
      title: "M-Pesa Express (STK Push)",
      subtitle: isKenya
        ? "Instant Safaricom mobile prompt directly on your handset"
        : "Available for Kenya (KE) orders only",
      badge: "Safaricom",
      disabled: !isKenya,
      icon: <Smartphone className="h-4 w-4" />,
    },
    {
      id: "card",
      title: "Visa / Mastercard / Debit",
      subtitle: "Global 3D-Secure card settlement via Paystack (billed in KES)",
      badge: "Worldwide",
      icon: <CreditCard className="h-4 w-4" />,
    },
    {
      id: "apple_pay",
      title: "Apple Pay / Express Wallet",
      subtitle: "One-tap biometric checkout on Safari & supported mobile devices",
      badge: "Express",
      icon: <ShieldCheck className="h-4 w-4" />,
    },
  ];

  return (
    <section className="border border-[var(--ny-line)] bg-[var(--ny-surface)]/30 p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-[var(--ny-line)] pb-3.5">
        <h2 className="ny-display flex items-center gap-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--fg-strong)]">
          <CreditCard className="h-3.5 w-3.5 text-[var(--fg-soft)]" />
          <span>03 · Payment Method</span>
        </h2>
        <span className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
          256-Bit Encrypted
        </span>
      </div>

      <div className="space-y-2.5">
        {options.map((opt) => {
          const active = paymentMethod === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={opt.disabled}
              onClick={() => setPaymentMethod(opt.id)}
              aria-pressed={active}
              className={`flex w-full items-center justify-between gap-4 border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                active
                  ? "border-[var(--fg-strong)] bg-[var(--ny-surface)] text-[var(--fg-strong)]"
                  : "border-[var(--ny-line)] text-[var(--fg-soft)] hover:border-[var(--ny-line-strong)]"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 shrink-0">{opt.icon}</span>
                <div>
                  <p className="ny-display text-xs font-medium uppercase tracking-[0.12em]">
                    {opt.title}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-70">{opt.subtitle}</p>
                </div>
              </div>

              <span className="shrink-0 border border-[var(--ny-line-strong)] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.18em]">
                {opt.badge}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}