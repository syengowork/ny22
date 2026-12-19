"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { SHOP_CATEGORIES, type ShopCategoryId } from "@/data/catalog";
import type { FacetCounts } from "@/lib/shop-engine";

interface ShopHeaderProps {
  totalCatalogCount: number;
  visibleCount: number;
  selectedCategories: ShopCategoryId[];
  categoryCounts: FacetCounts["categories"];
  onToggleCategory: (cat: ShopCategoryId | "all") => void;
}

export function ShopHeader({
  totalCatalogCount,
  visibleCount,
  selectedCategories,
  categoryCounts,
  onToggleCategory,
}: ShopHeaderProps) {
  const allActive = selectedCategories.length === 0;

  return (
    <section
      aria-labelledby="shop-page-heading"
      className="ny-section relative w-full border-b border-[var(--ny-line)] pb-8 pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+28px)] sm:pb-10 sm:pt-[calc(var(--ny-topbar-h)+var(--ny-safe-top)+44px)]"
    >
      <div className="ny-wrap">
        {/* Editorial Breadcrumb + Live Inventory Meta */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2">
            <Link
              href="/"
              className="ny-ulink transition-colors hover:text-[var(--fg-strong)]"
            >
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--fg-strong)]">Shop</span>
          </nav>

          <span className="ny-tnum">
            Showing {visibleCount} of {totalCatalogCount} Pieces · Drop 01 (047)
          </span>
        </div>

        {/* Main Display Title & Capsule Pitch */}
        <div className="mt-5 flex flex-col justify-between gap-6 lg:mt-7 lg:flex-row lg:items-end">
          <div>
            <h1
              id="shop-page-heading"
              className="ny-display text-3xl font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] sm:text-5xl lg:text-[54px]"
            >
              THE 047 ARCHIVE
            </h1>
            <p className="mt-2.5 max-w-[52ch] text-xs leading-relaxed text-[var(--fg-soft)] sm:text-sm">
              Heavyweight 300 GSM Nairobi Edition boxy tees, jacquard 047 kits,
              embroidered trucker headwear, and heavyweight canvas carryalls.
            </p>
          </div>

          {/* Fast Horizontal Category Switcher Pills */}
          <div
            role="group"
            aria-label="Quick category filter"
            className="-mx-[var(--ny-gutter)] flex items-center gap-2 overflow-x-auto px-[var(--ny-gutter)] pb-1 lg:mx-0 lg:px-0 lg:pb-0"
          >
            <CategoryTabPill
              label="All Pieces"
              count={totalCatalogCount}
              active={allActive}
              onClick={() => onToggleCategory("all")}
            />
            {SHOP_CATEGORIES.map((cat) => (
              <CategoryTabPill
                key={cat.id}
                label={cat.label}
                count={categoryCounts[cat.id]}
                active={selectedCategories.includes(cat.id)}
                onClick={() => onToggleCategory(cat.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

interface CategoryTabPillProps {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}

function CategoryTabPill({ label, count, active, onClick }: CategoryTabPillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-[10px] font-medium uppercase tracking-[0.18em] transition-colors sm:text-[11px] ${
        active
          ? "border-[var(--fg-strong)] text-[var(--bg)]"
          : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
      }`}
    >
      {active && (
        <motion.span
          layoutId="ny-shop-cat-pill"
          transition={{ type: "spring", stiffness: 400, damping: 34 }}
          className="absolute inset-0 -z-10 rounded-full bg-[var(--fg-strong)]"
        />
      )}
      <span>{label}</span>
      <span className="ny-tnum text-[9px] opacity-70">{count}</span>
    </button>
  );
}