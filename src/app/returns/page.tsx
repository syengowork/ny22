import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout } from "@/components/legal/policy-layout";

export const metadata: Metadata = {
  title: "Returns & Exchanges — NAIROBI YETU",
  description:
    "14-day Kenya and 21-day international returns, fast Nairobi size exchanges, M-Pesa and Paystack card refund timelines.",
};

const SECTIONS = [
  { id: "return-windows", number: "01", title: "Return & Exchange Windows" },
  { id: "eligibility", number: "02", title: "Garment Condition Standards" },
  { id: "size-exchanges", number: "03", title: "Fast Nairobi Size Exchanges" },
  { id: "refund-timelines", number: "04", title: "M-Pesa & Card Refunds" },
  { id: "how-to-start", number: "05", title: "How to Initiate a Return" },
];

export default function ReturnsPage() {
  return (
    <PolicyLayout
      eyebrow="Client Care · Exchanges & Refunds"
      title="Returns & Exchanges"
      subtitle="Boxy streetwear lives and dies by drape. If a silhouette or size isn't right, our Nairobi studio makes exchanges and refunds straightforward."
      lastUpdated="December 2026"
      currentPath="/returns"
      sections={SECTIONS}
    >
      <section id="return-windows" className="ny-doc-prose">
        <h2>01 · Return &amp; Exchange Windows</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="ny-doc-card p-5">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
              Kenya Orders
            </p>
            <p className="ny-display mt-1.5 text-xl font-medium text-[var(--fg-strong)]">
              14 Days from Delivery
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--fg-soft)]">
              Eligible for free size exchange at our Nairobi studio or door-to-door rider
              swap (standard rider fee applies unless the item arrived defective).
            </p>
          </div>

          <div className="ny-doc-card p-5">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
              International Orders
            </p>
            <p className="ny-display mt-1.5 text-xl font-medium text-[var(--fg-strong)]">
              21 Days from Delivery
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--fg-soft)]">
              Return via tracked courier to our Nairobi dispatch hub. Return freight and
              original destination customs duties are non-refundable unless our error.
            </p>
          </div>
        </div>
      </section>

      <section id="eligibility" className="ny-doc-prose">
        <h2>02 · Garment Condition Standards</h2>
        <p>To keep every limited-run 047 piece archival-grade, returned items must be:</p>
        <ul>
          <li>Unworn, unwashed, unaltered, and free of cologne, deodorant, or makeup marks.</li>
          <li>Returned with all original woven neck labels, hangtags, and Nairobi Yetu carrier bag.</li>
          <li>Accompanied by your <code>NY047-...</code> order number or official receipt.</li>
        </ul>
        <p>
          <strong>Exceptions:</strong> Defective, damaged, or mis-shipped garments are
          replaced or refunded in full (including all courier fees) when reported with
          photographs within 48 hours of delivery.
        </p>
      </section>

      <section id="size-exchanges" className="ny-doc-prose">
        <h2>03 · Instant Nairobi Size Exchanges</h2>
        <p>
          Need to step up or down a size on a Nairobi Edition 300 GSM tee or 047 Jersey?
          If your requested size is live in stock, we reserve it immediately upon approval
          and dispatch a rider swap within Nairobi Metro so you hand over the original
          piece as the new size arrives.
        </p>
      </section>

      <section id="refund-timelines" className="ny-doc-prose">
        <h2>04 · Refund Methods &amp; Processing Times</h2>
        <p>
          Once received and inspected at our Nairobi studio (typically within 1–2 business
          days), refunds are returned strictly to the original payment method:
        </p>
        <ul>
          <li>
            <strong>Safaricom M-Pesa:</strong> Reversed within <strong>1–3 business days</strong>{" "}
            to the originating M-Pesa number.
          </li>
          <li>
            <strong>Visa / Mastercard / Apple Pay (Paystack):</strong> Initiated within 24
            hours; bank posting takes <strong>5–10 business days</strong> depending on your
            card issuer.
          </li>
          <li>
            <strong>Store Credit:</strong> Issued immediately upon inspection for instant
            use on upcoming 047 drops.
          </li>
        </ul>
      </section>

      <section id="how-to-start" className="ny-doc-prose">
        <h2>05 · How to Initiate a Return</h2>
        <ol>
          <li>
            Visit our{" "}
            <Link href="/contact" className="ny-ulink text-[var(--fg-strong)]">
              Contact Us
            </Link>{" "}
            page and choose <strong>Returns &amp; Exchanges</strong>.
          </li>
          <li>
            Include your <code>NY047-...</code> order number, piece/size, and whether you
            prefer a size swap, store credit, or refund.
          </li>
          <li>
            Our studio desk confirms your return authorization and coordinates studio
            drop-off, Nairobi rider pickup, or international return instructions.
          </li>
        </ol>
      </section>
    </PolicyLayout>
  );
}