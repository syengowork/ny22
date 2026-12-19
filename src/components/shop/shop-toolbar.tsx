"use client";

import { useRef } from "react";
import {
  Grid2x2,
  Heart,
  LayoutGrid,
  List,
  SlidersHorizontal,
} from "lucide-react";
import {
  StreetCloseIcon,
  StreetSearchIcon,
} from "@/components/icons/street-icons";
import {
  SORT_OPTIONS,
  type ShopLayoutMode,
  type ShopSortId,
} from "@/lib/shop-engine";

interface ShopToolbarProps {
  query: string;
  onQueryChange: (q: string) => void;
  sort: ShopSortId;
  onSortChange: (s: ShopSortId) => void;
  layout: ShopLayoutMode;
  onLayoutChange: (m: ShopLayoutMode) => void;
  activeFilterCount: number;
  sidebarOpenDesktop: boolean;
  onToggleDesktopSidebar: () => void;
  onOpenMobileFilters: () => void;
  savedOnly: boolean;
  savedCount: number;
  onToggleSavedOnly: () => void;
}

export function ShopToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  layout,
  onLayoutChange,
  activeFilterCount,
  sidebarOpenDesktop,
  onToggleDesktopSidebar,
  onOpenMobileFilters,
  savedOnly,
  savedCount,
  onToggleSavedOnly,
}: ShopToolbarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="ny-shop-toolbar sticky top-[calc(var(--ny-topbar-h)+var(--ny-safe-top))] z-30 w-full border-b border-[var(--ny-line)]">
      <div className="ny-wrap flex flex-col gap-2.5 py-3 md:flex-row md:items-center md:justify-between md:gap-4">
        {/* Left: Filter Drawer / Sidebar Toggle + Smart Search Input */}
        <div className="flex flex-1 items-center gap-2 sm:gap-3">
          {/* Mobile / Tablet Filter Drawer Trigger */}
          <button
            type="button"
            onClick={onOpenMobileFilters}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-[var(--ny-line-strong)] px-3.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)] lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="ny-tnum flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--fg-strong)] px-1 text-[9px] font-bold text-[var(--bg)]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Desktop Sidebar Show/Hide Toggle */}
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-expanded={sidebarOpenDesktop}
            className="hidden h-10 shrink-0 items-center gap-2 rounded-full border border-[var(--ny-line-strong)] px-4 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)] transition-colors hover:border-[var(--fg-strong)] lg:inline-flex"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{sidebarOpenDesktop ? "Hide Filters" : "Show Filters"}</span>
            {activeFilterCount > 0 && (
              <span className="ny-tnum flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--fg-strong)] px-1 text-[9px] font-bold text-[var(--bg)]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Fuzzy Smart Search Bar */}
          <div className="relative flex h-10 min-w-0 flex-1 items-center rounded-full border border-[var(--ny-line-strong)] bg-[var(--ny-surface)]/55 px-3.5 transition-colors focus-within:border-[var(--fg-strong)] md:max-w-md">
            <StreetSearchIcon className="h-4 w-4 shrink-0 text-[var(--fg-soft)]" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Find tees, 047 kits, crimson caps, 300 GSM..."
              aria-label="Search shop catalog"
              className="ml-2.5 min-w-0 flex-1 bg-transparent text-xs tracking-[0.03em] text-[var(--fg-strong)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
              >
                <StreetCloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Saved Wishlist Filter + Sort Selector + Layout Density */}
        <div className="flex items-center justify-between gap-2 sm:justify-end sm:gap-3">
          {/* Saved Pieces Filter Toggle */}
          <button
            type="button"
            onClick={onToggleSavedOnly}
            aria-pressed={savedOnly}
            aria-label={`Filter saved pieces (${savedCount})`}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[10px] font-medium uppercase tracking-[0.16em] transition-colors ${
              savedOnly
                ? "border-[var(--fg-strong)] bg-[var(--fg-strong)] text-[var(--bg)]"
                : "border-[var(--ny-line-strong)] text-[var(--fg-soft)] hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${savedOnly ? "fill-current" : ""}`} />
            <span className="hidden sm:inline">Saved</span>
            <span className="ny-tnum text-[10px]">{savedCount}</span>
          </button>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="ny-shop-sort"
              className="hidden text-[10px] uppercase tracking-[0.2em] text-[var(--fg-subtle)] sm:inline"
            >
              Sort
            </label>
            <select
              id="ny-shop-sort"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as ShopSortId)}
              className="h-9 rounded-full border border-[var(--ny-line-strong)] bg-[var(--bg)] px-3.5 text-[11px] font-medium tracking-[0.04em] text-[var(--fg-strong)] focus:border-[var(--fg-strong)] focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Layout Density Switcher (Desktop/Tablet) */}
          <div
            role="group"
            aria-label="Product grid density"
            className="hidden items-center rounded-full border border-[var(--ny-line-strong)] p-0.5 sm:inline-flex"
          >
            <LayoutButton
              active={layout === "grid-4"}
              label="4-column dense grid"
              onClick={() => onLayoutChange("grid-4")}
              icon={<LayoutGrid className="h-3.5 w-3.5" />}
            />
            <LayoutButton
              active={layout === "grid-3"}
              label="Large 3-column grid"
              onClick={() => onLayoutChange("grid-3")}
              icon={<Grid2x2 className="h-3.5 w-3.5" />}
            />
            <LayoutButton
              active={layout === "list"}
              label="Editorial list view"
              onClick={() => onLayoutChange("list")}
              icon={<List className="h-3.5 w-3.5" />}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function LayoutButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
        active
          ? "bg-[var(--fg-strong)] text-[var(--bg)]"
          : "text-[var(--fg-soft)] hover:text-[var(--fg-strong)]"
      }`}
    >
      {icon}
    </button>
  );
}