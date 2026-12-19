"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Maximize2 } from "lucide-react";
import { StreetArrowUpRightIcon } from "@/components/icons/street-icons";
import type { RunwayLook } from "@/data/explore";
import type { RunwayViewMode } from "@/components/explore/explore-hero";

interface RunwayGalleryProps {
  looks: RunwayLook[];
  viewMode: RunwayViewMode;
  onSelectLook: (look: RunwayLook) => void;
}

export function RunwayGallery({
  looks,
  viewMode,
  onSelectLook,
}: RunwayGalleryProps) {
  const prefersReduced = useReducedMotion();

  if (looks.length === 0) {
    return (
      <section className="ny-section py-20">
        <div className="ny-wrap text-center">
          <p className="ny-display text-sm uppercase tracking-[0.22em] text-[var(--fg-soft)]">
            No runway frames in this category yet.
          </p>
        </div>
      </section>
    );
  }

  // =========================================================================
  // STUDIO CONTACT SHEET MODE (Fast 2-col mobile / 4-col desktop proof sheet)
  // =========================================================================
  if (viewMode === "sheet") {
    return (
      <section
        aria-label="Studio Contact Sheet"
        className="ny-section ny-cv-auto py-10 sm:py-14 md:py-16"
      >
        <div className="ny-wrap">
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-6">
            {looks.map((look, idx) => (
              <motion.figure
                key={look.id}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{
                  duration: prefersReduced ? 0.2 : 0.55,
                  delay: prefersReduced ? 0 : (idx % 4) * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectLook(look)}
                  aria-label={`Inspect Look ${look.lookNumber}: ${look.title}`}
                  className="ny-runway-frame relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-[var(--ny-surface)] text-left"
                >
                  <Image
                    src={look.imageSrc}
                    alt={look.imageAlt}
                    fill
                    priority={idx < 2}
                    sizes="(min-width: 1536px) 340px, (min-width: 1024px) 25vw, 50vw"
                    style={{ objectPosition: look.objectPosition }}
                    className={`ny-runway-img object-cover ${look.toneClass}`}
                  />
                  <span className="ny-badge pointer-events-none absolute left-2 top-2 z-10 px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.2em] sm:left-2.5 sm:top-2.5">
                    Look {look.lookNumber}
                  </span>
                </button>

                <figcaption className="mt-2.5 flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="ny-display truncate text-xs font-medium tracking-[0.04em] text-[var(--fg-strong)] sm:text-sm">
                      {look.title}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] uppercase tracking-[0.16em] text-[var(--fg-subtle)]">
                      {look.location}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectLook(look)}
                    aria-label={`Open full view of ${look.title}`}
                    className="shrink-0 text-[var(--fg-soft)] transition-colors hover:text-[var(--fg-strong)]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                </figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // EDITORIAL RUNWAY MODE (Asymmetric 12-Col High-Fashion Lookbook Rhythm)
  // Pattern repeats cleanly every 4 looks:
  //   0 -> Asymmetric Hero Spread (7-col photo + 5-col studio plate)
  //   1 & 2 -> Editorial Staggered Diptych (6-col + 6-col, subtle vertical offset)
  //   3 -> Reversed Studio Spread (5-col studio plate + 7-col photo)
  // =========================================================================
  const rows: { type: "spread" | "spread-reverse" | "diptych"; items: RunwayLook[] }[] = [];
  let i = 0;
  let cycle = 0;

  while (i < looks.length) {
    const slot = cycle % 3;
    if (slot === 0) {
      rows.push({ type: "spread", items: [looks[i]] });
      i += 1;
    } else if (slot === 1 && i + 1 < looks.length) {
      rows.push({ type: "diptych", items: [looks[i], looks[i + 1]] });
      i += 2;
    } else {
      rows.push({ type: "spread-reverse", items: [looks[i]] });
      i += 1;
    }
    cycle += 1;
  }

  return (
    <section
      aria-label="Nairobi Yetu Runway & Studio Lookbook"
      className="ny-section py-10 sm:py-16 md:py-20"
    >
      <div className="ny-wrap space-y-16 sm:space-y-24 lg:space-y-32">
        {rows.map((row, rowIdx) => {
          if (row.type === "diptych") {
            return (
              <div
                key={`diptych-${row.items[0].id}`}
                className="grid grid-cols-1 items-start gap-10 md:grid-cols-12 md:gap-8 lg:gap-12"
              >
                {row.items.map((look, subIdx) => (
                  <motion.figure
                    key={look.id}
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                    whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.14 }}
                    transition={{
                      duration: prefersReduced ? 0.2 : 0.72,
                      delay: prefersReduced ? 0 : subIdx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`group flex flex-col md:col-span-6 ${
                      subIdx === 1 ? "md:mt-16 lg:mt-24" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLook(look)}
                      aria-label={`Open fullscreen view of Look ${look.lookNumber}: ${look.title}`}
                      className={`ny-runway-frame relative w-full cursor-pointer overflow-hidden bg-[var(--ny-surface)] text-left ${look.aspectClass}`}
                    >
                      <Image
                        src={look.imageSrc}
                        alt={look.imageAlt}
                        fill
                        sizes="(min-width: 1480px) 680px, (min-width: 768px) 48vw, 100vw"
                        style={{ objectPosition: look.objectPosition }}
                        className={`ny-runway-img object-cover ${look.toneClass}`}
                      />
                      <span className="ny-badge pointer-events-none absolute left-3 top-3 z-10 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.22em]">
                        Look {look.lookNumber}
                      </span>
                      <span
                        aria-hidden="true"
                        className="ny-touch-pill pointer-events-none absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <figcaption className="mt-4 flex flex-col gap-3 border-t border-[var(--ny-line)] pt-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                          <span className="ny-tnum">0{look.lookNumber.slice(-1)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{look.setting}</span>
                        </div>
                        <h2 className="ny-display mt-1 text-base font-medium uppercase tracking-[0.08em] text-[var(--fg-strong)] sm:text-lg">
                          {look.title}
                        </h2>
                        <p className="mt-1.5 max-w-[44ch] text-xs leading-relaxed text-[var(--fg-soft)]">
                          {look.caption}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        {look.wornPieces.slice(0, 1).map((piece) => (
                          <Link
                            key={piece.label}
                            href={
                              piece.shopQuery
                                ? `/shop?q=${encodeURIComponent(piece.shopQuery)}`
                                : "/shop"
                            }
                            className="ny-ulink inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]"
                          >
                            <span>Shop Look</span>
                            <StreetArrowUpRightIcon className="h-3 w-3" />
                          </Link>
                        ))}
                      </div>
                    </figcaption>
                  </motion.figure>
                ))}
              </div>
            );
          }

          const look = row.items[0];
          const reversed = row.type === "spread-reverse";
          const isFirst = rowIdx === 0;

          return (
            <motion.article
              key={`spread-${look.id}`}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
              whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.14 }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.78,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="grid grid-cols-1 items-center gap-8 md:grid-cols-12 md:gap-10 lg:gap-14"
            >
              {/* Full-Clarity Model Frame (7 cols) */}
              <div
                className={`md:col-span-7 ${
                  reversed ? "md:order-2" : "md:order-1"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLook(look)}
                  aria-label={`Open fullscreen view of Look ${look.lookNumber}: ${look.title}`}
                  className={`ny-runway-frame group relative w-full cursor-pointer overflow-hidden bg-[var(--ny-surface)] text-left ${look.aspectClass}`}
                >
                  <Image
                    src={look.imageSrc}
                    alt={look.imageAlt}
                    fill
                    priority={isFirst}
                    sizes="(min-width: 1480px) 820px, (min-width: 768px) 58vw, 100vw"
                    style={{ objectPosition: look.objectPosition }}
                    className={`ny-runway-img object-cover ${look.toneClass}`}
                  />
                  <span className="ny-badge pointer-events-none absolute left-3.5 top-3.5 z-10 px-3 py-1 text-[9px] font-medium uppercase tracking-[0.24em]">
                    Look {look.lookNumber}
                  </span>
                  <span
                    aria-hidden="true"
                    className="ny-touch-pill pointer-events-none absolute bottom-3.5 right-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </span>
                </button>
              </div>

              {/* Studio Editorial Plate (5 cols) */}
              <div
                className={`flex flex-col justify-between md:col-span-5 ${
                  reversed ? "md:order-1 md:pr-4" : "md:order-2 md:pl-4"
                }`}
              >
                <div className="border-t border-[var(--ny-line)] pt-6">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
                    <span className="ny-tnum">Plate {look.lookNumber}</span>
                    <span>{look.season}</span>
                  </div>

                  <h2 className="ny-display mt-4 text-2xl font-medium uppercase tracking-[0.1em] text-[var(--fg-strong)] sm:text-3xl lg:text-[34px]">
                    {look.title}
                  </h2>

                  <p className="mt-2 text-[11px] uppercase tracking-[0.22em] text-[var(--fg-soft)]">
                    {look.setting} · {look.location}
                  </p>

                  <p className="mt-5 max-w-[40ch] text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
                    {look.caption}
                  </p>

                  {/* Worn Pieces + Direct Shop Handoff */}
                  <div className="mt-7 border-t border-[var(--ny-line)] pt-5">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-[var(--fg-subtle)]">
                      Featured in Frame
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {look.wornPieces.map((piece) => (
                        <Link
                          key={piece.label}
                          href={
                            piece.shopQuery
                              ? `/shop?q=${encodeURIComponent(piece.shopQuery)}`
                              : "/shop"
                          }
                          className="ny-pill min-h-[36px] px-4"
                        >
                          <span>{piece.label}</span>
                          <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                        </Link>
                      ))}

                      <button
                        type="button"
                        onClick={() => onSelectLook(look)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] px-4 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--fg)] transition-colors hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                      >
                        <Maximize2 className="h-3 w-3" />
                        <span>Inspect Full</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}