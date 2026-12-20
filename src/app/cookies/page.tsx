import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout } from "@/components/legal/policy-layout";

export const metadata: Metadata = {
  title: "Terms & Conditions — NAIROBI YETU",
  description:
    "Terms of sale, KES pricing, limited-drop stock allocation, M-Pesa and Paystack checkout authorization, and intellectual property for Nairobi Yetu.",
};

const SECTIONS = [
  { id: "acceptance", number: "01", title: "Acceptance of Terms" },
  { id: "pricing-payment", number: "02", title: "Pricing, Currency & Payments" },
  { id: "drops-inventory", number: "03", title: "Limited Drops & Stock Allocation" },
  { id: "shipping-risk", number: "04", title: "Shipping, Customs & Title" },
  { id: "ip", number: "05", title: "Intellectual Property" },
  { id: "governing-law", number: "06", title: "Liability & Governing Law" },
];

export default function TermsPage() {
  return (
    <PolicyLayout
      eyebrow="Legal · Terms of Sale"
      title="Terms & Conditions"
      subtitle="These terms govern your access to the Nairobi Yetu digital flagship and every purchase placed through our M-Pesa and worldwide card checkout."
      lastUpdated="December 2026"
      currentPath="/terms"
      sections={SECTIONS}
    >
      <section id="acceptance" className="ny-doc-prose">
        <h2>01 · Acceptance of Terms</h2>
        <p>
          By browsing <strong>Nairobi Yetu</strong> or placing an order, you confirm that
          you are at least 18 years old (or shopping with parental/guardian consent) and
          agree to these Terms &amp; Conditions alongside our{" "}
          <Link href="/shipping" className="ny-ulink text-[var(--fg-strong)]">
            Shipping Policy
          </Link>
          ,{" "}
          <Link href="/returns" className="ny-ulink text-[var(--fg-strong)]">
            Returns Policy
          </Link>
          , and{" "}
          <Link href="/privacy" className="ny-ulink text-[var(--fg-strong)]">
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section id="pricing-payment" className="ny-doc-prose">
        <h2>02 · Pricing, Currency &amp; Payment Authorization</h2>
        <ul>
          <li>
            All catalog prices and order totals are denominated and settled in{" "}
            <strong>Kenyan Shillings (KES)</strong>. International card issuers convert
            KES at their prevailing exchange rate.
          </li>
          <li>
            Prices and shipping rates are verified authoritatively on our server at the
            moment of checkout. If a price or zone rate changes while an item sits in your
            bag, checkout pauses so you can review and confirm the updated total.
          </li>
          <li>
            Submitting an M-Pesa checkout authorizes a Safaricom STK Push prompt to your
            provided mobile number. Submitting a card or Apple Pay checkout redirects you
            to Paystack&apos;s encrypted settlement gateway.
          </li>
        </ul>
      </section>

      <section id="drops-inventory" className="ny-doc-prose">
        <h2>03 · Limited Drops &amp; Atomic Stock Allocation</h2>
        <p>
          Nairobi Yetu capsules are produced in numbered batches. Inventory is deducted
          atomically only upon verified payment settlement. In the rare event two buyers
          settle the final unit simultaneously, the second order is flagged as{" "}
          <code>paid_backorder</code>: our Nairobi studio contacts you within 24 hours to
          offer either priority fulfillment from studio reserve or an immediate 100%
          refund.
        </p>
      </section>

      <section id="shipping-risk" className="ny-doc-prose">
        <h2>04 · Delivery, International Customs &amp; Risk of Loss</h2>
        <p>
          Customers are responsible for supplying accurate street addresses, postal codes
          (where required by DHL Express), and reachable phone numbers. International
          orders ship <strong>DAP (Incoterms® 2020)</strong>; refusal to clear destination
          customs may result in return freight deductions from any eligible refund.
        </p>
      </section>

      <section id="ip" className="ny-doc-prose">
        <h2>05 · Intellectual Property</h2>
        <p>
          All Nairobi Yetu wordmarks, three-star crests, 047 artwork, garment graphics,
          3D showroom assets, lookbook photography, and film cuts are the exclusive
          intellectual property of Nairobi Yetu. Unauthorized commercial reproduction,
          bootlegging, or scraping is strictly prohibited.
        </p>
      </section>

      <section id="governing-law" className="ny-doc-prose">
        <h2>06 · Limitation of Liability &amp; Governing Law</h2>
        <p>
          To the fullest extent permitted by law, Nairobi Yetu&apos;s aggregate liability
          for any claim arising from an order is limited to the total amount paid for that
          order. These Terms are governed by and construed in accordance with the laws of
          the <strong>Republic of Kenya</strong>, with disputes subject to the
          jurisdiction of the courts of Nairobi, Kenya.
        </p>
      </section>
    </PolicyLayout>
  );
}