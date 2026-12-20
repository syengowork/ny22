import type { Metadata } from "next";
import Link from "next/link";
import { PolicyLayout } from "@/components/legal/policy-layout";
import {
  BASE_INCLUDED_WEIGHT_GRAMS,
  DEFAULT_SHIPPING_ZONES,
  PACKAGING_TARE_GRAMS,
  STUDIO_ORIGIN,
  formatKesCents,
} from "@/lib/shipping";

export const metadata: Metadata = {
  title: "Shipping & Worldwide Dispatch — NAIROBI YETU",
  description:
    "Same-day Nairobi rider delivery, Kenya upcountry courier, and DHL Express worldwide shipping rates, weight tiers, free thresholds, and customs disclosures.",
};

const SECTIONS = [
  { id: "dispatch-windows", number: "01", title: "Dispatch Cut-Offs (EAT)" },
  { id: "zone-rates", number: "02", title: "7-Zone Rate Table" },
  { id: "weight-pricing", number: "03", title: "Parcel Weight & Free Shipping" },
  { id: "customs-vat", number: "04", title: "Kenya VAT & DAP Customs" },
  { id: "studio-pickup", number: "05", title: "Nairobi Studio Pickup" },
];

export default function ShippingPage() {
  return (
    <PolicyLayout
      eyebrow="Logistics & Fulfillment · 047"
      title="Shipping & Delivery"
      subtitle="Every piece is quality-checked, pressed, and dispatched from Nairobi, Kenya across Nairobi Metro, upcountry Kenya, East Africa, and worldwide via DHL Express."
      lastUpdated="December 2026"
      currentPath="/shipping"
      sections={SECTIONS}
    >
      <section id="dispatch-windows" className="ny-doc-prose">
        <h2>01 · Dispatch Cut-Offs (Africa/Nairobi · EAT, UTC+3)</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="ny-doc-card p-5">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
              Nairobi Metro Rider
            </p>
            <p className="ny-display ny-tnum mt-1.5 text-lg font-medium text-[var(--fg-strong)]">
              Before 16:00 EAT
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--fg-soft)]">
              Same-day doorstep delivery within 2–6 hours across Nairobi &amp; environs
              (up to {STUDIO_ORIGIN.metroRadiusKm} km from studio).
            </p>
          </div>

          <div className="ny-doc-card p-5">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
              Kenya Regional Courier
            </p>
            <p className="ny-display ny-tnum mt-1.5 text-lg font-medium text-[var(--fg-strong)]">
              Before 16:00 EAT
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--fg-soft)]">
              Dispatched same day via Fargo / G4S Kenya to Mombasa, Kisumu, Nakuru,
              Eldoret, Nanyuki, and major towns (1–2 business days).
            </p>
          </div>

          <div className="ny-doc-card p-5">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
              Worldwide Air Express
            </p>
            <p className="ny-display ny-tnum mt-1.5 text-lg font-medium text-[var(--fg-strong)]">
              Before 14:00 EAT
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--fg-soft)]">
              Mon–Fri DHL Express air manifest from Jomo Kenyatta International Airport
              (NBO) with full end-to-end airwaybill tracking.
            </p>
          </div>
        </div>
      </section>

      <section id="zone-rates" className="ny-doc-prose">
        <h2>02 · Worldwide Shipping Zones &amp; Free Thresholds</h2>
        <p>
          All rates are verified server-side at checkout against live zone configurations
          in Kenyan Shillings (KES). Free shipping activates automatically when your bag
          subtotal meets your destination threshold.
        </p>

        <div className="mt-5 overflow-x-auto border border-[var(--ny-line)]">
          <table className="ny-doc-table">
            <thead>
              <tr>
                <th>Zone</th>
                <th>Carrier</th>
                <th>Base (≤1 kg)</th>
                <th>Extra / 500g</th>
                <th>Free Over</th>
                <th>Estimated Transit</th>
              </tr>
            </thead>
            <tbody className="ny-tnum">
              {DEFAULT_SHIPPING_ZONES.map((z) => (
                <tr key={z.zone_code}>
                  <td className="font-medium text-[var(--fg-strong)]">{z.label}</td>
                  <td>{z.carrier}</td>
                  <td>{z.base_fee_cents === 0 ? "FREE" : formatKesCents(z.base_fee_cents)}</td>
                  <td>
                    {z.extra_half_kg_cents === 0
                      ? "—"
                      : formatKesCents(z.extra_half_kg_cents)}
                  </td>
                  <td>
                    {z.free_threshold_cents
                      ? formatKesCents(z.free_threshold_cents)
                      : "Always Free"}
                  </td>
                  <td>{z.eta_label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="weight-pricing" className="ny-doc-prose">
        <h2>03 · Fair Weight Calculation</h2>
        <p>
          Heavyweight 300 GSM tees (~360g), jacquard 047 jerseys (~260g), headwear (~160g),
          and 16oz canvas totes (~330g) are summed accurately alongside a flat{" "}
          <strong>{PACKAGING_TARE_GRAMS}g</strong> waterproof garment mailer tare. Every
          zone base rate includes up to{" "}
          <strong>{(BASE_INCLUDED_WEIGHT_GRAMS / 1000).toFixed(1)} kg</strong> before
          incremental 500g air-freight tiers apply.
        </p>
      </section>

      <section id="customs-vat" className="ny-doc-prose">
        <h2>04 · Kenya VAT &amp; International Customs (DAP Incoterms® 2020)</h2>
        <ul>
          <li>
            <strong>Domestic Kenya Orders:</strong> Retail prices include 16% Kenya VAT.
            An itemized receipt showing included VAT is issued immediately upon settlement.
          </li>
          <li>
            <strong>International Exports:</strong> Orders shipped outside Kenya are
            zero-rated for Kenya export VAT (0% KE VAT) and dispatched{" "}
            <strong>DAP (Delivered At Place, Incoterms® 2020)</strong>. Any destination
            import duties, customs brokerage fees, or local VAT/GST are assessed by your
            country&apos;s customs authority and payable by the recipient.
          </li>
          <li>
            <strong>Harmonized Tariff Codes:</strong> Commercial export invoices declare
            HS <code>6109.10</code> (cotton apparel), <code>6505.00</code> (headwear), and{" "}
            <code>4202.92</code> (canvas bags).
          </li>
        </ul>
      </section>

      <section id="studio-pickup" className="ny-doc-prose">
        <h2>05 · Nairobi Studio Pickup</h2>
        <p>
          Select <strong>Studio Pickup</strong> at checkout to collect your order free of
          charge from <strong>{STUDIO_ORIGIN.address}</strong> ({STUDIO_ORIGIN.hoursLabel}).
          Orders are packed within 2 hours of payment confirmation. Present your{" "}
          <code>NY047-...</code> order number at collection, or{" "}
          <Link href="/contact" className="ny-ulink text-[var(--fg-strong)]">
            contact our studio desk
          </Link>{" "}
          to authorize a rider pickup on your behalf.
        </p>
      </section>
    </PolicyLayout>
  );
}