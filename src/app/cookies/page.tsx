import type { Metadata } from "next";
import { PolicyLayout } from "@/components/legal/policy-layout";
import { CookiePreferencesPanel } from "@/components/legal/cookie-preferences";

export const metadata: Metadata = {
  title: "Cookie Policy — NAIROBI YETU",
  description:
    "Transparent breakdown of cookies and browser local storage used by Nairobi Yetu, plus live preference controls.",
};

const SECTIONS = [
  { id: "manage", number: "01", title: "Manage Preferences" },
  { id: "inventory", number: "02", title: "Storage & Cookie Inventory" },
  { id: "third-party", number: "03", title: "Payment & Maps Cookies" },
  { id: "browser-controls", number: "04", title: "Browser-Level Controls" },
];

const STORAGE_ROWS = [
  {
    key: "ny-bag-v1",
    type: "localStorage",
    category: "Strictly Necessary",
    purpose: "Persists your shopping bag items, sizes, and quantities across browser tabs.",
    retention: "Until checkout or manual clear",
  },
  {
    key: "ny-theme",
    type: "localStorage",
    category: "Strictly Necessary",
    purpose: "Stores your Obsidian Dark or Raw Bone Light theme preference without flash.",
    retention: "Persistent",
  },
  {
    key: "ny-cookie-consent-v1",
    type: "localStorage",
    category: "Strictly Necessary",
    purpose: "Records your cookie and storage consent selections made on this page.",
    retention: "Persistent",
  },
  {
    key: "ny-saved-v1",
    type: "localStorage",
    category: "Experience & Wishlist",
    purpose: "Saves bookmarked Nairobi Yetu pieces between visits.",
    retention: "Until removed or toggled off",
  },
];

export default function CookiesPage() {
  return (
    <PolicyLayout
      eyebrow="Legal · Browser Storage Transparency"
      title="Cookie Policy"
      subtitle="Nairobi Yetu favors lightweight, privacy-respecting browser storage over invasive third-party advertising trackers."
      lastUpdated="December 2026"
      currentPath="/cookies"
      sections={SECTIONS}
    >
      <section id="manage" className="ny-doc-prose">
        <h2>01 · Manage Your Preferences</h2>
        <p>
          Adjust optional browser storage below. Changes apply immediately on this device.
        </p>
        <div className="mt-4">
          <CookiePreferencesPanel />
        </div>
      </section>

      <section id="inventory" className="ny-doc-prose">
        <h2>02 · Exact Storage &amp; Cookie Inventory</h2>
        <div className="mt-4 overflow-x-auto border border-[var(--ny-line)]">
          <table className="ny-doc-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Mechanism</th>
                <th>Category</th>
                <th>Purpose</th>
                <th>Retention</th>
              </tr>
            </thead>
            <tbody>
              {STORAGE_ROWS.map((row) => (
                <tr key={row.key}>
                  <td className="ny-tnum font-medium text-[var(--fg-strong)]">
                    <code>{row.key}</code>
                  </td>
                  <td>{row.type}</td>
                  <td>{row.category}</td>
                  <td>{row.purpose}</td>
                  <td>{row.retention}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="third-party" className="ny-doc-prose">
        <h2>03 · Checkout &amp; Embedded Third-Party Services</h2>
        <ul>
          <li>
            <strong>Paystack (Card / Apple Pay / Google Pay):</strong> Sets strict
            fraud-prevention and 3D-Secure session cookies only when you transition to
            hosted card checkout.
          </li>
          <li>
            <strong>Google Maps Platform:</strong> Loaded only on the checkout page when
            address autocomplete or the 047 pin map is active.
          </li>
          <li>
            <strong>Social Motion Embeds (/explore):</strong> Instagram, TikTok, and
            YouTube embeds are strictly click-to-load facades; no social iframe loads
            unless you press play.
          </li>
        </ul>
      </section>

      <section id="browser-controls" className="ny-doc-prose">
        <h2>04 · Browser-Level Controls</h2>
        <p>
          You can inspect or clear cookies and site storage anytime via your browser
          settings (Safari, Chrome, Edge, Firefox). Disabling strictly necessary storage
          may prevent your shopping bag from persisting between pages.
        </p>
      </section>
    </PolicyLayout>
  );
}