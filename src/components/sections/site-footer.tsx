"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { FadeIn } from "@/components/motion/fade-in";
import {
  StreetArrowUpIcon,
  StreetArrowUpRightIcon,
} from "@/components/icons/street-icons";

const SHOP_LINKS = [
  { label: "Shop All Archive", href: "/shop" },
  { label: "3D Rack Showroom", href: "/#showroom" },
  { label: "Nairobi Edition", href: "/#nairobi-edition" },
  { label: "047 Jerseys", href: "/#jersey" },
  { label: "Trucker Caps & Accessories", href: "/#accessories" },
];

const EDITORIAL_LINKS = [
  { label: "Street Lookbook", href: "/#lookbook" },
  { label: "Campaign Film", href: "/#campaign" },
  { label: "047 Essentials", href: "/#essentials" },
  {
    label: "Instagram Archive",
    href: "https://instagram.com/nairobiyetu_brand",
    external: true,
  },
];

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);

  const handleSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setJoined(true);
    setEmail("");
  };

  const scrollToTop = () => {
    if (document.getElementById("showroom")) {
      window.dispatchEvent(new CustomEvent("ny:scroll-to", { detail: "#showroom" }));
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="ny-footer relative w-full overflow-hidden border-t border-[var(--ny-line)] pt-[clamp(56px,7vw,112px)]">
      <div className="ny-wrap">
        {/* Top 4-Column Architectural Grid */}
        <div className="grid grid-cols-1 gap-10 pb-14 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:pb-20">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <Image
              src="/logo.svg"
              alt="Nairobi Yetu"
              width={120}
              height={46}
              unoptimized
              className="ny-brand-mark h-9 w-auto object-contain"
            />
            <p className="mt-5 max-w-[34ch] text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
              Heavyweight boxy streetwear rooted in 047 culture. Cut, printed,
              and dispatched from Nairobi across Kenya &amp; East Africa.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-[9px] uppercase tracking-[0.22em] text-[var(--fg-soft)]">
              <span className="border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/50 px-2.5 py-1">
                M-Pesa
              </span>
              <span className="border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/50 px-2.5 py-1">
                Same-Day NBO
              </span>
              <span className="border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/50 px-2.5 py-1">
                300 GSM Cotton
              </span>
            </div>
          </div>

          {/* Shop Column */}
          <div className="lg:col-span-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
              Collections
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-[0.06em] text-[var(--fg-soft)] sm:text-[13px]">
              {SHOP_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="ny-ulink transition-colors hover:text-[var(--fg-strong)]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Archive & Lookbook Column */}
          <div className="lg:col-span-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
              Archive
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-[0.06em] text-[var(--fg-soft)] sm:text-[13px]">
              {EDITORIAL_LINKS.map((link) => (
                <li key={link.label}>
                  {link.external ? (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="ny-ulink inline-flex items-center gap-1 transition-colors hover:text-[var(--fg-strong)]"
                    >
                      <span>{link.label}</span>
                      <StreetArrowUpRightIcon className="h-3 w-3 opacity-65" />
                    </a>
                  ) : (
                    <Link
                      href={link.href}
                      className="ny-ulink transition-colors hover:text-[var(--fg-strong)]"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Drop Alert Column */}
          <div className="lg:col-span-4">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
              Drop Dispatch · 047
            </h3>
            <p className="mt-4 text-xs leading-relaxed text-[var(--fg-soft)]">
              First access to numbered capsules, Nairobi Edition restocks, and
              pop-up coordinates.
            </p>

            <form
              onSubmit={handleSubscribe}
              className="mt-4 flex items-center gap-2"
            >
              <label htmlFor="ny-drop-email" className="sr-only">
                Email address for drop alerts
              </label>
              <input
                id="ny-drop-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  joined ? "You're on the 047 list" : "Enter your email"
                }
                className="h-10 min-w-0 flex-1 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3.5 text-xs tracking-[0.04em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
              <button type="submit" className="ny-pill h-10 shrink-0 px-4">
                <span>{joined ? "Joined" : "Join"}</span>
                <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
              </button>
            </form>

            <p
              aria-live="polite"
              className="mt-2 min-h-[1rem] text-[10px] uppercase tracking-[0.18em] text-[var(--fg-soft)]"
            >
              {joined ? "Confirmed — drop alerts armed for 047." : ""}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.18em] text-[var(--fg)]">
              <a
                href="https://instagram.com/nairobiyetu_brand"
                target="_blank"
                rel="noreferrer"
                className="ny-ulink hover:text-[var(--fg-strong)]"
              >
                @nairobiyetu_brand
              </a>
              <a
                href="tel:+254704372003"
                className="ny-tnum ny-ulink hover:text-[var(--fg-strong)]"
              >
                +254 704 372 003
              </a>
            </div>
          </div>
        </div>

        {/* Monumental Architectural Wordmark */}
        <FadeIn
          y={24}
          duration={0.75}
          amount={0.25}
          className="border-t border-[var(--ny-line)] py-6 sm:py-8 md:py-10"
        >
          <p
            aria-hidden="true"
            className="ny-display ny-footer__wordmark select-none text-center text-[clamp(2.5rem,11.8vw,10.5rem)] font-bold uppercase leading-[0.86] tracking-[-0.03em]"
          >
            NAIROBI YETU
          </p>
        </FadeIn>

        {/* Bottom Legal & Back-to-Top Row */}
        <div className="ny-footer__legal flex flex-col items-start justify-between gap-4 border-t border-[var(--ny-line)] pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
            <span className="ny-tnum">© 2026 NAIROBI YETU</span>
            <span aria-hidden="true">·</span>
            <span>Nairobi, Kenya (047)</span>
            <span aria-hidden="true">·</span>
            <span>All Rights Reserved</span>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="ny-ulink inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--fg-soft)] transition-colors hover:text-[var(--fg-strong)]"
          >
            <span>Back to Top</span>
            <StreetArrowUpIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}