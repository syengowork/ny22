"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Check, ShieldCheck } from "lucide-react";

interface CookieConsentState {
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt?: string;
}

const CONSENT_KEY = "ny-cookie-consent-v1";
const DEFAULT_CONSENT: CookieConsentState = {
  necessary: true,
  preferences: true,
  analytics: false,
};

let consentCache: CookieConsentState = DEFAULT_CONSENT;
let hydrated = false;
const listeners = new Set<() => void>();

function hydrateOnce() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
      consentCache = {
        necessary: true,
        preferences: Boolean(parsed.preferences ?? true),
        analytics: Boolean(parsed.analytics ?? false),
        updatedAt: parsed.updatedAt,
      };
    }
  } catch {
    consentCache = DEFAULT_CONSENT;
  }
}

function subscribeConsent(cb: () => void) {
  hydrateOnce();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getConsentSnapshot() {
  hydrateOnce();
  return consentCache;
}

function getConsentServerSnapshot() {
  return DEFAULT_CONSENT;
}

function saveConsent(next: Omit<CookieConsentState, "necessary">) {
  hydrateOnce();
  consentCache = {
    necessary: true,
    preferences: next.preferences,
    analytics: next.analytics,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify(consentCache));
      if (!next.preferences) {
        window.localStorage.removeItem("ny-saved-v1");
      }
    } catch {
      // Ignore restricted storage contexts
    }
  }
  listeners.forEach((l) => l());
}

export function CookiePreferencesPanel() {
  const consent = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getConsentServerSnapshot
  );

  const [savedNotice, setSavedNotice] = useState(false);
  const timerRef = useRef<number | null>(null);

  const flashSaved = () => {
    setSavedNotice(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="ny-doc-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ny-line)] pb-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--fg-strong)]" />
          <h3 className="ny-display text-xs font-semibold uppercase tracking-[0.22em] text-[var(--fg-strong)]">
            Interactive Storage &amp; Cookie Controls
          </h3>
        </div>
        {savedNotice && (
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-500"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Preferences Saved</span>
          </span>
        )}
      </div>

      <div className="divide-y divide-[var(--ny-line)]">
        {/* Strictly Necessary */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--fg-strong)]">
              Strictly Necessary
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--fg-soft)]">
              Powers your shopping bag (<code>ny-bag-v1</code>), Obsidian/Raw Bone theme
              choice (<code>ny-theme</code>), and secure Paystack/M-Pesa checkout handoff.
            </p>
          </div>
          <span className="shrink-0 border border-[var(--ny-line-strong)] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-strong)]">
            Always On
          </span>
        </div>

        {/* Experience & Wishlist */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--fg-strong)]">
              Experience &amp; Saved Wishlist
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--fg-soft)]">
              Remembers pieces you bookmark with the heart icon (<code>ny-saved-v1</code>)
              across visits on this device.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={consent.preferences}
            aria-label="Toggle Experience and Wishlist storage"
            onClick={() => {
              saveConsent({
                preferences: !consent.preferences,
                analytics: consent.analytics,
              });
              flashSaved();
            }}
            className={`ny-toggle-track ${consent.preferences ? "is-on" : ""}`}
          >
            <span className="ny-toggle-thumb" />
          </button>
        </div>

        {/* Performance Telemetry */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--fg-strong)]">
              Storefront Performance Analytics
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--fg-soft)]">
              Helps us measure page load speed and stock demand anonymously without
              cross-site ad tracking.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={consent.analytics}
            aria-label="Toggle Storefront Performance Analytics"
            onClick={() => {
              saveConsent({
                preferences: consent.preferences,
                analytics: !consent.analytics,
              });
              flashSaved();
            }}
            className={`ny-toggle-track ${consent.analytics ? "is-on" : ""}`}
          >
            <span className="ny-toggle-thumb" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-2.5 border-t border-[var(--ny-line)] pt-4">
        <button
          type="button"
          onClick={() => {
            saveConsent({ preferences: true, analytics: true });
            flashSaved();
          }}
          className="ny-pill h-9 px-4 text-[10px]"
        >
          <span>Accept All</span>
        </button>
        <button
          type="button"
          onClick={() => {
            saveConsent({ preferences: false, analytics: false });
            flashSaved();
          }}
          className="inline-flex h-9 items-center rounded-full border border-[var(--ny-line-strong)] px-4 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-soft)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
        >
          Essential Only
        </button>
      </div>
    </div>
  );
}