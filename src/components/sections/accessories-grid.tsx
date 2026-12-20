"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Check, Eye, Plus, X } from "lucide-react";
import { FadeIn } from "@/components/motion/fade-in";
import { StreetArrowUpRightIcon } from "@/components/icons/street-icons";
import {
  ACCESSORY_PRODUCTS,
  type AccessoryProduct,
} from "@/data/accessories";
import { resolveCanonicalProduct } from "@/lib/shop-engine";

export function AccessoriesGrid() {
  return (
    <section
      id="accessories"
      aria-labelledby="accessories-heading"
      className="ny-section ny-cv-auto relative w-full py-[var(--ny-section-y)]"
    >
      <div className="ny-wrap">
        {/* Minimalist Centered Editorial Header */}
        <FadeIn
          as="header"
          y={16}
          amount={0.4}
          className="mb-10 flex flex-col items-center text-center sm:mb-14 md:mb-20"
        >
          <span
            className="ny-section-rule mb-3 h-px w-10"
            aria-hidden="true"
          />
          <h2
            id="accessories-heading"
            className="ny-display text-lg font-medium uppercase tracking-[0.28em] text-[var(--fg-strong)] sm:text-2xl sm:tracking-[0.34em] md:text-[28px]"
          >
            ACCESSORIES
          </h2>
        </FadeIn>

        {/* Responsive Accessories Grid: 2 columns on mobile, 4 columns on desktop */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-4 lg:gap-x-6">
          {ACCESSORY_PRODUCTS.map((item, index) => (
            <AccessoryCard key={item.id} item={item} index={index} />
          ))}
        </div>

        <div className="mt-10 flex justify-center sm:mt-14">
          <Link
            href="/shop?cat=headwear,bags"
            className="ny-ulink inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
          >
            <span>Shop All Headwear &amp; Totes</span>
            <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

interface AccessoryCardProps {
  item: AccessoryProduct;
  index: number;
}

function AccessoryCard({ item, index }: AccessoryCardProps) {
  const prefersReduced = useReducedMotion();
  const [trayOpen, setTrayOpen] = useState(false);
  const [showAltMobile, setShowAltMobile] = useState(false);
  const [added, setAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  const canonical = resolveCanonicalProduct({
    id: item.id,
    slug: item.slug,
    name: item.name,
    colorway: item.colorway,
    imageSrc: item.imageSrc,
  });

  const targetId = canonical?.id ?? item.id;
  const targetSlug = canonical?.slug ?? item.slug;
  const productHref = `/shop/${targetSlug}`;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleQuickAdd = () => {
    setAdded(true);

    window.dispatchEvent(
      new CustomEvent("ny:cart-add", {
        detail: {
          id: targetId,
          slug: targetSlug,
          name: canonical?.name ?? item.name,
          colorway: canonical?.colorway ?? item.colorway,
          size: "OS",
          priceKes: canonical?.priceKes ?? item.priceKes,
          imageSrc: item.imageSrc,
        },
      })
    );

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setAdded(false);
      setTrayOpen(false);
      timerRef.current = null;
    }, 1250);
  };

  const swatchBackground = item.swatchSecondary
    ? `linear-gradient(135deg, ${item.swatchPrimary} 50%, ${item.swatchSecondary} 50%)`
    : item.swatchPrimary;

  return (
    <motion.article
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: prefersReduced ? 0.25 : 0.6,
        delay: prefersReduced ? 0 : (index % 4) * 0.06,
        ease: [0.16, 1, 0.3, 1],
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && trayOpen) setTrayOpen(false);
      }}
      className="group flex flex-col"
    >
      {/* Accessory Image Frame (3:4 portrait proportion) */}
      <div
        className={`ny-card-media has-alt aspect-[3/4] w-full ${
          showAltMobile ? "is-alt" : ""
        }`}
      >
        <Link
          href={productHref}
          aria-label={`View ${item.name} (${item.colorway})`}
          className="absolute inset-0 z-0 block h-full w-full"
        >
          {/* Default Product Image */}
          <Image
            src={item.imageSrc}
            alt={item.imageAlt}
            fill
            sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
            style={{ objectPosition: item.objectPosition }}
            className="ny-img-primary object-cover contrast-[1.03] saturate-[1.04]"
          />

          {/* Hover / Alternate View Image */}
          <Image
            src={item.hoverImageSrc}
            alt={item.hoverImageAlt}
            fill
            sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
            style={{ objectPosition: item.hoverObjectPosition }}
            className="ny-img-secondary object-cover brightness-[1.03] contrast-[1.03] saturate-[1.05]"
          />
        </Link>

        {/* Minimal Top-Left Badge */}
        {item.badge && (
          <span className="ny-badge pointer-events-none absolute left-2 top-2 z-10 px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.18em] sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[9px] sm:tracking-[0.22em]">
            {item.badge}
          </span>
        )}

        {/* Touch-Only Alternate View Toggle */}
        <button
          type="button"
          onClick={() => setShowAltMobile((v) => !v)}
          aria-pressed={showAltMobile}
          aria-label={
            showAltMobile
              ? `Show primary view of ${item.colorway} cap`
              : `Show ${item.touchAltLabel} view of ${item.colorway} cap`
          }
          className="ny-touch-trigger ny-touch-pill absolute right-2 top-2 z-20 items-center gap-1 rounded-full px-2.5 py-1 text-[8px] font-medium uppercase tracking-[0.16em] active:scale-95"
        >
          <Eye className="h-3 w-3" />
          <span>{showAltMobile ? "Cap" : item.touchAltLabel}</span>
        </button>

        {/* Touch-Only Quick Add Trigger */}
        <button
          type="button"
          onClick={() => setTrayOpen((v) => !v)}
          aria-expanded={trayOpen}
          aria-label={trayOpen ? "Close quick add" : `Quick add ${item.name}`}
          className="ny-touch-trigger ny-touch-fab absolute bottom-2.5 right-2.5 z-20 h-9 w-9 items-center justify-center rounded-full active:scale-95"
        >
          {trayOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </button>

        {/* Quick-Add Strip tailored for One Size headwear */}
        <div
          className={`ny-quick-tray ny-tray-surface absolute inset-x-0 bottom-0 z-20 px-2.5 py-2.5 sm:px-3 ${
            trayOpen ? "is-open pr-12" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              aria-live="polite"
              className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.16em] text-[var(--ny-tray-muted)]"
            >
              {added ? (
                <>
                  <Check className="h-3 w-3 text-[var(--ny-tray-fg)]" />
                  <span className="font-medium text-[var(--ny-tray-fg)]">Added</span>
                </>
              ) : (
                <span>{item.sizeLabel}</span>
              )}
            </span>

            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Add ${item.name} (${item.colorway}) to bag`}
              className={`ny-size-btn inline-flex h-7 items-center gap-1 bg-[var(--ny-tray-btn-bg)] px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] sm:h-6 ${
                added ? "is-selected" : ""
              }`}
            >
              {added ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>In Bag</span>
                </>
              ) : (
                <>
                  <Plus className="h-3 w-3" />
                  <span>Quick Add</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Product Details Below Card */}
      <div className="mt-2.5 flex flex-col gap-1 sm:mt-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h3 className="ny-display truncate text-xs font-medium tracking-[0.02em] text-[var(--fg-strong)] sm:text-sm">
            <Link href={productHref} className="hover:underline">
              {item.name}
            </Link>
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--fg-soft)] sm:mt-1 sm:gap-2 sm:text-[11px]">
            <span
              className="ny-swatch h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: swatchBackground }}
              aria-hidden="true"
            />
            <span className="truncate">{item.colorway}</span>
          </div>
          <p className="mt-0.5 hidden truncate text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)] sm:mt-1 sm:block">
            {item.fabricSpec}
          </p>
        </div>

        <span className="ny-tnum shrink-0 text-[11px] font-medium tracking-[0.05em] text-[var(--fg)] sm:text-xs">
          KES {item.priceKes.toLocaleString()}
        </span>
      </div>
    </motion.article>
  );
}