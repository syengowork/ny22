import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout } from "@/components/legal/policy-layout";

export const metadata: Metadata = {
  title: "Privacy Policy — NAIROBI YETU",
  description:
    "How Nairobi Yetu collects, secures, and protects personal data under the Kenya Data Protection Act (2019) and international privacy standards.",
};

const SECTIONS = [
  { id: "scope", number: "01", title: "Scope & Data Controller" },
  { id: "data-collected", number: "02", title: "Information We Collect" },
  { id: "zero-trust", number: "03", title: "Zero-Trust Payment & Order Security" },
  { id: "processors", number: "04", title: "Infrastructure & Sub-Processors" },
  { id: "retention-rights", number: "05", title: "Retention & Your Rights" },
];

export default function PrivacyPage() {
  return (
    <PolicyLayout
      eyebrow="Legal · Kenya DPA (2019) & GDPR"
      title="Privacy Policy"
      subtitle="Nairobi Yetu collects only the information strictly necessary to fulfill your order, verify payments, clear international customs, and deliver your parcel."
      lastUpdated="December 2026"
      currentPath="/privacy"
      sections={SECTIONS}
    >
      <section id="scope" className="ny-doc-prose">
        <h2>01 · Scope &amp; Data Controller</h2>
        <p>
          This Privacy Policy explains how <strong>Nairobi Yetu</strong> (&ldquo;047&rdquo;,
          &ldquo;we&rdquo;, &ldquo;us&rdquo;) handles personal data collected via our
          storefront, checkout, and client care channels in compliance with the{" "}
          <strong>Kenya Data Protection Act, 2019</strong> (Office of the Data Protection
          Commissioner) and applicable international privacy regulations (including UK/EU
          GDPR for international customers).
        </p>
      </section>

      <section id="data-collected" className="ny-doc-prose">
        <h2>02 · Information We Collect</h2>
        <ul>
          <li>
            <strong>Order &amp; Contact Information:</strong> Full name, email address,
            phone number (for M-Pesa STK Push and courier arrival coordination), and
            optional gift recipient details.
          </li>
          <li>
            <strong>Fulfillment &amp; Location Details:</strong> Country, city, postal
            code, street address, apartment/gate notes, and optional map pin coordinates
            you explicitly confirm to compute Nairobi Metro rider distance.
          </li>
          <li>
            <strong>Transaction Metadata:</strong> Order number, itemized SKUs, parcel
            weight, shipping zone, and payment confirmation receipts returned by Safaricom
            Daraja or Paystack. We <strong>never</strong> see or store your M-Pesa PIN or
            full payment card numbers.
          </li>
          <li>
            <strong>Drop Alerts:</strong> Your email address solely if you opt into Drop
            Dispatch notifications in the footer.
          </li>
        </ul>
      </section>

      <section id="zero-trust" className="ny-doc-prose">
        <h2>03 · Zero-Trust Security Architecture</h2>
        <p>
          Customer order tables are protected with strict PostgreSQL Row-Level Security
          (RLS) denying all anonymous reads and writes. Order tracking pages require both
          your order number and a unique 48-character cryptographic tracking token, and
          tracking responses deliberately omit private email addresses and phone numbers.
        </p>
      </section>

      <section id="processors" className="ny-doc-prose">
        <h2>04 · Trusted Sub-Processors</h2>
        <p>
          We never sell or rent your personal data. Data is shared strictly with essential
          infrastructure partners required to complete your order:
        </p>
        <ul>
          <li>
            <strong>Safaricom Daraja (M-Pesa):</strong> Processes Kenya mobile money STK
            Push prompts and verifies settlement receipts.
          </li>
          <li>
            <strong>Paystack:</strong> PCI-DSS Level 1 processor handling global Visa,
            Mastercard, Apple Pay, and Google Pay card settlements.
          </li>
          <li>
            <strong>Supabase &amp; Vercel:</strong> Encrypted database hosting and edge
            application delivery over HTTPS/TLS.
          </li>
          <li>
            <strong>Google Maps Platform:</strong> Optional address autocomplete and
            rooftop pin geocoding at checkout.
          </li>
          <li>
            <strong>Delivery Partners:</strong> Nairobi Yetu riders, Fargo / G4S Kenya,
            and DHL Express Worldwide (receiving only recipient delivery and customs data).
          </li>
        </ul>
      </section>

      <section id="retention-rights" className="ny-doc-prose">
        <h2>05 · Data Retention &amp; Your Privacy Rights</h2>
        <p>
          Order invoices and statutory tax records are retained for 7 years in accordance
          with Kenya Revenue Authority (KRA) requirements. You may request access to,
          correction of, export of, or deletion of non-statutory personal data at any time
          via our{" "}
          <Link href="/contact" className="ny-ulink text-[var(--fg-strong)]">
            Contact Us
          </Link>{" "}
          page or by emailing <code>care@nairobiyetu.com</code>. Manage browser storage
          preferences anytime on our{" "}
          <Link href="/cookies" className="ny-ulink text-[var(--fg-strong)]">
            Cookie Policy
          </Link>{" "}
          page.
        </p>
      </section>
    </PolicyLayout>
  );
}