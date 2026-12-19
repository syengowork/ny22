"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import {
  StreetArrowUpRightIcon,
  StreetCloseIcon,
} from "@/components/icons/street-icons";
import type { RunwayLook } from "@/data/explore";

interface RunwayLightboxProps {
  looks: RunwayLook[];
  activeLook: RunwayLook | null;
  onSelectLook: (look: RunwayLook) => void;
  onClose: () => void;
}

export function RunwayLightbox({
  looks,
  activeLook,
  onSelectLook,
  onClose,
}: RunwayLightboxProps) {
  const prefersReduced = useReducedMotion();
  const [shared, setShared] = useState(false);
  const timerRef = useRef<number | null>(null);

  const currentIdx = activeLook
    ? looks.findIndex((item) => item.id === activeLook.id)
    : -1;

  const goPrev = () => {
    if (looks.length <= 1 || currentIdx === -1) return;
    const prevIdx = (currentIdx - 1 + looks.length) % looks.length;
    onSelectLook(looks[prevIdx]);
  };

  const goNext = () => {
    if (looks.length <= 1 || currentIdx === -1) return;
    const nextIdx = (currentIdx + 1) % looks.length;
    onSelectLook(looks[nextIdx]);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Lock Lenis scroll & bind keyboard arrows / Escape while Lightbox is open
  useEffect(() => {
    if (!activeLook) return;
    window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: true }));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") {
        if (looks.length > 1 && currentIdx !== -1) {
          onSelectLook(looks[(currentIdx - 1 + looks.length) % looks.length]);
        }
      }
      if (e.key === "ArrowRight") {
        if (looks.length > 1 && currentIdx !== -1) {
          onSelectLook(looks[(currentIdx + 1) % looks.length]);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: false }));
    };
  }, [activeLook, currentIdx, looks, onClose, onSelectLook]);

  const handleShare = async () => {
    if (!activeLook) return;
    const shareUrl = `${window.location.origin}/explore#${activeLook.id}`;
    const shareData = {
      title: `NAIROBI YETU — Look ${activeLook.lookNumber}: ${activeLook.title}`,
      text: activeLook.caption,
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareUrl);
      }
      setShared(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setShared(false), 1800);
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <AnimatePresence>
      {activeLook && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Look ${activeLook.lookNumber}: ${activeLook.title}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.15 : 0.28 }}
          data-lenis-prevent
          className="ny-lightbox fixed inset-0 z-[90] flex flex-col overflow-y-auto overscroll-contain"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between border-b border-[var(--ny-line)] px-[var(--ny-gutter)] pb-3 pt-[calc(14px+var(--ny-safe-top))]">
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.24em] text-[var(--fg-soft)]">
              <span className="ny-tnum font-semibold text-[var(--fg-strong)]">
                Look {activeLook.lookNumber}
              </span>
              <span aria-hidden="true">/</span>
              <span className="ny-tnum">
                {String(currentIdx + 1).padStart(2, "0")} of{" "}
                {String(looks.length).padStart(2, "0")}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share this look"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-3 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--fg)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
              >
                {shared ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close lookbook viewer"
                className="ny-icon-btn"
              >
                <StreetCloseIcon className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>

          {/* Main Split Canvas */}
          <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-center gap-6 px-[var(--ny-gutter)] py-6 pb-[calc(24px+var(--ny-safe-bottom))] lg:grid-cols-12 lg:gap-10">
            {/* Uncropped Full-Height Model Portrait */}
            <div className="relative flex items-center justify-center lg:col-span-8">
              <div className="relative h-[62svh] w-full max-w-[680px] overflow-hidden bg-[var(--ny-surface)] sm:h-[72svh] lg:h-[78svh]">
                <Image
                  key={activeLook.id}
                  src={activeLook.imageSrc}
                  alt={activeLook.imageAlt}
                  fill
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className={`object-contain ${activeLook.toneClass}`}
                />
              </div>

              {looks.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous look"
                    className="ny-touch-fab absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full active:scale-95 sm:left-4"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next look"
                    className="ny-touch-fab absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full active:scale-95 sm:right-4"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Look Dossier & Direct Shop Links */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
                  {activeLook.setting} · {activeLook.season}
                </p>
                <h2 className="ny-display mt-2 text-2xl font-medium uppercase tracking-[0.1em] text-[var(--fg-strong)] sm:text-3xl">
                  {activeLook.title}
                </h2>
                <p className="mt-1.5 text-[11px] uppercase tracking-[0.2em] text-[var(--fg-soft)]">
                  {activeLook.location}
                </p>
                <p className="mt-4 text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
                  {activeLook.caption}
                </p>

                <div className="mt-6 border-t border-[var(--ny-line)] pt-5">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
                    Shop Worn Pieces
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {activeLook.wornPieces.map((piece) => (
                      <Link
                        key={piece.label}
                        href={
                          piece.shopQuery
                            ? `/shop?q=${encodeURIComponent(piece.shopQuery)}`
                            : "/shop"
                        }
                        onClick={onClose}
                        className="ny-pill min-h-[38px] px-4"
                      >
                        <span>{piece.label}</span>
                        <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              {/* Mini Filmstrip Selector */}
              <div className="border-t border-[var(--ny-line)] pt-4">
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-4">
                  {looks.map((thumb) => {
                    const selected = thumb.id === activeLook.id;
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        onClick={() => onSelectLook(thumb)}
                        aria-label={`Jump to Look ${thumb.lookNumber}`}
                        className={`relative aspect-[3/4] overflow-hidden border transition-opacity ${
                          selected
                            ? "border-[var(--fg-strong)] opacity-100"
                            : "border-[var(--ny-line)] opacity-50 hover:opacity-90"
                        }`}
                      >
                        <Image
                          src={thumb.imageSrc}
                          alt=""
                          fill
                          sizes="80px"
                          style={{ objectPosition: thumb.objectPosition }}
                          className="object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}