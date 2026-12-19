"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { StreetCloseIcon } from "@/components/icons/street-icons";
import {
  COLOR_FAMILY_SWATCHES,
  SHOP_CATEGORIES,
  SHOP_COLLECTIONS,
  type ShopCategoryId,
  type ShopCollectionId,
  type ShopColorFamily,
  type ShopFit,
} from "@/data/catalog";
import {
  CATALOG_PRICE_BOUNDS,
  type FacetCounts,
  type ShopFilterState,
} from "@/lib/shop-engine";

const SIZE_OPTIONS = ["S", "M", "L", "XL", "OS"];
const COLOR_OPTIONS: ShopColorFamily[] = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Gold",
  "Pink",
  "Cream",
];
const FIT_OPTIONS: ShopFit[] = [
  "Boxy Oversized",
  "Athletic Raglan",
  "Structured",
  "Everyday Carry",
];

const PRICE_PRESETS: { label: string; min: number; max: number }[] = [
  { label: "All Prices", min: CATALOG_PRICE_BOUNDS.min, max: CATALOG_PRICE_BOUNDS.max },
  { label: "Under KES 3,000", min: CATALOG_PRICE_BOUNDS.min, max: 3000 },
  { label: "KES 3,000 – 4,500", min: 3000, max: 4500 },
];

interface ShopFiltersContentProps {
  state: ShopFilterState;
  facets: FacetCounts;
  resultCount: number;
  activeFilterCount: number;
  onToggleCategory: (v: ShopCategoryId) => void;
  onToggleCollection: (v: ShopCollectionId) => void;
  onToggleSize: (v: string) => void;
  onToggleColor: (v: ShopColorFamily) => void;
  onToggleFit: (v: ShopFit) => void;
  onPriceChange: (min: number, max: number) => void;
  onToggleStock: () => void;
  onResetAll: () => void;
}

export function ShopFiltersPanel({
  state,
  facets,
  activeFilterCount,
  onToggleCategory,
  onToggleCollection,
  onToggleSize,
  onToggleColor,
  onToggleFit,
  onPriceChange,
  onToggleStock,
  onResetAll,
}: ShopFiltersContentProps) {
  return (
    <div className="space-y-1">
      {activeFilterCount > 0 && (
        <div className="mb-4 flex items-center justify-between border-b border-[var(--ny-line)] pb-3">
          <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--fg-soft)]">
            {activeFilterCount} Active {activeFilterCount === 1 ? "Filter" : "Filters"}
          </span>
          <button
            type="button"
            onClick={onResetAll}
            className="ny-ulink text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]"
          >
            Reset All
          </button>
        </div>
      )}

      {/* 1. Category */}
      <FilterGroup title="Category" defaultOpen>
        <div className="space-y-2">
          {SHOP_CATEGORIES.map((cat) => {
            const checked = state.categories.includes(cat.id);
            const count = facets.categories[cat.id];
            return (
              <label
                key={cat.id}
                className={`flex cursor-pointer items-center justify-between text-xs transition-opacity ${
                  count === 0 && !checked ? "opacity-35" : "opacity-90 hover:opacity-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCategory(cat.id)}
                    className="ny-checkbox"
                  />
                  <span className="text-[var(--fg)]">{cat.label}</span>
                </span>
                <span className="ny-tnum text-[10px] text-[var(--fg-subtle)]">{count}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>

      {/* 2. Collection / Drop */}
      <FilterGroup title="Collection" defaultOpen>
        <div className="space-y-2">
          {SHOP_COLLECTIONS.map((col) => {
            const checked = state.collections.includes(col.id);
            const count = facets.collections[col.id];
            return (
              <label
                key={col.id}
                className={`flex cursor-pointer items-center justify-between text-xs transition-opacity ${
                  count === 0 && !checked ? "opacity-35" : "opacity-90 hover:opacity-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCollection(col.id)}
                    className="ny-checkbox"
                  />
                  <span className="text-[var(--fg)]">{col.label}</span>
                </span>
                <span className="ny-tnum text-[10px] text-[var(--fg-subtle)]">{count}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>

      {/* 3. Size Matrix */}
      <FilterGroup title="Size" defaultOpen>
        <div className="grid grid-cols-5 gap-1.5">
          {SIZE_OPTIONS.map((size) => {
            const active = state.sizes.includes(size);
            const count = facets.sizes[size] ?? 0;
            return (
              <button
                key={size}
                type="button"
                onClick={() => onToggleSize(size)}
                disabled={count === 0 && !active}
                aria-pressed={active}
                className={`flex h-9 flex-col items-center justify-center border text-[11px] font-medium uppercase tracking-[0.08em] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                  active
                    ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                    : "border-[var(--ny-line-strong)] text-[var(--fg)] hover:border-[var(--fg-strong)]"
                }`}
              >
                <span>{size}</span>
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* 4. Color Swatches */}
      <FilterGroup title="Color" defaultOpen>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((color) => {
            const active = state.colors.includes(color);
            const count = facets.colors[color];
            return (
              <button
                key={color}
                type="button"
                onClick={() => onToggleColor(color)}
                disabled={count === 0 && !active}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                  active
                    ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                    : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                }`}
              >
                <span
                  className="ny-swatch h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COLOR_FAMILY_SWATCHES[color] }}
                  aria-hidden="true"
                />
                <span>{color}</span>
                <span className="ny-tnum text-[9px] opacity-65">{count}</span>
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* 5. Price Range (KES) */}
      <FilterGroup title="Price (KES)" defaultOpen>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[11px] text-[var(--fg-soft)]">
            <span className="ny-tnum">KES {state.priceMin.toLocaleString()}</span>
            <span className="ny-tnum">KES {state.priceMax.toLocaleString()}</span>
          </div>

          <input
            type="range"
            min={CATALOG_PRICE_BOUNDS.min}
            max={CATALOG_PRICE_BOUNDS.max}
            step={100}
            value={state.priceMax}
            onChange={(e) =>
              onPriceChange(
                state.priceMin,
                Math.max(state.priceMin, Number(e.target.value))
              )
            }
            aria-label="Maximum price in KES"
            className="ny-range w-full"
          />

          <div className="flex flex-wrap gap-1.5">
            {PRICE_PRESETS.map((preset) => {
              const active =
                state.priceMin === preset.min && state.priceMax === preset.max;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onPriceChange(preset.min, preset.max)}
                  className={`rounded-full border px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] transition-colors ${
                    active
                      ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                      : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </FilterGroup>

      {/* 6. Silhouette / Fit */}
      <FilterGroup title="Fit & Cut" defaultOpen={false}>
        <div className="space-y-2">
          {FIT_OPTIONS.map((fit) => {
            const checked = state.fits.includes(fit);
            const count = facets.fits[fit];
            return (
              <label
                key={fit}
                className={`flex cursor-pointer items-center justify-between text-xs transition-opacity ${
                  count === 0 && !checked ? "opacity-35" : "opacity-90 hover:opacity-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleFit(fit)}
                    className="ny-checkbox"
                  />
                  <span className="text-[var(--fg)]">{fit}</span>
                </span>
                <span className="ny-tnum text-[10px] text-[var(--fg-subtle)]">{count}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>

      {/* 7. Availability */}
      <div className="border-t border-[var(--ny-line)] pt-4">
        <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--fg)]">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em]">
            In Stock Ready to Dispatch
          </span>
          <input
            type="checkbox"
            checked={state.inStockOnly}
            onChange={onToggleStock}
            className="ny-checkbox"
          />
        </label>
      </div>
    </div>
  );
}

interface MobileFilterDrawerProps extends ShopFiltersContentProps {
  open: boolean;
  onClose: () => void;
}

export function MobileFilterDrawer({
  open,
  onClose,
  ...panelProps
}: MobileFilterDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm lg:hidden"
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Filter Shop Catalog"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            data-lenis-prevent
            className="ny-drawer fixed inset-y-0 left-0 z-[80] flex w-[min(90vw,390px)] flex-col px-6 pb-[calc(20px+var(--ny-safe-bottom))] pt-[calc(20px+var(--ny-safe-top))] lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-4">
              <h2 className="ny-display text-sm font-medium uppercase tracking-[0.26em]">
                Filter Archive
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="ny-icon-btn"
              >
                <StreetCloseIcon className="h-[18px] w-[18px]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4">
              <ShopFiltersPanel {...panelProps} />
            </div>

            <div className="border-t border-[var(--ny-line)] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="ny-pill w-full py-3"
              >
                <span>View {panelProps.resultCount} Pieces</span>
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function FilterGroup({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[var(--ny-line)] py-3.5 first:pt-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left"
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--fg-soft)]">
          {title}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--fg-subtle)] transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && <div className="mt-3.5">{children}</div>}
    </div>
  );
}