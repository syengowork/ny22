"use client";

import { Mail, Smartphone, User } from "lucide-react";

interface ContactSectionProps {
  customerName: string;
  setCustomerName: (v: string) => void;
  customerEmail: string;
  setCustomerEmail: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  phoneError: boolean;
  isMpesa: boolean;
  dialCode: string;
  separateRecipient: boolean;
  setSeparateRecipient: (v: boolean) => void;
}

export function ContactSection({
  customerName,
  setCustomerName,
  customerEmail,
  setCustomerEmail,
  phone,
  setPhone,
  phoneError,
  isMpesa,
  dialCode,
  separateRecipient,
  setSeparateRecipient,
}: ContactSectionProps) {
  return (
    <section className="border border-[var(--ny-line)] bg-[var(--ny-surface)]/30 p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-[var(--ny-line)] pb-3.5">
        <h2 className="ny-display flex items-center gap-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--fg-strong)]">
          <User className="h-3.5 w-3.5 text-[var(--fg-soft)]" />
          <span>01 · Contact Details</span>
        </h2>
        <span className="text-[9px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
          Required for dispatch
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="ny-customer-name"
            className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
          >
            Full Name
          </label>
          <input
            id="ny-customer-name"
            name="customerName"
            type="text"
            required
            autoComplete="name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Amani Ochieng"
            className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs tracking-[0.03em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="ny-customer-email"
            className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
          >
            Email (Receipt &amp; Tracking)
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
            <input
              id="ny-customer-email"
              name="customerEmail"
              type="email"
              required
              autoComplete="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="amani@domain.com"
              className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 pl-10 pr-3.5 text-xs tracking-[0.03em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="ny-customer-phone"
              className="text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
            >
              {isMpesa ? "M-Pesa Mobile Number" : "Mobile / Courier Phone"}
            </label>
            {phoneError && (
              <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c93b32]">
                Invalid format
              </span>
            )}
          </div>
          <div className="relative">
            <Smartphone
              className={`pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                phoneError ? "text-[#c93b32]" : "text-[var(--fg-subtle)]"
              }`}
            />
            <input
              id="ny-customer-phone"
              name="customerPhone"
              type="tel"
              required
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={isMpesa ? "0712 345 678" : `${dialCode} 712 345 678`}
              className={`ny-tnum h-11 w-full border bg-[var(--ny-surface)]/45 pl-10 pr-3.5 text-xs tracking-[0.04em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:outline-none ${
                phoneError
                  ? "border-[#c93b32] focus:border-[#c93b32]"
                  : "border-[var(--ny-line-strong)] focus:border-[var(--fg-strong)]"
              }`}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-[var(--fg-subtle)]">
            {isMpesa
              ? "Safaricom STK Push prompt will be sent to this handset."
              : "Used by DHL / courier solely for customs & doorstep handoff."}
          </p>
        </div>
      </div>

      {/* Optional Gift / Different Recipient */}
      <div className="mt-5 border-t border-[var(--ny-line)] pt-4">
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-[var(--fg)]">
          <input
            type="checkbox"
            checked={separateRecipient}
            onChange={(e) => setSeparateRecipient(e.target.checked)}
            className="ny-checkbox"
          />
          <span className="text-[11px] font-medium uppercase tracking-[0.14em]">
            Sending as a gift / someone else receiving
          </span>
        </label>

        {separateRecipient && (
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-dashed border-[var(--ny-line)] pt-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ny-recipient-name"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Recipient Name
              </label>
              <input
                id="ny-recipient-name"
                name="recipientName"
                required
                placeholder="Recipient Full Name"
                className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="ny-recipient-phone"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Recipient Phone
              </label>
              <input
                id="ny-recipient-phone"
                name="recipientPhone"
                type="tel"
                required
                placeholder={`${dialCode} ...`}
                className="ny-tnum h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}