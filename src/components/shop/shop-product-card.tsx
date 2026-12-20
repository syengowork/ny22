"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Check, Eye, Heart, Plus, X } from "lucide-react";
import { StreetArrowUpRightIcon } from "@/components/icons/street-icons";
import type { ShopProduct } from "@/data/catalog";
import type { ShopLayoutMode } from "@/lib/shop-engine";

interface ShopProductCardProps {
  product: ShopProduct;
  index: number;
  layout: ShopLayoutMode;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onQuickView?: (product: ShopProduct) => void;
}

export function ShopProductCard({
  product,
  index,
  layout,
  isSaved,
  onToggleSave,
  onQuickView,
}: ShopProductCardProps) {
  const prefersReduced = useReducedMotion();
  const [selectedSize, setSelectedSize] = useState<string>(
    product.inStockSizes[0] ?? product.sizes[0] ?? "OS"
  );
  const [trayOpen, setTrayOpen] = useState(false);
  const [showAltMobile, setShowAltMobile] = useState(false);
  const [added, setAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const productHref = `/shop/${product.slug}`;

  const handleQuickAdd = (size: string) => {
    setSelectedSize(size);
    setAdded(true);

    window.dispatchEvent(
      new CustomEvent("ny:cart-add", {
        detail: {
          id: product.id,
          slug: product.slug,
          name: product.name,
          colorway: product.colorway,
          size,
          priceKes: product.priceKes,
          imageSrc: product.imageSrc,
        },
      })
    );

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAdded(false);
      setTrayOpen(false);
      timerRef.current = null;
    }, 1200);
  };

  const hasAlt = Boolean(product.hoverImageSrc);
  const toneClass = product.brighten
    ? "brightness-[1.09] contrast-[1.05] saturate-[1.06]"
    : "contrast-[1.03] saturate-[1.04]";
  const swatchBg = product.swatchSecondary
    ? `linear-gradient(135deg, ${product.swatchPrimary} 50%, ${product.swatchSecondary} 50%)`
    : product.swatchPrimary;

  // =========================================================================
  // EDITORIAL LIST VIEW MODE
  // =========================================================================
  if (layout === "list") {
    return (
      <motion.article
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{
          duration: prefersReduced ? 0.2 : 0.45,
          delay: prefersReduced ? 0 : Math.min(index * 0.04, 0.24),
          ease: [0.16, 1, 0.3, 1],
        }}
        className="group grid grid-cols-1 gap-4 border-b border-[var(--ny-line)] pb-6 sm:grid-cols-[200px_1fr] sm:gap-7"
      >
        <Link
          href={productHref}
          aria-label={`View ${product.name} (${product.colorway})`}
          className={`ny-card-media block aspect-[3/4] w-full ${hasAlt ? "has-alt" : ""}`}
        >
          <Image
            src={product.imageSrc}
            alt={product.imageAlt}
            fill
            sizes="(min-width: 640px) 200px, 100vw"
            style={{ objectPosition: product.objectPosition }}
            className={`ny-img-primary object-cover ${toneClass}`}
          />
          {product.hoverImageSrc && (
            <Image
              src={product.hoverImageSrc}
              alt={`${product.name} alternate view`}
              fill
              sizes="(min-width: 640px) 200px, 100vw"
              style={{ objectPosition: product.hoverObjectPosition ?? product.objectPosition }}
              className={`ny-img-secondary object-cover ${toneClass}`}
            />
          )}
          {product.badge && (
            <span className="ny-badge pointer-events-none absolute left-2.5 top-2.5 z-10 px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.2em]">
              {product.badge}
            </span>
          )}
        </Link>

        <div className="flex flex-col justify-between gap-4 py-1">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  {product.collectionLabel} · {product.sku}
                </p>
                <Link
                  href={productHref}
                  className="ny-display mt-1 inline-block text-lg font-medium tracking-[0.03em] text-[var(--fg-strong)] hover:underline"
                >
                  {product.name}
                </Link>
              </div>
              <div className="flex items-center gap-3">
                <span className="ny-tnum text-sm font-semibold text-[var(--fg-strong)]">
                  KES {product.priceKes.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleSave(product.id)}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? "Remove from saved" : "Save piece"}
                  className="ny-icon-btn h-8 w-8 border border-[var(--ny-line)]"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      isSaved ? "fill-[#c93b32] text-[#c93b32]" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--fg-soft)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="ny-swatch h-2.5 w-2.5 rounded-full"
                  style={{ background: swatchBg }}
                />
                {product.colorway}
              </span>
              <span aria-hidden="true">·</span>
              <span>{product.fabricSpec}</span>
              <span aria-hidden="true">·</span>
              <span>{product.fit}</span>
            </div>

            <p className="mt-3 max-w-[60ch] text-xs leading-relaxed text-[var(--fg-soft)]">
              {product.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
                Quick Add
              </span>
              {product.sizes.map((size) => {
                const available = product.inStockSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!available}
                    onClick={() => handleQuickAdd(size)}
                    className={`h-8 min-w-9 border px-2 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors disabled:opacity-30 ${
                      added && selectedSize === size
                        ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                        : "border-[var(--ny-line-strong)] text-[var(--fg)] hover:border-[var(--fg-strong)] hover:bg-[var(--fg-strong)] hover:text-[var(--bg)]"
                    }`}
                  >
                    {added && selectedSize === size ? "✓" : size}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {onQuickView && (
                <button
                  type="button"
                  onClick={() => onQuickView(product)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-soft)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
              )}

              <Link href={productHref} className="ny-pill min-h-[34px] px-4">
                <span>View Piece</span>
                <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </motion.article>
    );
  }

  // =========================================================================
  // GALLERY GRID VIEW MODE (3-Col or 4-Col)
  // =========================================================================
  const sizesAttr =
    layout === "grid-3"
      ? "(min-width: 1280px) 30vw, (min-width: 640px) 48vw, 50vw"
      : "(min-width: 1536px) 320px, (min-width: 1024px) 24vw, 50vw";

  return (
    <motion.article
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
      whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{
        duration: prefersReduced ? 0.2 : 0.5,
        delay: prefersReduced ? 0 : (index % 4) * 0.05,
        ease: [0.16, 1, 0.3, 1],
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && trayOpen) setTrayOpen(false);
      }}
      className="group flex flex-col"
    >
      <div
        className={`ny-card-media aspect-[3/4] w-full ${
          hasAlt ? "has-alt" : ""
        } ${showAltMobile ? "is-alt" : ""}`}
      >
        {/* Primary Card Link → Product Slug Page */}
        <Link
          href={productHref}
          aria-label={`View ${product.name} (${product.colorway})`}
          className="absolute inset-0 z-0 block h-full w-full"
        >
          <Image
            src={product.imageSrc}
            alt={product.imageAlt}
            fill
            sizes={sizesAttr}
            style={{ objectPosition: product.objectPosition }}
            className={`ny-img-primary object-cover ${toneClass}`}
          />

          {product.hoverImageSrc && (
            <Image
              src={product.hoverImageSrc}
              alt={`${product.name} alternate view`}
              fill
              sizes={sizesAttr}
              style={{
                objectPosition: product.hoverObjectPosition ?? product.objectPosition,
              }}
              className={`ny-img-secondary object-cover ${toneClass}`}
            />
          )}
        </Link>

        {/* Top-Left Badge */}
        {product.badge && (
          <span className="ny-badge pointer-events-none absolute left-2 top-2 z-10 px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.18em] sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[9px] sm:tracking-[0.22em]">
            {product.badge}
          </span>
        )}

        {/* Top-Right Controls: Wishlist + Optional Desktop Hover Quick Preview */}
        <div className="absolute right-2 top-2 z-20 flex flex-col gap-1.5 sm:right-2.5 sm:top-2.5">
          <button
            type="button"
            onClick={() => onToggleSave(product.id)}
            aria-pressed={isSaved}
            aria-label={isSaved ? `Unsave ${product.name}` : `Save ${product.name}`}
            className="ny-touch-pill flex h-8 w-8 items-center justify-center rounded-full transition-transform active:scale-95"
          >
            <Heart
              className={`h-3.5 w-3.5 transition-colors ${
                isSaved ? "fill-[#c93b32] text-[#c93b32]" : ""
              }`}
            />
          </button>

          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              aria-label={`Quick preview ${product.name}`}
              title="Quick preview"
              className="ny-touch-pill hidden h-8 w-8 items-center justify-center rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100 focus-visible:opacity-100 lg:flex"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Touch-Only Alternate View Flip Button */}
        {hasAlt && (
          <button
            type="button"
            onClick={() => setShowAltMobile((v) => !v)}
            aria-pressed={showAltMobile}
            aria-label="Toggle alternate product view"
            className="ny-touch-trigger ny-touch-pill absolute bottom-2.5 left-2.5 z-20 h-8 items-center gap-1 rounded-full px-2.5 text-[8px] font-medium uppercase tracking-[0.16em] active:scale-95"
          >
            <Eye className="h-3 w-3" />
            <span>{showAltMobile ? "1/2" : "2/2"}</span>
          </button>
        )}

        {/* Touch-Only Quick Add FAB */}
        <button
          type="button"
          onClick={() => setTrayOpen((v) => !v)}
          aria-expanded={trayOpen}
          aria-label={trayOpen ? "Close size selector" : `Quick add ${product.name}`}
          className="ny-touch-trigger ny-touch-fab absolute bottom-2.5 right-2.5 z-20 h-9 w-9 items-center justify-center rounded-full active:scale-95"
        >
          {trayOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </button>

        {/* Quick-Add Size Strip (z-20 sibling above the card link) */}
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
                <span>{product.sizes.length === 1 ? "One Size" : "Size"}</span>
              )}
            </span>

            <div className="flex items-center gap-0.5 sm:gap-1">
              {product.sizes.map((size) => {
                const available = product.inStockSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!available}
                    onClick={() => handleQuickAdd(size)}
                    className={`ny-size-btn h-7 min-w-7 px-1.5 text-[10px] font-medium uppercase tracking-[0.1em] disabled:line-through disabled:opacity-30 sm:h-6 sm:min-w-6 ${
                      selectedSize === size && added ? "is-selected" : ""
                    }`}
                  >
                    {product.sizes.length === 1 ? "Add +" : size}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Product Metadata Row */}
      <div className="mt-2.5 flex flex-col gap-1 sm:mt-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <Link
            href={productHref}
            className="ny-display block max-w-full truncate text-xs font-medium tracking-[0.02em] text-[var(--fg-strong)] hover:underline sm:text-sm"
          >
            {product.name}
          </Link>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--fg-soft)] sm:mt-1 sm:gap-2 sm:text-[11px]">
            <span
              className="ny-swatch h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: swatchBg }}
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