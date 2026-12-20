"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Check, Eye, Plus, X } from "lucide-react";
import { FadeIn } from "@/components/motion/fade-in";
import { StreetArrowUpRightIcon } from "@/components/icons/street-icons";
import {
  NAIROBI_EDITION_PRODUCTS,
  type EditionProduct,
} from "@/data/lookbook";
import { resolveCanonicalProduct } from "@/lib/shop-engine";

export function NairobiEditionGrid() {
  return (
    <section
      id="nairobi-edition"
      aria-labelledby="nairobi-edition-heading"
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
            id="nairobi-edition-heading"
            className="ny-display text-lg font-medium uppercase tracking-[0.28em] text-[var(--fg-strong)] sm:text-2xl sm:tracking-[0.34em] md:text-[28px]"
          >
            NAIROBI EDITION
          </h2>
        </FadeIn>

        {/* Responsive Streetwear Grid: 2 columns on mobile, 4 columns on desktop */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-4 lg:gap-x-6">
          {NAIROBI_EDITION_PRODUCTS.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </div>

        <div className="mt-10 flex justify-center sm:mt-14">
          <Link
            href="/shop?col=nairobi-edition"
            className="ny-ulink inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
          >
            <span>Shop Full Nairobi Edition</span>
            <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

interface ProductCardProps {
  product: EditionProduct;
  index: number;
}

function ProductCard({ product, index }: ProductCardProps) {
  const prefersReduced = useReducedMotion();
  const [selectedSize, setSelectedSize] = useState<string>("L");
  const [trayOpen, setTrayOpen] = useState(false);
  const [showAltMobile, setShowAltMobile] = useState(false);
  const [added, setAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  const canonical = resolveCanonicalProduct({
    id: product.id,
    slug: product.slug,
    name: product.name,
    colorway: product.colorway,
    imageSrc: product.imageSrc,
  });

  const targetId = canonical?.id ?? product.id;
  const targetSlug = canonical?.slug ?? product.slug;
  const productHref = `/shop/${targetSlug}`;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleQuickAdd = (size: string) => {
    setSelectedSize(size);
    setAdded(true);

    window.dispatchEvent(
      new CustomEvent("ny:cart-add", {
        detail: {
          id: targetId,
          slug: targetSlug,
          name: canonical?.name ?? product.name,
          colorway: canonical?.colorway ?? product.colorway,
          size,
          priceKes: canonical?.priceKes ?? product.priceKes,
          imageSrc: product.imageSrc ?? canonical?.imageSrc,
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

  const hasAlt = Boolean(product.imageSrc && product.hoverImageSrc);
  const toneClass = product.brighten
    ? "brightness-[1.09] contrast-[1.05] saturate-[1.06]"
    : "contrast-[1.03] saturate-[1.04]";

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
      {/* Product Image Frame (3:4 portrait proportion) */}
      <div
        className={`ny-card-media aspect-[3/4] w-full ${
          hasAlt ? "has-alt" : ""
        } ${showAltMobile ? "is-alt" : ""}`}
      >
        <Link
          href={productHref}
          aria-label={`View ${product.name} (${product.colorway})`}
          className="absolute inset-0 z-0 block h-full w-full"
        >
          {product.imageSrc ? (
            <>
              <Image
                src={product.imageSrc}
                alt={product.imageAlt}
                fill
                sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
                style={{ objectPosition: product.objectPosition ?? "50% 50%" }}
                className={`ny-img-primary object-cover ${toneClass}`}
              />

              {product.hoverImageSrc && (
                <Image
                  src={product.hoverImageSrc}
                  alt={`${product.name} alternate view`}
                  fill
                  sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
                  style={{ objectPosition: product.objectPosition ?? "50% 50%" }}
                  className={`ny-img-secondary object-cover ${toneClass}`}
                />
              )}
            </>
          ) : (
            <div className="ny-placeholder-frame flex h-full w-full flex-col items-center justify-center gap-4 p-5 text-center">
              <Image
                src="/logo.svg"
                alt=""
                width={96}
                height={70}
                unoptimized
                aria-hidden="true"
                className="ny-brand-mark h-9 w-auto opacity-20 transition-opacity duration-500 group-hover:opacity-35"
              />
              <span className="text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
                {product.colorway}
              </span>
            </div>
          )}
        </Link>

        {/* Minimal Top-Left Badge */}
        {product.badge && (
          <span className="ny-badge pointer-events-none absolute left-2 top-2 z-10 px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.18em] sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[9px] sm:tracking-[0.22em]">
            {product.badge}
          </span>
        )}

        {/* Touch-Only Alternate View Toggle */}
        {hasAlt && (
          <button
            type="button"
            onClick={() => setShowAltMobile((v) => !v)}
            aria-pressed={showAltMobile}
            aria-label={
              showAltMobile
                ? `Show primary view of ${product.name}`
                : `Show alternate view of ${product.name}`
            }
            className="ny-touch-trigger ny-touch-pill absolute right-2 top-2 z-20 items-center gap-1 rounded-full px-2.5 py-1 text-[8px] font-medium uppercase tracking-[0.16em] active:scale-95"
          >
            <Eye className="h-3 w-3" />
            <span>{showAltMobile ? "View 1" : "View 2"}</span>
          </button>
        )}

        {/* Touch-Only Quick Add Trigger */}
        <button
          type="button"
          onClick={() => setTrayOpen((v) => !v)}
          aria-expanded={trayOpen}
          aria-label={trayOpen ? "Close size selector" : `Quick add ${product.name}`}
          className="ny-touch-trigger ny-touch-fab absolute bottom-2.5 right-2.5 z-20 h-9 w-9 items-center justify-center rounded-full active:scale-95"
        >
          {trayOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </button>

        {/* Quick-Size Add Strip (z-20 sibling above the image link) */}
        <div
          className={`ny-quick-tray ny-tray-surface absolute inset-x-0 bottom-0 z-20 px-2.5 py-2.5 sm:px-3 ${
            trayOpen ? "is-open pr-12" : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span
              aria-live="polite"
              className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.16em] text-[var(--ny-tray-muted)]"
            >
              {added ? (
                <>
                  <Check className="h-3 w-3 text-[var(--ny-tray-fg)]" />
                  <span className="font-medium text-[var(--ny-tray-fg)]">
                    Added {selectedSize}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="hidden h-3 w-3 sm:inline" />
                  <span>Size</span>
                </>
              )}
            </span>

            <div className="flex items-center gap-0.5 sm:gap-1">
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleQuickAdd(size)}
                  aria-label={`Add size ${size} ${product.name} (${product.colorway})`}
                  className={`ny-size-btn h-7 min-w-7 px-1.5 text-[10px] font-medium uppercase tracking-[0.1em] sm:h-6 sm:min-w-6 ${
                    selectedSize === size && added ? "is-selected" : ""
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Product Details Below Card */}
      <div className="mt-2.5 flex flex-col gap-1 sm:mt-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h3 className="ny-display truncate text-xs font-medium tracking-[0.02em] text-[var(--fg-strong)] sm:text-sm">
            <Link href={productHref} className="hover:underline">
              {product.name}
            </Link>
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--fg-soft)] sm:mt-1 sm:gap-2 sm:text-[11px]">
            <span
              className="ny-swatch h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5"
              style={{ backgroundColor: product.swatchHex }}
              aria-hidden="true"
            />
            <span className="truncate">{product.colorway}</span>
          </div>
          <p className="mt-0.5 hidden truncate text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)] sm:mt-1 sm:block">
            {product.fabricSpec}
          </p>
        </div>

        <span className="ny-tnum shrink-0 text-[11px] font-medium tracking-[0.05em] text-[var(--fg)] sm:text-xs">
          KES {product.priceKes.toLocaleString()}
        </span>
      </div>
    </motion.article>
  );
}