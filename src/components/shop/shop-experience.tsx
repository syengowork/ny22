"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  SHOP_CATALOG,
  type ShopCategoryId,
  type ShopCollectionId,
  type ShopColorFamily,
  type ShopFit,
  type ShopProduct,
} from "@/data/catalog";
import {
  CATALOG_PRICE_BOUNDS,
  DEFAULT_FILTER_STATE,
  parseShopSearchParams,
  runShopEngine,
  serializeShopState,
  type ShopFilterState,
  type ShopLayoutMode,
  type ShopSortId,
} from "@/lib/shop-engine";
import { ShopHeader } from "@/components/shop/shop-header";
import { ShopToolbar } from "@/components/shop/shop-toolbar";
import {
  MobileFilterDrawer,
  ShopFiltersPanel,
} from "@/components/shop/shop-filters";
import { ActiveFiltersBar } from "@/components/shop/active-filters-bar";
import { ShopProductCard } from "@/components/shop/shop-product-card";
import { ProductQuickView } from "@/components/shop/product-quick-view";

// Tiny external store for persistent Wishlist (zero React 19 hydration issues)
const SAVED_KEY = "ny-saved-v1";
const EMPTY_SAVED: string[] = [];
let savedCache: string[] = EMPTY_SAVED;
let savedHydrated = false;
const savedListeners = new Set<() => void>();

function hydrateSaved() {
  if (savedHydrated || typeof window === "undefined") return;
  savedHydrated = true;
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) savedCache = parsed;
    }
  } catch {
    savedCache = EMPTY_SAVED;
  }
}

function subscribeSaved(cb: () => void) {
  hydrateSaved();
  savedListeners.add(cb);
  return () => {
    savedListeners.delete(cb);
  };
}

function getSavedSnapshot() {
  hydrateSaved();
  return savedCache;
}

function toggleSavedId(id: string) {
  hydrateSaved();
  savedCache = savedCache.includes(id)
    ? savedCache.filter((x) => x !== id)
    : [...savedCache, id];
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(savedCache));
    } catch {
      // Ignore storage quota restrictions
    }
  }
  savedListeners.forEach((l) => l());
}

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function ShopExperience() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<ShopFilterState>(() =>
    parseShopSearchParams(new URLSearchParams(searchParams.toString()))
  );
  const [layout, setLayout] = useState<ShopLayoutMode>("grid-4");
  const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ShopProduct | null>(null);

  const savedIds = useSyncExternalStore(
    subscribeSaved,
    getSavedSnapshot,
    () => EMPTY_SAVED
  );

  // Sync filter changes cleanly to URL query string (shareable & history-safe)
  useEffect(() => {
    const nextQs = serializeShopState(filters);
    const currentQs = searchParams.toString() ? `?${searchParams.toString()}` : "";
    if (nextQs !== currentQs) {
      router.replace(`${pathname}${nextQs}`, { scroll: false });
    }
  }, [filters, pathname, router, searchParams]);

  // Lock Lenis scroll when mobile filter drawer is open
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("ny:scroll-lock", { detail: mobileFiltersOpen })
    );
    return () => {
      if (mobileFiltersOpen) {
        window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: false }));
      }
    };
  }, [mobileFiltersOpen]);

  const engineResult = useMemo(
    () => runShopEngine(SHOP_CATALOG, filters),
    [filters]
  );

  const displayedProducts = useMemo(
    () =>
      savedOnly
        ? engineResult.products.filter((p) => savedIds.includes(p.id))
        : engineResult.products,
    [engineResult.products, savedOnly, savedIds]
  );

  const handleHeaderCategory = (cat: ShopCategoryId | "all") => {
    setFilters((prev) => ({
      ...prev,
      categories: cat === "all" ? [] : [cat],
    }));
  };

  const handleToggleCategory = (cat: ShopCategoryId) =>
    setFilters((prev) => ({
      ...prev,
      categories: toggleArrayItem(prev.categories, cat),
    }));

  const handleToggleCollection = (col: ShopCollectionId) =>
    setFilters((prev) => ({
      ...prev,
      collections: toggleArrayItem(prev.collections, col),
    }));

  const handleToggleSize = (size: string) =>
    setFilters((prev) => ({
      ...prev,
      sizes: toggleArrayItem(prev.sizes, size),
    }));

  const handleToggleColor = (color: ShopColorFamily) =>
    setFilters((prev) => ({
      ...prev,
      colors: toggleArrayItem(prev.colors, color),
    }));

  const handleToggleFit = (fit: ShopFit) =>
    setFilters((prev) => ({
      ...prev,
      fits: toggleArrayItem(prev.fits, fit),
    }));

  const handlePriceChange = (priceMin: number, priceMax: number) =>
    setFilters((prev) => ({ ...prev, priceMin, priceMax }));

  const handleResetAll = () => {
    setFilters(DEFAULT_FILTER_STATE);
    setSavedOnly(false);
  };

  const gridClass =
    layout === "list"
      ? "flex flex-col gap-6"
      : layout === "grid-3"
      ? "grid grid-cols-2 gap-x-3.5 gap-y-10 sm:gap-x-6 sm:gap-y-12 xl:grid-cols-3"
      : sidebarOpenDesktop
      ? "grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 sm:gap-y-12 xl:grid-cols-3 2xl:grid-cols-4"
      : "grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-4";

  return (
    <div className="ny-section min-h-screen w-full">
      <ShopHeader
        totalCatalogCount={SHOP_CATALOG.length}
        visibleCount={displayedProducts.length}
        selectedCategories={filters.categories}
        categoryCounts={engineResult.facets.categories}
        onToggleCategory={handleHeaderCategory}
      />

      <ShopToolbar
        query={filters.query}
        onQueryChange={(query) => setFilters((prev) => ({ ...prev, query }))}
        sort={filters.sort}
        onSortChange={(sort: ShopSortId) => setFilters((prev) => ({ ...prev, sort }))}
        layout={layout}
        onLayoutChange={setLayout}
        activeFilterCount={engineResult.activeFilterCount + (savedOnly ? 1 : 0)}
        sidebarOpenDesktop={sidebarOpenDesktop}
        onToggleDesktopSidebar={() => setSidebarOpenDesktop((v) => !v)}
        onOpenMobileFilters={() => setMobileFiltersOpen(true)}
        savedOnly={savedOnly}
        savedCount={savedIds.length}
        onToggleSavedOnly={() => setSavedOnly((v) => !v)}
      />

      {/* Main Split Workspace: Collapsible Desktop Filter Rail + Product Grid */}
      <div className="ny-wrap py-8 sm:py-10 lg:py-12">
        <div
          className={`grid grid-cols-1 items-start gap-8 lg:gap-10 ${
            sidebarOpenDesktop ? "lg:grid-cols-[260px_minmax(0,1fr)]" : ""
          }`}
        >
          {/* Desktop Sticky Filter Sidebar */}
          {sidebarOpenDesktop && (
            <aside
              aria-label="Shop Filters"
              className="sticky top-[calc(var(--ny-topbar-h)+82px)] hidden max-h-[calc(100svh-var(--ny-topbar-h)-104px)] overflow-y-auto pr-2 lg:block"
              data-lenis-prevent
            >
              <ShopFiltersPanel
                state={filters}
                facets={engineResult.facets}
                resultCount={displayedProducts.length}
                activeFilterCount={engineResult.activeFilterCount}
                onToggleCategory={handleToggleCategory}
                onToggleCollection={handleToggleCollection}
                onToggleSize={handleToggleSize}
                onToggleColor={handleToggleColor}
                onToggleFit={handleToggleFit}
                onPriceChange={handlePriceChange}
                onToggleStock={() =>
                  setFilters((prev) => ({ ...prev, inStockOnly: !prev.inStockOnly }))
                }
                onResetAll={handleResetAll}
              />
            </aside>
          )}

          {/* Product Results Column */}
          <div className="min-w-0">
            <ActiveFiltersBar
              state={filters}
              savedOnly={savedOnly}
              onRemoveQuery={() => setFilters((prev) => ({ ...prev, query: "" }))}
              onToggleCategory={handleToggleCategory}
              onToggleCollection={handleToggleCollection}
              onToggleSize={handleToggleSize}
              onToggleColor={handleToggleColor}
              onToggleFit={handleToggleFit}
              onResetPrice={() =>
                handlePriceChange(CATALOG_PRICE_BOUNDS.min, CATALOG_PRICE_BOUNDS.max)
              }
              onToggleStock={() =>
                setFilters((prev) => ({ ...prev, inStockOnly: !prev.inStockOnly }))
              }
              onToggleSavedOnly={() => setSavedOnly((v) => !v)}
              onResetAll={handleResetAll}
            />

            {displayedProducts.length > 0 ? (
              <div className={gridClass}>
                {displayedProducts.map((product, index) => (
                  <ShopProductCard
                    key={product.id}
                    product={product}
                    index={index}
                    layout={layout}
                    isSaved={savedIds.includes(product.id)}
                    onToggleSave={toggleSavedId}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            ) : (
              /* Smart Empty-State Recovery with Fuzzy "Did You Mean" Suggestion */
              <div className="flex flex-col items-center justify-center border border-[var(--ny-line)] bg-[var(--ny-surface)]/35 px-6 py-20 text-center">
                <p className="ny-display text-base font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]">
                  No Matching Pieces Found
                </p>
                <p className="mt-2 max-w-[38ch] text-xs text-[var(--fg-soft)]">
                  {savedOnly
                    ? "You haven't saved any matching pieces yet. Tap the heart icon on any card to bookmark it."
                    : "Try widening your filter selection or searching another colorway or silhouette."}
                </p>

                {engineResult.suggestion && (
                  <p className="mt-4 text-xs text-[var(--fg-soft)]">
                    Did you mean{" "}
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((prev) => ({
                          ...prev,
                          query: engineResult.suggestion ?? "",
                        }))
                      }
                      className="ny-ulink font-semibold text-[var(--fg-strong)]"
                    >
                      {engineResult.suggestion}
                    </button>
                    ?
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleResetAll}
                  className="ny-pill mt-6"
                >
                  <span>Reset All Filters</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile / Tablet Slide-In Filter Drawer */}
      <MobileFilterDrawer
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        state={filters}
        facets={engineResult.facets}
        resultCount={displayedProducts.length}
        activeFilterCount={engineResult.activeFilterCount}
        onToggleCategory={handleToggleCategory}
        onToggleCollection={handleToggleCollection}
        onToggleSize={handleToggleSize}
        onToggleColor={handleToggleColor}
        onToggleFit={handleToggleFit}
        onPriceChange={handlePriceChange}
        onToggleStock={() =>
          setFilters((prev) => ({ ...prev, inStockOnly: !prev.inStockOnly }))
        }
        onResetAll={handleResetAll}
      />

      {/* Slide-Over Product Quick-View & Complete-the-Fit Drawer */}
      <ProductQuickView
        product={quickViewProduct}
        isSaved={quickViewProduct ? savedIds.includes(quickViewProduct.id) : false}
        onToggleSave={toggleSavedId}
        onClose={() => setQuickViewProduct(null)}
        onSelectProduct={setQuickViewProduct}
      />
    </div>
  );
}