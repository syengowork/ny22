"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FadeIn } from "@/components/motion/fade-in";
import {
  StreetArrowUpIcon,
  StreetArrowUpRightIcon,
} from "@/components/icons/street-icons";
import {
  PaymentMethodBadges,
  SocialInstagramIcon,
  SocialPhoneIcon,
  SocialTikTokIcon,
  SocialXIcon,
  SocialYouTubeIcon,
} from "@/components/icons/footer-icons";

const SHOP_LINKS = [
  { label: "Shop All Archive", href: "/shop" },
  { label: "Runway / Studio", href: "/explore" },
  { label: "Nairobi Edition", href: "/shop?col=nairobi-edition" },
  { label: "047 Jerseys", href: "/shop?cat=jerseys" },
  { label: "Headwear & Totes", href: "/shop?cat=headwear,bags" },
];

const CLIENT_CARE_LINKS = [
  { label: "Contact Us", href: "/contact" },
  { label: "Shipping & Customs", href: "/shipping" },
  { label: "Returns & Exchanges", href: "/returns" },
  { label: "Checkout", href: "/checkout" },
];

const LEGAL_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Cookie Policy", href: "/cookies" },
  { label: "Terms & Conditions", href: "/terms" },
];

const SOCIAL_LINKS = [
  {
    label: "Instagram",
    href: "https://instagram.com/nairobiyetu_brand",
    icon: SocialInstagramIcon,
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@nairobiyetu_brand",
    icon: SocialTikTokIcon,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@nairobiyetu_brand",
    icon: SocialYouTubeIcon,
  },
  {
    label: "X",
    href: "https://x.com/nairobiyetu",
    icon: SocialXIcon,
  },
  {
    label: "Call Nairobi Studio",
    href: "tel:+254704372003",
    icon: SocialPhoneIcon,
    isTel: true,
  },
];

/**
 * Self-contained Suspense wrapper
 */
export function SiteFooter() {
  return (
    <Suspense fallback={null}>
      <SiteFooterInner />
    </Suspense>
  );
}

function SiteFooterInner() {
  const pathname = usePathname() ?? "/";
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);
  const scrollFallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollFallbackTimerRef.current !== null) {
        window.clearTimeout(scrollFallbackTimerRef.current);
      }
    };
  }, []);

  if (pathname.startsWith("/admin")) return null;

  const handleSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleaned)) return;
    setJoined(true);
    setEmail("");
  };

  /** Works reliably on every storefront route — Home, Shop, Explore, Checkout & Legal */
  const scrollToTop = () => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (document.documentElement.classList.contains("lenis")) {
      const target = document.getElementById("showroom")
        ? "#showroom"
        : document.getElementById("main-content")
          ? "#main-content"
          : "body";

      window.dispatchEvent(new CustomEvent("ny:scroll-to", { detail: target }));

      const startY = window.scrollY;
      if (scrollFallbackTimerRef.current !== null) {
        window.clearTimeout(scrollFallbackTimerRef.current);
      }
      scrollFallbackTimerRef.current = window.setTimeout(() => {
        if (window.scrollY >= startY - 4 && window.scrollY > 0) {
          window.scrollTo({
            top: 0,
            behavior: prefersReduced ? "auto" : "smooth",
          });
        }
        scrollFallbackTimerRef.current = null;
      }, 140);
      return;
    }

    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  };

  return (
    <footer className="ny-footer relative w-full overflow-hidden border-t border-[var(--ny-line)] pt-[clamp(56px,7vw,108px)]">
      <div className="ny-wrap">
        {/* Top 5-Column Architectural Grid */}
        <div className="grid grid-cols-1 gap-10 pb-14 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:pb-16">
          {/* Brand & Socials Column */}
          <div className="sm:col-span-2 lg:col-span-3">
            <Link
              href="/"
              aria-label="Nairobi Yetu — Home"
              className="inline-block"
            >
              <Image
                src="/logo.svg"
                alt="Nairobi Yetu"
                width={120}
                height={46}
                unoptimized
                className="ny-brand-mark h-9 w-auto object-contain"
              />
            </Link>

            <p className="mt-4 max-w-[32ch] text-xs leading-relaxed text-[var(--fg-soft)]">
              Heavyweight boxy streetwear rooted in 047 culture. Cut, printed,
              and dispatched from Nairobi across Kenya &amp; worldwide.
            </p>

            {/* Custom Minimalist Social Media Icons */}
            <ul
              aria-label="Nairobi Yetu social channels"
              className="mt-5 flex flex-wrap items-center gap-2"
            >
              {SOCIAL_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      target={item.isTel ? undefined : "_blank"}
                      rel={item.isTel ? undefined : "noopener noreferrer"}
                      aria-label={item.label}
                      title={item.label}
                      className="ny-social-btn"
                    >
                      <Icon className="h-[16px] w-[16px]" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Collections Column */}
          <div className="lg:col-span-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
              Collections
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-[0.05em] text-[var(--fg-soft)]">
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

          {/* Client Care Column */}
          <div className="lg:col-span-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
              Client Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-[0.05em] text-[var(--fg-soft)]">
              {CLIENT_CARE_LINKS.map((link) => (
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

          {/* Legal Column */}
          <div className="lg:col-span-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
              Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-[0.05em] text-[var(--fg-soft)]">
              {LEGAL_LINKS.map((link) => (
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

          {/* Drop Dispatch Newsletter Column */}
          <div className="sm:col-span-2 lg:col-span-3">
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
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  joined ? "You're on the 047 list" : "Enter your email"
                }
                className="h-10 min-w-0 flex-1 border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/45 px-3 text-xs tracking-[0.04em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:border-[var(--fg-strong)] focus:outline-none"
              />
              <button type="submit" className="ny-pill h-10 shrink-0 px-3.5">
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

            <p className="ny-tnum mt-2 text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
              Mon–Sat · 09:00–19:00 EAT ·{" "}
              <a
                href="tel:+254704372003"
                className="text-[var(--fg)] hover:text-[var(--fg-strong)]"
              >
                +254 704 372 003
              </a>
            </p>
          </div>
        </div>

        {/* ====================================================================
            MONUMENTAL WATERMARK + ACCEPTED PAYMENT TILES LYING ON THE DIVIDER
           ==================================================================== */}
        <div className="border-y border-[var(--ny-line)] pt-6 sm:pt-8 md:pt-10">
          <FadeIn y={24} duration={0.75} amount={0.25}>
            <p
              aria-hidden="true"
              className="ny-display ny-footer__wordmark select-none text-center text-[clamp(2.5rem,11.8vw,10.5rem)] font-bold uppercase leading-[0.86] tracking-[-0.03em]"
            >
              NAIROBI YETU
            </p>
          </FadeIn>

          {/* Payment card icons positioned flush on the bottom horizontal rule */}
          <div className="mt-5 sm:mt-7">
            <PaymentMethodBadges />
          </div>
        </div>

        {/* Bottom Copyright, Quick Legal & Universal Back-to-Top Row */}
        <div className="ny-footer__legal flex flex-col items-start justify-between gap-4 pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)]">
            <span className="ny-tnum text-[var(--fg-soft)]">© 2026 NAIROBI YETU</span>
            <span aria-hidden="true">·</span>
            <span>Nairobi, Kenya (047)</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <Link href="/privacy" className="hidden transition-colors hover:text-[var(--fg-strong)] sm:inline">
              Privacy
            </Link>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <Link href="/cookies" className="hidden transition-colors hover:text-[var(--fg-strong)] sm:inline">
              Cookies
            </Link>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <Link href="/terms" className="hidden transition-colors hover:text-[var(--fg-strong)] sm:inline">
              Terms
            </Link>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top of page"
            className="ny-top-btn group inline-flex items-center gap-2 rounded-full border border-[var(--ny-line-strong)] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--fg-soft)]"
          >
            <span>Back to Top</span>
            <StreetArrowUpIcon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}