"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Clock, Copy, Mail, MapPin, Phone, Send } from "lucide-react";
import { StreetArrowUpRightIcon } from "@/components/icons/street-icons";
import { STUDIO_ORIGIN } from "@/lib/shipping";

const INQUIRY_TOPICS = [
  "Order & Dispatch",
  "Sizing & Fit Advice",
  "Worldwide Shipping",
  "Returns & Exchanges",
  "Stylists & Press",
] as const;

type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

interface StudioClockState {
  isOpen: boolean;
  timeLabel: string;
}

export function ContactExperience() {
  const [topic, setTopic] = useState<InquiryTopic>("Order & Dispatch");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [message, setMessage] = useState("");
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"phone" | "email" | null>(null);
  const [studioClock, setStudioClock] = useState<StudioClockState | null>(null);

  const copyTimerRef = useRef<number | null>(null);

  // Client-only Nairobi EAT studio status (safe with Next.js 16 Cache Components)
  useEffect(() => {
    const syncClock = () => {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: STUDIO_ORIGIN.timezone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());

      const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
      const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
      const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
      const isOpen = weekday !== "Sun" && hour >= 9 && hour < 19;

      setStudioClock({
        isOpen,
        timeLabel: `${String(hour).padStart(2, "0")}:${minute} EAT`,
      });
    };

    const rafId = window.requestAnimationFrame(syncClock);
    const intervalId = window.setInterval(syncClock, 60_000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = async (key: "phone" | "email", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setSubmittedTicket(`NY-CARE-${suffix}`);
  };

  const mailtoEscalation = `mailto:care@nairobiyetu.com?subject=${encodeURIComponent(
    `[${topic}]${orderRef ? ` ${orderRef}` : ""} — ${name || "Inquiry"}`
  )}&body=${encodeURIComponent(message)}`;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left: Studio Inquiry Form */}
      <section
        id="studio-form"
        className="ny-doc-card p-5 sm:p-8 lg:col-span-7"
        aria-labelledby="contact-form-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ny-line)] pb-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
              Direct Studio Desk
            </p>
            <h2
              id="contact-form-heading"
              className="ny-display mt-1 text-lg font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)]"
            >
              Send a Message
            </h2>
          </div>
          <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
            Replies &lt; 4 hrs (EAT)
          </span>
        </div>

        {submittedTicket ? (
          <div className="py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--fg-strong)] text-[var(--fg-strong)]">
              <Check className="h-5 w-5" />
            </div>
            <p className="ny-tnum mt-4 text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
              Reference · {submittedTicket}
            </p>
            <h3 className="ny-display mt-2 text-xl font-medium uppercase tracking-[0.12em] text-[var(--fg-strong)]">
              Message Logged with 047 Studio
            </h3>
            <p className="mx-auto mt-2.5 max-w-[42ch] text-xs leading-relaxed text-[var(--fg-soft)]">
              Thank you, {name}. Our Nairobi client care desk has queued your{" "}
              <strong>{topic}</strong> inquiry and will respond to{" "}
              <span className="text-[var(--fg-strong)]">{email}</span>.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a href={mailtoEscalation} className="ny-pill h-10 px-5">
                <span>Send Copy via Email App</span>
                <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setSubmittedTicket(null);
                  setMessage("");
                  setOrderRef("");
                }}
                className="inline-flex h-10 items-center rounded-full border border-[var(--ny-line-strong)] px-4 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
              >
                New Inquiry
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Topic Selector */}
            <div>
              <span className="mb-2 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]">
                Inquiry Topic
              </span>
              <div className="flex flex-wrap gap-2">
                {INQUIRY_TOPICS.map((item) => {
                  const active = topic === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setTopic(item)}
                      aria-pressed={active}
                      className={`h-8 rounded-full border px-3.5 text-[10px] font-medium uppercase tracking-[0.16em] transition-colors ${
                        active
                          ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                          : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
                >
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Amani Ochieng"
                  className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
                >
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="amani@domain.com"
                  className="h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-order"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Order Number (Optional)
              </label>
              <input
                id="contact-order"
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="e.g. NY047-261220-A1B2"
                className="ny-tnum h-11 w-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs uppercase text-[var(--fg-strong)] placeholder:normal-case placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)]"
              >
                Message *
              </label>
              <textarea
                id="contact-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share sizing questions, delivery notes, or press requests..."
                className="w-full resize-y border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 p-3.5 text-xs leading-relaxed text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
            </div>

            <button type="submit" className="ny-pill h-12 w-full sm:w-auto sm:px-8">
              <Send className="h-3.5 w-3.5" />
              <span>Dispatch Inquiry</span>
            </button>
          </form>
        )}
      </section>

      {/* Right: Studio Coordinates, Live EAT Clock & Direct Channels */}
      <div className="space-y-5 lg:col-span-5">
        {/* Live Studio Status */}
        <section id="studio-hours" className="ny-doc-card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-strong)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  studioClock?.isOpen ? "bg-emerald-500" : "bg-[#c93b32]"
                }`}
              />
              <span>
                {studioClock
                  ? studioClock.isOpen
                    ? "Studio Dispatch Open"
                    : "After Hours · Next Wave 09:00 EAT"
                  : "Nairobi Studio Hours"}
              </span>
            </span>
            {studioClock && (
              <span className="ny-tnum text-[10px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
                {studioClock.timeLabel}
              </span>
            )}
          </div>

          <div className="mt-4 space-y-3 text-xs text-[var(--fg-soft)]">
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-strong)]" />
              <span>
                <strong className="block text-[var(--fg-strong)]">
                  {STUDIO_ORIGIN.name}
                </strong>
                {STUDIO_ORIGIN.address}
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-strong)]" />
              <span>
                <strong className="block text-[var(--fg-strong)]">
                  Operating Schedule
                </strong>
                {STUDIO_ORIGIN.hoursLabel} · Closed Sundays &amp; Kenya Public Holidays
              </span>
            </p>
          </div>
        </section>

        {/* Direct Lines with One-Tap Copy */}
        <section id="direct-channels" className="ny-doc-card divide-y divide-[var(--ny-line)]">
          <div className="flex items-center justify-between gap-3 p-5">
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-strong)]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  Dispatch &amp; Client Care Line
                </p>
                <a
                  href="tel:+254704372003"
                  className="ny-tnum ny-display mt-1 block text-sm font-medium text-[var(--fg-strong)] hover:underline"
                >
                  +254 704 372 003
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("phone", "+254704372003")}
              aria-label="Copy studio phone number"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3 text-[9px] font-medium uppercase tracking-[0.16em] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
            >
              {copiedKey === "phone" ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 p-5">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-strong)]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  Client Care &amp; Press Email
                </p>
                <a
                  href="mailto:care@nairobiyetu.com"
                  className="ny-display mt-1 block text-sm font-medium text-[var(--fg-strong)] hover:underline"
                >
                  care@nairobiyetu.com
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("email", "care@nairobiyetu.com")}
              aria-label="Copy client care email"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3 text-[9px] font-medium uppercase tracking-[0.16em] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
            >
              {copiedKey === "email" ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Self-Service Shortcuts */}
        <section id="self-service" className="ny-doc-card p-5 sm:p-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            Fast Answers
          </p>
          <ul className="mt-3.5 space-y-2.5 text-xs">
            <li>
              <Link
                href="/shipping"
                className="ny-ulink inline-flex items-center gap-1.5 text-[var(--fg)] hover:text-[var(--fg-strong)]"
              >
                <span>Worldwide Shipping Rates, Weight Tiers &amp; Cut-offs</span>
                <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
              </Link>
            </li>
            <li>
              <Link
                href="/returns"
                className="ny-ulink inline-flex items-center gap-1.5 text-[var(--fg)] hover:text-[var(--fg-strong)]"
              >
                <span>14-Day Size Exchanges &amp; M-Pesa / Card Refunds</span>
                <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
              </Link>
            </li>
            <li>
              <Link
                href="/shop"
                className="ny-ulink inline-flex items-center gap-1.5 text-[var(--fg)] hover:text-[var(--fg-strong)]"
              >
                <span>Browse Drop 01 Archive &amp; Live Stock</span>
                <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}