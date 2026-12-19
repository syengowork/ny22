"use client";

import { StreetCloseIcon } from "@/components/icons/street-icons";
import {
  SHOP_CATEGORIES,
  SHOP_COLLECTIONS,
  type ShopCategoryId,
  type ShopCollectionId,
  type ShopColorFamily,
  type ShopFit,
} from "@/data/catalog";
import { CATALOG_PRICE_BOUNDS, type ShopFilterState } from "@/lib/shop-engine";

interface ActiveFiltersBarProps {
  state: ShopFilterState;
  savedOnly: boolean;
  onRemoveQuery: () => void;
  onToggleCategory: (v: ShopCategoryId) => void;
  onToggleCollection: (v: ShopCollectionId) => void;
  onToggleSize: (v: string) => void;
  onToggleColor: (v: ShopColorFamily) => void;
  onToggleFit: (v: ShopFit) => void;
  onResetPrice: () => void;
  onToggleStock: () => void;
  onToggleSavedOnly: () => void;
  onResetAll: () => void;
}

interface Chip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFiltersBar({
  state,
  savedOnly,
  onRemoveQuery,
  onToggleCategory,
  onToggleCollection,
  onToggleSize,
  onToggleColor,
  onToggleFit,
  onResetPrice,
  onToggleStock,
  onToggleSavedOnly,
  onResetAll,
}: ActiveFiltersBarProps) {
  const chips: Chip[] = [];

  if (state.query.trim()) {
    chips.push({
      key: "q",
      label: `Search: “${state.query.trim()}”`,
      onRemove: onRemoveQuery,
    });
  }

  for (const catId of state.categories) {
    const label = SHOP_CATEGORIES.find((c) => c.id === catId)?.label ?? catId;
    chips.push({
      key: `cat-${catId}`,
      label,
      onRemove: () => onToggleCategory(catId),
    });
  }

  for (const colId of state.collections) {
    const label = SHOP_COLLECTIONS.find((c) => c.id === colId)?.label ?? colId;
    chips.push({
      key: `col-${colId}`,
      label,
      onRemove: () => onToggleCollection(colId),
    });
  }

  for (const size of state.sizes) {
    chips.push({
      key: `size-${size}`,
      label: `Size ${size}`,
      onRemove: () => onToggleSize(size),
    });
  }

  for (const color of state.colors) {
    chips.push({
      key: `color-${color}`,
      label: color,
      onRemove: () => onToggleColor(color),
    });
  }

  for (const fit of state.fits) {
    chips.push({
      key: `fit-${fit}`,
      label: fit,
      onRemove: () => onToggleFit(fit),
    });
  }

  if (
    state.priceMin > CATALOG_PRICE_BOUNDS.min ||
    state.priceMax < CATALOG_PRICE_BOUNDS.max
  ) {
    chips.push({
      key: "price",
      label: `KES ${state.priceMin.toLocaleString()} – ${state.priceMax.toLocaleString()}`,
      onRemove: onResetPrice,
    });
  }

  if (state.inStockOnly) {
    chips.push({
      key: "stock",
      label: "In Stock",
      onRemove: onToggleStock,
    });
  }

  if (savedOnly) {
    chips.push({
      key: "saved",
      label: "Saved Pieces",
      onRemove: onToggleSavedOnly,
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/70 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)]"
        >
          <span>{chip.label}</span>
          <StreetCloseIcon className="h-3 w-3 opacity-70" />
        </button>
      ))}

      <button
        type="button"
        onClick={onResetAll}
        className="ny-ulink ml-1 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
      >
        Clear All
      </button>
    </div>
  );
}