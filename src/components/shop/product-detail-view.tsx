"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Globe, Heart, Plus, Ruler, Share2 } from "lucide-react";
import {
  StreetArrowUpRightIcon,
  StreetBagIcon,
} from "@/components/icons/street-icons";
import { SHOP_CATALOG, type ShopProduct } from "@/data/catalog";
import {
  getCartServerSnapshot,
  getCartSnapshot,
  subscribeCart,
} from "@/lib/cart-store";
import {
  getColorwaySiblings,
  getCompleteTheFit,
  getSavedServerSnapshot,
  getSavedSnapshot,
  getSimilarPieces,
  subscribeSaved,
  toggleSavedId,
} from "@/lib/shop-engine";
import type { LiveProductRecord } from "@/lib/store-catalog";

const SIZE_GUIDE_ROWS = [
  { size: "S", chest: "51 cm", length: "69 cm", fit: "165–173 cm" },
  { size: "M", chest: "53 cm", length: "71 cm", fit: "172–179 cm" },
  { size: "L", chest: "55 cm", length: "73 cm", fit: "178–185 cm" },
  { size: "XL", chest: "58 cm", length: "75 cm", fit: "184+ cm" },
];

export function ProductDetailView({ product }: { product: LiveProductRecord }) {
  const [imgIdx, setImgIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    product.inStockSizes[0] ?? product.sizes[0] ?? "OS"
  );
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [added, setAdded] = useState(false);
  const [shared, setShared] = useState(false);

  const timerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const cartItems = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getCartServerSnapshot
  );
  const savedIds = useSyncExternalStore(
    subscribeSaved,
    getSavedSnapshot,
    getSavedServerSnapshot
  );

  const cartCount = cartItems.reduce((sum, i) => sum + i.qty, 0);
  const isSaved = savedIds.includes(product.id);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const colorwaySiblings = useMemo(
    () => getColorwaySiblings(product, SHOP_CATALOG),
    [product]
  );

  const completeTheFit = useMemo(
    () => getCompleteTheFit(product, SHOP_CATALOG, 4),
    [product]
  );

  const youMightAlsoLike = useMemo(
    () =>
      getSimilarPieces(
        product,
        SHOP_CATALOG,
        4,
        completeTheFit.map((item) => item.id)
      ),
    [product, completeTheFit]
  );

  const selectedVariant = product.variants.find((v) => v.size === selectedSize);
  const stockCount = selectedVariant?.stockQuantity ?? 0;
  const unitPriceKes = Math.round(
    ((product.salePriceCents ?? product.basePriceCents) +
      (selectedVariant?.priceAdjustmentCents ?? 0)) /
      100
  );
  const activeImg = product.gallery[imgIdx] ?? product.gallery[0];

  const handleAdd = () => {
    if (stockCount <= 0) return;

    window.dispatchEvent(
      new CustomEvent("ny:cart-add", {
        detail: {
          id: product.id,
          variantId: selectedVariant?.id,
          slug: product.slug,
          name: product.name,
          colorway: product.colorway,
          size: selectedSize,
          priceKes: unitPriceKes,
          weightGrams: product.weightGrams,
          imageSrc: product.imageSrc,
          maxStock: stockCount,
        },
      })
    );

    setAdded(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAdded(false);
      timerRef.current = null;
    }, 1800);
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${product.name} — NAIROBI YETU`,
          text: `${product.colorway} · KES ${unitPriceKes.toLocaleString("en-KE")}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
      }
      setShared(true);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = window.setTimeout(() => setShared(false), 1800);
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div className="ny-wrap">
      {/* Top Breadcrumb + Utility Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2">
          <Link
            href="/shop"
            className="ny-ulink inline-flex items-center gap-1.5 hover:text-[var(--fg-strong)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Shop</span>
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/shop?cat=${product.category}`}
            className="ny-ulink hover:text-[var(--fg-strong)]"
          >
            {product.categoryLabel}
          </Link>
          <span aria-hidden="true" className="hidden sm:inline">/</span>
          <span className="hidden truncate text-[var(--fg-strong)] sm:inline">
            {product.colorway}
          </span>
        </nav>

        <div className="flex items-center gap-2">
          <span className="ny-tnum hidden sm:inline">{product.sku}</span>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share product link"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3 text-[9px] font-medium uppercase tracking-[0.18em] text-[var(--fg-soft)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
          >
            {shared ? <Check className="h-3 w-3" /> : <Share2 className="h-3 w-3" />}
            <span>{shared ? "Copied" : "Share"}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleSavedId(product.id)}
            aria-pressed={isSaved}
            aria-label={isSaved ? "Remove from saved" : "Save piece"}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--ny-line-strong)] text-[var(--fg-soft)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                isSaved ? "fill-[#c93b32] text-[#c93b32]" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Main Split Showcase */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Gallery Column */}
        <div className="lg:col-span-7">
          <div className="relative aspect-[3/4] w-full overflow-hidden bg-[var(--ny-surface)]">
            <Image
              src={activeImg.src}
              alt={activeImg.alt}
              fill
              priority
              sizes="(min-width: 1024px) 58vw, 100vw"
              style={{ objectPosition: activeImg.position ?? product.objectPosition }}
              className={`object-cover ${
                product.brighten
                  ? "brightness-[1.09] contrast-[1.05] saturate-[1.06]"
                  : "contrast-[1.03] saturate-[1.04]"
              }`}
            />
            {product.badge && (
              <span className="ny-badge absolute left-3 top-3 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.22em]">
                {product.badge}
              </span>
            )}
          </div>

          {product.gallery.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2.5">
              {product.gallery.map((g, i) => (
                <button
                  key={g.src}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  aria-label={`View angle ${i + 1}`}
                  className={`relative aspect-[3/4] overflow-hidden border transition-opacity ${
                    i === imgIdx
                      ? "border-[var(--fg-strong)] opacity-100"
                      : "border-[var(--ny-line)] opacity-55 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={g.src}
                    alt={g.alt}
                    fill
                    sizes="140px"
                    style={{ objectPosition: g.position ?? "50% 50%" }}
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Purchase & Specs Column */}
        <div className="lg:sticky lg:top-[calc(var(--ny-topbar-h)+28px)] lg:col-span-5 lg:self-start">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
            {product.collectionLabel} · {product.categoryLabel}
          </p>
          <h1 className="ny-display mt-2 text-2xl font-medium uppercase tracking-[0.1em] text-[var(--fg-strong)] sm:text-3xl">
            {product.name}
          </h1>
          <p className="mt-1 text-xs text-[var(--fg-soft)]">
            {product.colorway} · {product.fabricSpec}
          </p>

          <div className="mt-4 flex items-baseline gap-3">
            <p className="ny-tnum ny-display text-xl font-semibold text-[var(--fg-strong)]">
              KES {unitPriceKes.toLocaleString("en-KE")}
            </p>
            {product.compareAtPriceKes && (
              <span className="ny-tnum text-xs text-[var(--fg-subtle)] line-through">
                KES {product.compareAtPriceKes.toLocaleString("en-KE")}
              </span>
            )}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
            {product.description}
          </p>

          {/* Sibling Colorway Switcher */}
          {colorwaySiblings.length > 1 && (
            <div className="mt-6 border-t border-[var(--ny-line)] pt-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--fg-soft)]">
                Colorway —{" "}
                <span className="font-normal text-[var(--fg-strong)]">
                  {product.colorway}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {colorwaySiblings.map((sib) => {
                  const isCurrent = sib.id === product.id;
                  const swatch = sib.swatchSecondary
                    ? `linear-gradient(135deg, ${sib.swatchPrimary} 50%, ${sib.swatchSecondary} 50%)`
                    : sib.swatchPrimary;
                  return (
                    <Link
                      key={sib.id}
                      href={`/shop/${sib.slug}`}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors ${
                        isCurrent
                          ? "border-[var(--fg-strong)] bg-[var(--ny-surface)] text-[var(--fg-strong)]"
                          : "border-[var(--ny-line)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                      }`}
                    >
                      <span
                        className="ny-swatch h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: swatch }}
                        aria-hidden="true"
                      />
                      <span>{sib.colorFamily}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Stock Size Matrix + Interactive Size Guide */}
          <div className="mt-6 border-t border-[var(--ny-line)] pt-5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em]">
              <span className="font-semibold text-[var(--fg-soft)]">Select Size</span>
              <div className="flex items-center gap-3">
                <span className="ny-tnum text-[var(--fg-subtle)]">
                  {stockCount > 0 ? `${stockCount} in stock` : "Sold Out"}
                </span>
                {product.sizes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide((v) => !v)}
                    className="inline-flex items-center gap-1 text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
                  >
                    <Ruler className="h-3 w-3" />
                    <span>{showSizeGuide ? "Hide Guide" : "Size Guide"}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const active = v.size === selectedSize;
                const soldOut = v.stockQuantity <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => setSelectedSize(v.size)}
                    className={`h-11 min-w-12 border px-3.5 text-xs font-medium uppercase tracking-[0.12em] transition-colors disabled:line-through disabled:opacity-30 ${
                      active
                        ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                        : "border-[var(--ny-line-strong)] text-[var(--fg)] hover:border-[var(--fg-strong)]"
                    }`}
                  >
                    {v.size === "OS" ? "One Size" : v.size}
                  </button>
                );
              })}
            </div>

            {showSizeGuide && product.sizes.length > 1 && (
              <div className="mt-4 border border-[var(--ny-line)] bg-[var(--ny-surface)]/45 p-3.5">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-[var(--ny-line)] text-[9px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
                      <th className="pb-1.5">Size</th>
                      <th className="pb-1.5">Chest</th>
                      <th className="pb-1.5">Length</th>
                      <th className="pb-1.5">Height</th>
                    </tr>
                  </thead>
                  <tbody className="ny-tnum divide-y divide-[var(--ny-line)] text-[var(--fg-soft)]">
                    {SIZE_GUIDE_ROWS.map((row) => (
                      <tr key={row.size}>
                        <td className="py-1.5 font-semibold text-[var(--fg-strong)]">
                          {row.size}
                        </td>
                        <td className="py-1.5">{row.chest}</td>
                        <td className="py-1.5">{row.length}</td>
                        <td className="py-1.5">{row.fit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Add to Bag + Reactive Proceed to Checkout Reveal */}
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleAdd}
              disabled={stockCount <= 0}
              className="ny-pill h-12 w-full disabled:opacity-40"
            >
              {added ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Added to Bag ({selectedSize})</span>
                </>
              ) : (
                <>
                  <StreetBagIcon className="h-4 w-4" />
                  <span>
                    Add to Bag · KES {unitPriceKes.toLocaleString("en-KE")}
                  </span>
                </>
              )}
            </button>

            <AnimatePresence>
              {(added || cartCount > 0) && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="grid grid-cols-[1fr_auto] gap-2"
                >
                  <Link
                    href="/checkout"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--fg-strong)] bg-[var(--ny-surface)] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-strong)] transition-colors hover:bg-[var(--fg-strong)] hover:text-[var(--bg)]"
                  >
                    <span>Proceed to Checkout ({cartCount})</span>
                    <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent("ny:cart-open"))}
                    aria-label="Open shopping bag drawer"
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-4 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-soft)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                  >
                    <StreetBagIcon className="h-3.5 w-3.5" />
                    <span>Bag</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Worldwide Shipping & Weight Card */}
          <div className="mt-6 space-y-2 border border-[var(--ny-line)] bg-[var(--ny-surface)]/35 p-4 text-[11px] text-[var(--fg-soft)]">
            <p className="flex items-center gap-2 font-medium text-[var(--fg-strong)]">
              <Globe className="h-3.5 w-3.5" />
              <span>Worldwide Dispatch from Nairobi (047)</span>
            </p>
            <p className="ny-tnum">
              Garment Weight: {product.weightGrams}g · Free Nairobi delivery above
              KES 12,000 · DHL Express Worldwide.
            </p>
          </div>

          {/* Construction Details */}
          <ul className="mt-6 space-y-2 border-t border-[var(--ny-line)] pt-5 text-xs text-[var(--fg-soft)]">
            {product.details.map((d) => (
              <li key={d} className="flex items-start gap-2.5">
                <Ruler className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fg-subtle)]" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ====================================================================
          RECOMMENDATION RAIL 1: COMPLETE THE 047 FIT (Cross-Category Pairings)
         ==================================================================== */}
      {completeTheFit.length > 0 && (
        <RecommendationRail
          eyebrow="Styled Together"
          title="Complete the 047 Fit"
          items={completeTheFit}
          archiveHref="/shop"
        />
      )}

      {/* ====================================================================
          RECOMMENDATION RAIL 2: YOU MIGHT ALSO LIKE (Zero Overlap Alternatives)
         ==================================================================== */}
      {youMightAlsoLike.length > 0 && (
        <RecommendationRail
          eyebrow="Curated For You"
          title="You Might Also Like"
          items={youMightAlsoLike}
          archiveHref={`/shop?cat=${product.category}`}
        />
      )}
    </div>
  );
}

function RecommendationRail({
  eyebrow,
  title,
  items,
  archiveHref,
}: {
  eyebrow: string;
  title: string;
  items: ShopProduct[];
  archiveHref: string;
}) {
  return (
    <section
      aria-label={title}
      className="mt-16 border-t border-[var(--ny-line)] pt-12 sm:mt-20 sm:pt-14"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--fg-subtle)]">
            {eyebrow}
          </p>
          <h2 className="ny-display mt-1.5 text-lg font-medium uppercase tracking-[0.18em] text-[var(--fg-strong)] sm:text-xl">
            {title}
          </h2>
        </div>

        <Link
          href={archiveHref}
          className="ny-ulink inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
        >
          <span>Explore Archive</span>
          <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6">
        {items.map((item) => (
          <RecommendedCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

function RecommendedCard({ item }: { item: ShopProduct }) {
  const [addedSize, setAddedSize] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const hasAlt = Boolean(item.hoverImageSrc);
  const swatchBg = item.swatchSecondary
    ? `linear-gradient(135deg, ${item.swatchPrimary} 50%, ${item.swatchSecondary} 50%)`
    : item.swatchPrimary;

  const handleQuickAdd = (size: string) => {
    window.dispatchEvent(
      new CustomEvent("ny:cart-add", {
        detail: {
          id: item.id,
          slug: item.slug,
          name: item.name,
          colorway: item.colorway,
          size,
          priceKes: item.priceKes,
          imageSrc: item.imageSrc,
        },
      })
    );
    setAddedSize(size);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setAddedSize(null);
      timerRef.current = null;
    }, 1200);
  };

  return (
    <article className="group flex flex-col">
      <div
        className={`ny-card-media aspect-[3/4] w-full ${hasAlt ? "has-alt" : ""}`}
      >
        <Link
          href={`/shop/${item.slug}`}
          aria-label={`View ${item.name} (${item.colorway})`}
          className="absolute inset-0 z-0 block h-full w-full"
        >
          <Image
            src={item.imageSrc}
            alt={item.imageAlt}
            fill
            sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
            style={{ objectPosition: item.objectPosition }}
            className="ny-img-primary object-cover contrast-[1.03] saturate-[1.04]"
          />
          {item.hoverImageSrc && (
            <Image
              src={item.hoverImageSrc}
              alt={`${item.name} alternate view`}
              fill
              sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
              style={{ objectPosition: item.hoverObjectPosition ?? item.objectPosition }}
              className="ny-img-secondary object-cover contrast-[1.03] saturate-[1.04]"
            />
          )}
        </Link>

        {item.badge && (
          <span className="ny-badge pointer-events-none absolute left-2 top-2 z-10 px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.18em]">
            {item.badge}
          </span>
        )}

        {/* Quick-Add Strip */}
        <div className="ny-quick-tray ny-tray-surface absolute inset-x-0 bottom-0 z-20 px-2.5 py-2 sm:px-3">
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.16em] text-[var(--ny-tray-muted)]">
              {addedSize ? (
                <>
                  <Check className="h-3 w-3 text-[var(--ny-tray-fg)]" />
                  <span className="font-medium text-[var(--ny-tray-fg)]">
                    Added {addedSize}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="h-3 w-3" />
                  <span>{item.sizes.length === 1 ? "Quick" : "Size"}</span>
                </>
              )}
            </span>

            <div className="flex items-center gap-0.5">
              {item.inStockSizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleQuickAdd(size)}
                  className={`ny-size-btn h-6 min-w-6 px-1.5 text-[10px] font-medium uppercase ${
                    addedSize === size ? "is-selected" : ""
                  }`}
                >
                  {item.sizes.length === 1 ? "Add" : size}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-col gap-1 sm:mt-3 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
        <div className="min-w-0">
          <Link
            href={`/shop/${item.slug}`}
            className="ny-display block truncate text-xs font-medium tracking-[0.02em] text-[var(--fg-strong)] hover:underline sm:text-sm"
          >
            {item.name}
          </Link>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--fg-soft)]">
            <span
              className="ny-swatch h-2 w-2 shrink-0 rounded-full"
              style={{ background: swatchBg }}
              aria-hidden="true"
            />
            <span className="truncate">{item.colorway}</span>
          </div>
        </div>
        <span className="ny-tnum shrink-0 text-[11px] font-medium text-[var(--fg)] sm:text-xs">
          KES {item.priceKes.toLocaleString("en-KE")}
        </span>
      </div>
    </article>
  );
}