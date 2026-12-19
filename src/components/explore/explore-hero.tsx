"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Grid2x2, Rows3 } from "lucide-react";
import {
  RUNWAY_CATEGORIES,
  type RunwayCategoryId,
} from "@/data/explore";

export type RunwayViewMode = "runway" | "sheet";

interface ExploreHeroProps {
  activeCategory: RunwayCategoryId;
  onCategoryChange: (cat: RunwayCategoryId) => void;
  categoryCounts: Record<RunwayCategoryId, number>;
  viewMode: RunwayViewMode;
  onViewModeChange: (mode: RunwayViewMode) => void;
  visibleCount: number;
  totalCount: number;
}

export function ExploreHero({
  activeCategory,
  onCategoryChange,
  categoryCounts,
  viewMode,
  onViewModeChange,
  visibleCount,
  totalCount,
}: ExploreHeroProps) {
  return (
    <section
      aria-labelledby="explore-page-heading"
      className="ny-section relative w-full border-b border-[var(--ny-line)] pb-8 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+28px)] sm:pb-10 sm:pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+44px)]"
    >
      <div className="ny-wrap">
        {/* Top Breadcrumb + Editorial Shoot Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2">
            <Link
              href="/"
              className="ny-ulink transition-colors hover:text-[var(--fg-strong)]"
            >
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--fg-strong)]">Explore</span>
          </nav>

          <span className="ny-tnum">
            {visibleCount} of {totalCount} Looks · Nairobi, KE (047)
          </span>
        </div>

        {/* Architectural Masthead */}
        <div className="mt-5 flex flex-col justify-between gap-6 lg:mt-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--fg-subtle)]">
              Lookbook 01 · Motion &amp; Stills
            </p>
            <h1
              id="explore-page-heading"
              className="ny-display mt-2 text-3xl font-medium uppercase leading-[0.94] tracking-[0.14em] text-[var(--fg-strong)] sm:text-5xl lg:text-[56px]"
            >
              RUNWAY / STUDIO
            </h1>
            <p className="mt-3 max-w-[54ch] text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
              Editorial portraits, cyclorama studio tests, and unscripted street
              dispatches worn across Nairobi — paired with live Reels, TikToks,
              and motion cuts.
            </p>
          </div>

          {/* Right Controls: Scene Filter Pills + Runway / Contact Sheet Toggle */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-end">
            <div
              role="group"
              aria-label="Filter runway looks by setting"
              className="-mx-[var(--ny-gutter)] flex items-center gap-2 overflow-x-auto px-[var(--ny-gutter)] pb-1 sm:mx-0 sm:px-0 sm:pb-0"
            >
              {RUNWAY_CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.id)}
                    aria-pressed={active}
                    className={`relative inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-[10px] font-medium uppercase tracking-[0.18em] transition-colors sm:text-[11px] ${
                      active
                        ? "border-[var(--fg-strong)] text-[var(--bg)]"
                        : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="ny-explore-cat-pill"
                        transition={{ type: "spring", stiffness: 400, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-full bg-[var(--fg-strong)]"
                      />
                    )}
                    <span>{cat.label}</span>
                    <span className="ny-tnum text-[9px] opacity-70">
                      {categoryCounts[cat.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Editorial Runway vs. Contact Sheet Toggle */}
            <div className="flex items-center gap-3 self-start sm:self-auto lg:self-end">
              <a
                href="#social-stage"
                className="ny-ulink text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
              >
                Jump to Reels &amp; TikTok ↓
              </a>

              <div
                role="group"
                aria-label="Gallery presentation mode"
                className="inline-flex items-center rounded-full border border-[var(--ny-line-strong)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onViewModeChange("runway")}
                  aria-pressed={viewMode === "runway"}
                  aria-label="Editorial Runway View"
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[9px] font-medium uppercase tracking-[0.16em] transition-colors ${
                    viewMode === "runway"
                      ? "bg-[var(--fg-strong)] text-[var(--bg)]"
                      : "text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
                  }`}
                >
                  <Rows3 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Runway</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange("sheet")}
                  aria-pressed={viewMode === "sheet"}
                  aria-label="Studio Contact Sheet View"
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[9px] font-medium uppercase tracking-[0.16em] transition-colors ${
                    viewMode === "sheet"
                      ? "bg-[var(--fg-strong)] text-[var(--bg)]"
                      : "text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
                  }`}
                >
                  <Grid2x2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sheet</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}