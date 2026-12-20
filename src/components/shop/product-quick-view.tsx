"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Heart, Ruler } from "lucide-react";
import {
  StreetArrowUpRightIcon,
  StreetBagIcon,
  StreetCloseIcon,
} from "@/components/icons/street-icons";
import { SHOP_CATALOG, type ShopProduct } from "@/data/catalog";
import { getCompleteTheFit } from "@/lib/shop-engine";

interface ProductQuickViewProps {
  product: ShopProduct | null;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onClose: () => void;
}

const SIZE_GUIDE_ROWS = [
  { size: "S", chest: "51 cm", length: "69 cm", fit: "165–173 cm" },
  { size: "M", chest: "53 cm", length: "71 cm", fit: "172–179 cm" },
  { size: "L", chest: "55 cm", length: "73 cm", fit: "178–185 cm" },
  { size: "XL", chest: "58 cm", length: "75 cm", fit: "184+ cm" },
];

export function ProductQuickView({
  product,
  isSaved,
  onToggleSave,
  onClose,
}: ProductQuickViewProps) {
  const prefersReduced = useReducedMotion();
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>("L");
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  const recommendations = useMemo(
    () => (product ? getCompleteTheFit(product, SHOP_CATALOG, 3) : []),
    [product]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Lock Lenis scroll & bind Escape while drawer is open
  useEffect(() => {
    if (!product) return;
    window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: true }));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: false }));
    };
  }, [product, onClose]);

  const effectiveSize =
    product && product.inStockSizes.includes(selectedSize)
      ? selectedSize
      : product?.inStockSizes[0] ?? "OS";

  const effectiveIdx =
    product && activeImgIdx < product.gallery.length ? activeImgIdx : 0;

  const handleAddToBag = () => {
    if (!product) return;
    window.dispatchEvent(
      new CustomEvent("ny:cart-add", {
        detail: {
          id: product.id,
          slug: product.slug,
          name: product.name,
          colorway: product.colorway,
          size: effectiveSize,
          priceKes: product.priceKes,
          imageSrc: product.imageSrc,
        },
      })
    );
    setJustAdded(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setJustAdded(false);
      timerRef.current = null;
    }, 1600);
  };

  return (
    <AnimatePresence>
      {product && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.28 }}
            onClick={onClose}
            className="fixed inset-0 z-[75] bg-black/70 backdrop-blur-sm"
            aria-hidden="true"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} Quick Preview`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{
              duration: prefersReduced ? 0.2 : 0.42,
              ease: [0.16, 1, 0.3, 1],
            }}
            data-lenis-prevent
            className="ny-drawer ny-drawer--right fixed inset-y-0 right-0 z-[85] flex w-[min(96vw,540px)] flex-col overflow-hidden overscroll-contain"
          >
            {/* Sticky Top Bar */}
            <div className="flex items-center justify-between border-b border-[var(--ny-line)] px-5 pb-4 pt-[calc(18px+var(--ny-safe-top))] sm:px-6">
              <div className="min-w-0">
                <p className="text-[9px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
                  {product.collectionLabel} · {product.sku}
                </p>
                <Link
                  href={`/shop/${product.slug}`}
                  onClick={onClose}
                  className="ny-display mt-0.5 block truncate text-sm font-medium uppercase tracking-[0.12em] text-[var(--fg-strong)] hover:underline"
                >
                  {product.name}
                </Link>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleSave(product.id)}
                  aria-pressed={isSaved}
                  aria-label="Save piece"
                  className="ny-icon-btn"
                >
                  <Heart
                    className={`h-[18px] w-[18px] ${
                      isSaved ? "fill-[#c93b32] text-[#c93b32]" : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close quick preview"
                  className="ny-icon-btn"
                >
                  <StreetCloseIcon className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-[calc(28px+var(--ny-safe-bottom))] sm:px-6">
              {/* Primary Image → Links to Full Product Page */}
              <Link
                href={`/shop/${product.slug}`}
                onClick={onClose}
                className="relative block aspect-[4/5] w-full overflow-hidden bg-[var(--ny-surface)]"
              >
                <Image
                  src={product.gallery[effectiveIdx].src}
                  alt={product.gallery[effectiveIdx].alt}
                  fill
                  sizes="(min-width: 640px) 490px, 92vw"
                  style={{
                    objectPosition:
                      product.gallery[effectiveIdx].position ?? product.objectPosition,
                  }}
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
              </Link>

              {product.gallery.length > 1 && (
                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {product.gallery.map((g, i) => (
                    <button
                      key={g.src}
                      type="button"
                      onClick={() => setActiveImgIdx(i)}
                      aria-label={`View image ${i + 1}`}
                      className={`relative aspect-square overflow-hidden border transition-opacity ${
                        effectiveIdx === i
                          ? "border-[var(--fg-strong)] opacity-100"
                          : "border-[var(--ny-line)] opacity-60 hover:opacity-100"
                      }`}
                    >
                      <Image
                        src={g.src}
                        alt={g.alt}
                        fill
                        sizes="110px"
                        style={{ objectPosition: g.position ?? "50% 50%" }}
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Price, Colorway & Description */}
              <div className="mt-5 flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[var(--fg-strong)]">
                    {product.colorway}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-subtle)]">
                    {product.fabricSpec} · {product.fit}
                  </p>
                </div>
                <span className="ny-tnum text-lg font-semibold text-[var(--fg-strong)]">
                  KES {product.priceKes.toLocaleString()}
                </span>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[var(--fg-soft)]">
                {product.description}
              </p>

              {/* Size Selector + Optional Size Guide */}
              <div className="mt-6 border-t border-[var(--ny-line)] pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-soft)]">
                    Select Size
                  </span>
                  {product.sizes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowSizeGuide((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>{showSizeGuide ? "Hide Guide" : "Size Guide"}</span>
                    </button>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {product.sizes.map((size) => {
                    const available = product.inStockSizes.includes(size);
                    const active = effectiveSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!available}
                        onClick={() => setSelectedSize(size)}
                        className={`h-10 min-w-12 border px-3 text-xs font-medium uppercase tracking-[0.12em] transition-colors disabled:line-through disabled:opacity-30 ${
                          active
                            ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                            : "border-[var(--ny-line-strong)] text-[var(--fg)] hover:border-[var(--fg-strong)]"
                        }`}
                      >
                        {size === "OS" ? "One Size" : size}
                      </button>
                    );
                  })}
                </div>

                {showSizeGuide && product.sizes.length > 1 && (
                  <div className="mt-4 border border-[var(--ny-line)] bg-[var(--ny-surface)]/55 p-3">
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

              {/* Primary CTA Stack */}
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleAddToBag}
                  className="ny-pill h-12 w-full"
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to Bag ({effectiveSize})</span>
                    </>
                  ) : (
                    <>
                      <StreetBagIcon className="h-4 w-4" />
                      <span>
                        Add to Bag · KES {product.priceKes.toLocaleString()}
                      </span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/shop/${product.slug}`}
                    onClick={onClose}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)]"
                  >
                    <span>Full Details</span>
                    <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                  </Link>

                  <Link
                    href="/checkout"
                    onClick={() => {
                      if (!justAdded) handleAddToBag();
                      onClose();
                    }}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)]"
                  >
                    <span>Checkout</span>
                    <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Algorithmic "Complete the 047 Fit" → Opens Product Slug Pages */}
              {recommendations.length > 0 && (
                <div className="mt-8 border-t border-[var(--ny-line)] pt-6">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
                    Complete the 047 Fit
                  </p>
                  <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                    {recommendations.map((rec) => (
                      <Link
                        key={rec.id}
                        href={`/shop/${rec.slug}`}
                        onClick={onClose}
                        className="group block text-left"
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[var(--ny-surface)]">
                          <Image
                            src={rec.imageSrc}
                            alt={rec.imageAlt}
                            fill
                            sizes="150px"
                            style={{ objectPosition: rec.objectPosition }}
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                        <p className="ny-display mt-1.5 truncate text-[11px] font-medium text-[var(--fg-strong)] group-hover:underline">
                          {rec.name}
                        </p>
                        <p className="ny-tnum text-[10px] text-[var(--fg-soft)]">
                          KES {rec.priceKes.toLocaleString()}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}