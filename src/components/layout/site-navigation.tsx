"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  StreetArrowUpRightIcon,
  StreetBagIcon,
  StreetCloseIcon,
  StreetExploreIcon,
  StreetHomeIcon,
  StreetMenuIcon,
  StreetSearchIcon,
  StreetShopIcon,
  StreetThemeIcon,
} from "@/components/icons/street-icons";
import { SHOP_CATALOG, type ShopProduct } from "@/data/catalog";
import {
  clearCart,
  getCartServerSnapshot,
  getCartSnapshot,
  removeFromCart,
  subscribeCart,
  updateCartQty,
  type CartAddPayload,
} from "@/lib/cart-store";
import { DEFAULT_FILTER_STATE, runShopEngine } from "@/lib/shop-engine";

type BottomTab = "explore" | "home" | "shop";

const DRAWER_LINKS = [
  { label: "Shop All Archive", tag: "00", href: "/shop", note: "Search, Filter & Sort Catalog" },
  { label: "Runway / Studio", tag: "01", href: "/explore", note: "Model Lookbook & Social Motion" },
  { label: "3D Showroom", tag: "02", href: "#showroom", note: "Interactive Garment Rack" },
  { label: "Nairobi Edition", tag: "03", href: "#nairobi-edition", note: "300 GSM Heavy Boxy Tees" },
  { label: "Campaign Film", tag: "04", href: "#campaign", note: "Drop 01 Motion" },
  { label: "047 Jerseys", tag: "05", href: "#jersey", note: "Jacquard Striped Kits" },
  { label: "047 Essentials", tag: "06", href: "#essentials", note: "Beanies, Caps & Totes" },
  { label: "Accessories", tag: "07", href: "#accessories", note: "3-Star Trucker Headwear" },
];

const QUICK_SEARCH_TAGS = [
  "Nairobi Edition",
  "047 Jersey",
  "Trucker Cap",
  "Beanie",
  "Canvas Tote",
];

/**
 * Self-contained Suspense wrapper prevents Next.js 16 Cache Components
 * `CLIENT_HOOK_DYNAMIC` blocking-route errors on dynamic segments like `/shop/[slug]`.
 */
export function SiteNavigation() {
  return (
    <Suspense fallback={<SiteNavigationShell />}>
      <SiteNavigationInner />
    </Suspense>
  );
}

/** Static, zero-CLS fallback matching exact header & mobile dock geometry during prerender */
function SiteNavigationShell() {
  return (
    <>
      <header className="ny-header fixed inset-x-0 top-0 z-50">
        <div className="ny-header__inner relative mx-auto grid w-full max-w-[1480px] grid-cols-[1fr_auto_1fr] items-center px-[var(--ny-gutter)]">
          <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-4 xl:gap-5">
            <span className="ny-icon-btn" aria-hidden="true">
              <StreetMenuIcon className="h-[19px] w-[19px]" />
            </span>
            <nav aria-label="Primary navigation" className="hidden items-center gap-4 lg:flex xl:gap-5">
              <Link
                href="/explore"
                className="ny-ulink text-[11px] font-medium uppercase tracking-[0.24em] opacity-75"
              >
                Explore
              </Link>
              <Link
                href="/shop"
                className="ny-ulink text-[11px] font-medium uppercase tracking-[0.24em] opacity-75"
              >
                Shop
              </Link>
            </nav>
            <span className="ny-icon-btn" aria-hidden="true">
              <StreetSearchIcon className="h-[18px] w-[18px]" />
            </span>
          </div>

          <Link href="/" aria-label="Nairobi Yetu — Home" className="ny-header__logo justify-self-center">
            <Image
              src="/logo.svg"
              alt="Nairobi Yetu"
              width={112}
              height={42}
              priority
              unoptimized
              className="ny-brand-mark h-7 w-auto object-contain sm:h-8 md:h-9"
            />
          </Link>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
            <span className="ny-icon-btn" aria-hidden="true">
              <StreetBagIcon className="h-[19px] w-[19px]" />
            </span>
            <span className="ny-icon-btn" aria-hidden="true">
              <StreetThemeIcon className="h-[18px] w-[18px]" />
            </span>
          </div>
        </div>
      </header>

      <nav aria-label="Mobile quick navigation" className="ny-bottom-nav fixed z-40 lg:hidden">
        <div className="ny-bottom-nav__bar grid grid-cols-3 items-center">
          <Link
            href="/explore"
            className="flex flex-col items-center justify-center gap-1 py-2 opacity-60"
          >
            <StreetExploreIcon className="h-[19px] w-[19px]" />
            <span className="ny-display text-[9px] font-medium uppercase tracking-[0.22em]">
              Explore
            </span>
          </Link>
          <Link
            href="/"
            className="flex flex-col items-center justify-center gap-1 py-2 opacity-60"
          >
            <StreetHomeIcon className="h-[20px] w-[20px]" />
            <span className="ny-display text-[9px] font-medium uppercase tracking-[0.22em]">
              Home
            </span>
          </Link>
          <Link
            href="/shop"
            className="flex flex-col items-center justify-center gap-1 py-2 opacity-60"
          >
            <StreetShopIcon className="h-[19px] w-[19px]" />
            <span className="ny-display text-[9px] font-medium uppercase tracking-[0.22em]">
              Shop
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
}

function SiteNavigationInner() {
  const prefersReduced = useReducedMotion();
  const pathname = usePathname() ?? "/";
  const router = useRouter();

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Instant floating "Proceed to Checkout" bar triggered on ny:cart-add
  const [justAddedItem, setJustAddedItem] = useState<CartAddPayload | null>(null);
  const [checkoutBarDismissed, setCheckoutBarDismissed] = useState(false);

  const desktopSearchWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchBarRef = useRef<HTMLFormElement | null>(null);
  const mobileSearchPanelRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const menuCloseRef = useRef<HTMLButtonElement | null>(null);
  const cartCloseRef = useRef<HTMLButtonElement | null>(null);
  const prevLockRef = useRef(false);
  const justAddedTimerRef = useRef<number | null>(null);

  const isShopRoute = pathname.startsWith("/shop");
  const isExploreRoute = pathname.startsWith("/explore");
  const isCheckoutOrTrack =
    pathname.startsWith("/checkout") || pathname.startsWith("/track-order");

  const activeTab: BottomTab = isShopRoute
    ? "shop"
    : isExploreRoute
      ? "explore"
      : "home";
  const headerElevated =
    scrolled || isShopRoute || isExploreRoute || isCheckoutOrTrack || searchOpen;

  const cartItems = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getCartServerSnapshot
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.priceKes * item.qty, 0),
    [cartItems]
  );

  const searchEngineOutput = useMemo(() => {
    const output = runShopEngine(SHOP_CATALOG, {
      ...DEFAULT_FILTER_STATE,
      query,
    });
    return {
      items: output.products.slice(0, query.trim() ? 7 : 5),
      totalCount: output.products.length,
      suggestion: output.suggestion,
    };
  }, [query]);

  // Listen to global cart events so adding any item reveals the floating Checkout Bar
  useEffect(() => {
    const onCartAdd = (e: Event) => {
      const detail = (e as CustomEvent<CartAddPayload>).detail;
      if (!detail?.id) return;
      setCheckoutBarDismissed(false);
      setJustAddedItem(detail);

      if (justAddedTimerRef.current !== null) {
        window.clearTimeout(justAddedTimerRef.current);
      }
      justAddedTimerRef.current = window.setTimeout(() => {
        setJustAddedItem(null);
        justAddedTimerRef.current = null;
      }, 4500);
    };

    const onCartOpen = () => {
      setMenuOpen(false);
      setSearchOpen(false);
      setCartOpen(true);
    };

    window.addEventListener("ny:cart-add", onCartAdd);
    window.addEventListener("ny:cart-open", onCartOpen);
    return () => {
      window.removeEventListener("ny:cart-add", onCartAdd);
      window.removeEventListener("ny:cart-open", onCartOpen);
      if (justAddedTimerRef.current !== null) {
        window.clearTimeout(justAddedTimerRef.current);
      }
    };
  }, []);

  // Lock Lenis smooth scroll only when drawer lock state transitions
  useEffect(() => {
    const locked = menuOpen || cartOpen;
    if (locked !== prevLockRef.current) {
      prevLockRef.current = locked;
      window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: locked }));
    }
    return () => {
      if (prevLockRef.current) {
        prevLockRef.current = false;
        window.dispatchEvent(new CustomEvent("ny:scroll-lock", { detail: false }));
      }
    };
  }, [menuOpen, cartOpen]);

  // Move keyboard focus into newly opened drawers
  useEffect(() => {
    if (!menuOpen) return;
    const id = window.setTimeout(() => menuCloseRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [menuOpen]);

  useEffect(() => {
    if (!cartOpen) return;
    const id = window.setTimeout(() => cartCloseRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [cartOpen]);

  // Focus active search input
  useEffect(() => {
    if (!searchOpen) return;
    const id = window.setTimeout(() => {
      const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
      (isDesktop ? desktopInputRef.current : mobileInputRef.current)?.focus();
    }, 140);
    return () => window.clearTimeout(id);
  }, [searchOpen]);

  // Lightweight header elevation listener
  useEffect(() => {
    const updateScrolled = () => {
      const next = window.scrollY > 36;
      setScrolled((prev) => (prev === next ? prev : next));
    };

    const rafId = window.requestAnimationFrame(updateScrolled);
    window.addEventListener("scroll", updateScrolled, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateScrolled);
    };
  }, []);

  // Global Escape & browser Back/Forward overlay dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSearchOpen(false);
      setMenuOpen(false);
      setCartOpen(false);
    };

    const onPopState = () => {
      setSearchOpen(false);
      setMenuOpen(false);
      setCartOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  // Scoped outside-click dismissal active only while search is open
  useEffect(() => {
    if (!searchOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const insideDesktop = desktopSearchWrapRef.current?.contains(target) ?? false;
      const insideMobileBar = mobileSearchBarRef.current?.contains(target) ?? false;
      const insideMobilePanel = mobileSearchPanelRef.current?.contains(target) ?? false;

      if (!insideDesktop && !insideMobileBar && !insideMobilePanel) {
        setSearchOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [searchOpen]);

  const toggleTheme = () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", next === "light" ? "#f2f0ea" : "#0a0a0c");
    }

    try {
      window.localStorage.setItem("ny-theme", next);
    } catch {
      // Ignore storage restrictions
    }
  };

  const navigateTo = (href: string) => {
    setMenuOpen(false);
    setCartOpen(false);
    setSearchOpen(false);

    if (href === "/") {
      if (pathname === "/") {
        window.dispatchEvent(new CustomEvent("ny:scroll-to", { detail: "#showroom" }));
      } else {
        router.push("/");
      }
      return;
    }

    if (href.startsWith("/")) {
      if (href === pathname) {
        window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
      } else {
        router.push(href);
      }
      return;
    }

    if (pathname !== "/") {
      router.push(`/${href}`);
      return;
    }

    window.dispatchEvent(new CustomEvent("ny:scroll-to", { detail: href }));
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    const target = trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop";
    navigateTo(target);
  };

  const handleClearOrCloseSearch = (isDesktop: boolean) => {
    if (query) {
      setQuery("");
      (isDesktop ? desktopInputRef.current : mobileInputRef.current)?.focus();
    } else {
      setSearchOpen(false);
    }
  };

  const buildProductSearchHref = (product: ShopProduct) => `/shop/${product.slug}`;

  const showFloatingCheckoutBar =
    cartCount > 0 &&
    !isCheckoutOrTrack &&
    !cartOpen &&
    !menuOpen &&
    !checkoutBarDismissed;

  return (
    <>
      <span className="sr-only" aria-live="polite">
        {cartCount > 0 ? `Shopping bag has ${cartCount} items` : "Shopping bag is empty"}
      </span>

      {/* ====================================================================
          TOP EDITORIAL HEADER (Mobile, Flip, Fold, iPad & Desktop)
         ==================================================================== */}
      <header
        className={`ny-header fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,color,backdrop-filter] duration-500 ${
          headerElevated ? "is-scrolled" : ""
        }`}
      >
        <div className="ny-header__inner relative mx-auto grid w-full max-w-[1480px] grid-cols-[1fr_auto_1fr] items-center px-[var(--ny-gutter)]">
          {/* LEFT CLUSTER: Menu + Search (plus Explore/Shop on Desktop) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-4 xl:gap-5">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setCartOpen(false);
                setMenuOpen(true);
              }}
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              className={`ny-icon-btn transition-opacity duration-300 ${
                searchOpen
                  ? "pointer-events-none opacity-0 lg:pointer-events-auto lg:opacity-100"
                  : "opacity-100"
              }`}
            >
              <StreetMenuIcon className="h-[19px] w-[19px]" />
            </button>

            {/* Desktop Primary Links */}
            <nav aria-label="Primary navigation" className="hidden items-center gap-4 lg:flex xl:gap-5">
              <Link
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo("/explore");
                }}
                aria-current={isExploreRoute ? "page" : undefined}
                className={`ny-ulink text-[11px] font-medium uppercase tracking-[0.24em] transition-opacity ${
                  isExploreRoute ? "opacity-100" : "opacity-75 hover:opacity-100"
                }`}
              >
                Explore
              </Link>
              <Link
                href="/shop"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo("/shop");
                }}
                aria-current={isShopRoute ? "page" : undefined}
                className={`ny-ulink text-[11px] font-medium uppercase tracking-[0.24em] transition-opacity ${
                  isShopRoute ? "opacity-100" : "opacity-75 hover:opacity-100"
                }`}
              >
                Shop
              </Link>
            </nav>

            {/* Desktop Inline Elongating Search Trigger / Bar */}
            <div ref={desktopSearchWrapRef} className="relative flex items-center">
              <motion.form
                layout={!prefersReduced}
                onSubmit={handleSearchSubmit}
                transition={
                  prefersReduced
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 360, damping: 32 }
                }
                className={`hidden items-center overflow-hidden rounded-full border transition-colors lg:flex ${
                  searchOpen
                    ? "ny-search-capsule is-open w-[200px] xl:w-[280px]"
                    : "h-10 w-10 border-transparent bg-transparent"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setCartOpen(false);
                    setSearchOpen((v) => !v);
                  }}
                  aria-label={searchOpen ? "Close search" : "Search Nairobi Yetu"}
                  aria-expanded={searchOpen}
                  className="ny-icon-btn shrink-0"
                >
                  <StreetSearchIcon className="h-[18px] w-[18px]" />
                </button>

                <AnimatePresence>
                  {searchOpen && (
                    <motion.div
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="flex min-w-0 flex-1 items-center pr-2"
                    >
                      <input
                        ref={desktopInputRef}
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search tees, 047 kits, caps..."
                        aria-label="Search Nairobi Yetu catalog"
                        className="w-full bg-transparent text-xs tracking-[0.04em] placeholder:opacity-50 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleClearOrCloseSearch(true)}
                        aria-label={query ? "Clear search" : "Close search"}
                        className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-65 transition-opacity hover:opacity-100"
                      >
                        <StreetCloseIcon className="h-3.5 w-3.5" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.form>

              {/* Mobile / Tablet Search Icon Trigger */}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setCartOpen(false);
                  setSearchOpen(true);
                }}
                aria-label="Open search"
                aria-expanded={searchOpen}
                className={`ny-icon-btn transition-opacity duration-300 lg:hidden ${
                  searchOpen ? "pointer-events-none opacity-0" : "opacity-100"
                }`}
              >
                <StreetSearchIcon className="h-[18px] w-[18px]" />
              </button>

              {/* Desktop Floating Search Results Popover */}
              <AnimatePresence>
                {searchOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    data-lenis-prevent
                    className="ny-popover absolute left-0 top-[calc(100%+12px)] hidden w-[380px] overflow-hidden rounded-2xl overscroll-contain lg:block"
                  >
                    <SearchResultsPanel
                      query={query}
                      items={searchEngineOutput.items}
                      totalCount={searchEngineOutput.totalCount}
                      suggestion={searchEngineOutput.suggestion}
                      onPickTag={(tag) => {
                        setQuery(tag);
                        desktopInputRef.current?.focus();
                      }}
                      onSelectProduct={(product) =>
                        navigateTo(buildProductSearchHref(product))
                      }
                      onViewAllInShop={() =>
                        navigateTo(
                          query.trim()
                            ? `/shop?q=${encodeURIComponent(query.trim())}`
                            : "/shop"
                        )
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* CENTER: Brand Logo */}
          <Link
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("/");
            }}
            aria-label="Nairobi Yetu — Home"
            className={`ny-header__logo justify-self-center transition-all duration-300 ${
              searchOpen
                ? "pointer-events-none scale-95 opacity-0 lg:pointer-events-auto lg:scale-100 lg:opacity-100"
                : "opacity-100"
            }`}
          >
            <Image
              src="/logo.svg"
              alt="Nairobi Yetu"
              width={112}
              height={42}
              priority
              unoptimized
              className="ny-brand-mark h-7 w-auto object-contain sm:h-8 md:h-9"
            />
          </Link>

          {/* RIGHT CLUSTER: Cart + Theme */}
          <div
            className={`flex items-center justify-end gap-1.5 transition-opacity duration-300 sm:gap-2.5 ${
              searchOpen
                ? "pointer-events-none opacity-0 lg:pointer-events-auto lg:opacity-100"
                : "opacity-100"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setSearchOpen(false);
                setCartOpen(true);
              }}
              aria-label={`Open shopping bag (${cartCount} items)`}
              aria-expanded={cartOpen}
              className="ny-icon-btn relative"
            >
              <StreetBagIcon className="h-[19px] w-[19px]" />
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={prefersReduced ? false : { scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 460, damping: 22 }}
                  className="ny-tnum absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c93b32] px-1 text-[9px] font-bold leading-none text-white"
                >
                  {cartCount > 9 ? "9+" : cartCount}
                </motion.span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Obsidian dark or Raw Bone light theme"
              className="ny-icon-btn"
            >
              <StreetThemeIcon className="h-[18px] w-[18px]" />
            </button>
          </div>

          {/* MOBILE / TABLET SEAMLESS ELONGATING SEARCH BAR OVERLAY */}
          <AnimatePresence>
            {searchOpen && (
              <motion.form
                ref={mobileSearchBarRef}
                onSubmit={handleSearchSubmit}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scaleX: 0.22 }}
                animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scaleX: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scaleX: 0.22 }}
                transition={
                  prefersReduced
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 360, damping: 32 }
                }
                style={{ transformOrigin: "14% 50%" }}
                className="ny-search-capsule is-open absolute inset-x-[var(--ny-gutter)] top-1/2 z-20 flex h-10 -translate-y-1/2 items-center gap-2 rounded-full px-3 lg:hidden"
              >
                <StreetSearchIcon className="h-4 w-4 shrink-0 opacity-75" />
                <input
                  ref={mobileInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tees, 047 kits, caps..."
                  aria-label="Search Nairobi Yetu catalog"
                  className="min-w-0 flex-1 bg-transparent text-xs tracking-[0.04em] placeholder:opacity-55 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() => handleClearOrCloseSearch(false)}
                  aria-label={query ? "Clear search" : "Close search"}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full opacity-75 active:scale-95"
                >
                  <StreetCloseIcon className="h-3.5 w-3.5" />
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Mobile / Tablet Live Search Results Dropdown */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              ref={mobileSearchPanelRef}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              data-lenis-prevent
              className="ny-popover mx-[var(--ny-gutter)] mt-2 overflow-hidden rounded-2xl overscroll-contain lg:hidden"
            >
              <SearchResultsPanel
                query={query}
                items={searchEngineOutput.items}
                totalCount={searchEngineOutput.totalCount}
                suggestion={searchEngineOutput.suggestion}
                onPickTag={(tag) => {
                  setQuery(tag);
                  mobileInputRef.current?.focus();
                }}
                onSelectProduct={(product) =>
                  navigateTo(buildProductSearchHref(product))
                }
                onViewAllInShop={() =>
                  navigateTo(
                    query.trim()
                      ? `/shop?q=${encodeURIComponent(query.trim())}`
                      : "/shop"
                  )
                }
              />
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ====================================================================
          INSTANT FLOATING "PROCEED TO CHECKOUT" BAR (Appears when bag has items)
         ==================================================================== */}
      <AnimatePresence>
        {showFloatingCheckoutBar && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--ny-bottom-nav-offset)+6px)] z-40 flex justify-center lg:inset-x-auto lg:bottom-6 lg:right-6"
          >
            <div className="ny-popover pointer-events-auto flex w-full max-w-[420px] items-center justify-between gap-2.5 rounded-full py-1.5 pl-2.5 pr-1.5 sm:gap-3 lg:w-auto lg:max-w-none">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="flex min-w-0 items-center gap-2.5 text-left"
                aria-label="Review shopping bag"
              >
                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--ny-surface)]">
                  {justAddedItem?.imageSrc ? (
                    <Image
                      src={justAddedItem.imageSrc}
                      alt={justAddedItem.name}
                      fill
                      sizes="32px"
                      className="object-cover"
                    />
                  ) : (
                    <StreetBagIcon className="h-4 w-4 text-[var(--fg-strong)]" />
                  )}
                </span>
                <div className="min-w-0 pr-1">
                  <p className="truncate text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--fg-soft)]">
                    {justAddedItem
                      ? `Added · Size ${justAddedItem.size}`
                      : `Bag · ${cartCount} ${cartCount === 1 ? "Piece" : "Pieces"}`}
                  </p>
                  <p className="ny-tnum truncate text-xs font-semibold text-[var(--fg-strong)]">
                    KES {cartSubtotal.toLocaleString("en-KE")}
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <Link
                  href="/checkout"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo("/checkout");
                  }}
                  className="ny-pill min-h-[34px] px-3.5 text-[10px]"
                >
                  <span>Checkout</span>
                  <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setCheckoutBarDismissed(true)}
                  aria-label="Hide checkout shortcut"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--fg-subtle)] transition-colors hover:text-[var(--fg-strong)]"
                >
                  <StreetCloseIcon className="h-3 w-3" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          MOBILE / FLIP / FOLD / IPAD ERGONOMIC BOTTOM NAV (Explore · Home · Shop)
         ==================================================================== */}
      <nav
        aria-label="Mobile quick navigation"
        className="ny-bottom-nav fixed z-40 lg:hidden"
      >
        <div className="ny-bottom-nav__bar grid grid-cols-3 items-center">
          <BottomNavLink
            label="Explore"
            href="/explore"
            active={activeTab === "explore"}
            prefersReduced={Boolean(prefersReduced)}
            onClick={() => navigateTo("/explore")}
            icon={<StreetExploreIcon className="h-[19px] w-[19px]" />}
          />
          <BottomNavLink
            label="Home"
            href="/"
            active={activeTab === "home"}
            prefersReduced={Boolean(prefersReduced)}
            onClick={() => navigateTo("/")}
            icon={<StreetHomeIcon className="h-[20px] w-[20px]" />}
          />
          <BottomNavLink
            label="Shop"
            href="/shop"
            active={activeTab === "shop"}
            prefersReduced={Boolean(prefersReduced)}
            onClick={() => navigateTo("/shop")}
            icon={<StreetShopIcon className="h-[19px] w-[19px]" />}
          />
        </div>
      </nav>

      {/* ====================================================================
          LEFT SLIDE-IN MENU DRAWER (Secondary Links & Flagship Info)
         ==================================================================== */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Nairobi Yetu Navigation Drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.45,
                ease: [0.16, 1, 0.3, 1],
              }}
              data-lenis-prevent
              className="ny-drawer fixed inset-y-0 left-0 z-[80] flex w-[min(88vw,400px)] flex-col justify-between overflow-y-auto overscroll-contain px-6 pb-[calc(24px+var(--ny-safe-bottom))] pt-[calc(20px+var(--ny-safe-top))]"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-5">
                  <div className="flex items-center gap-3">
                    <Image
                      src="/logo.svg"
                      alt="Nairobi Yetu"
                      width={88}
                      height={34}
                      unoptimized
                      className="ny-brand-mark h-7 w-auto object-contain"
                    />
                    <span className="text-[10px] uppercase tracking-[0.26em] text-[var(--fg-soft)]">
                      047 · Archive
                    </span>
                  </div>

                  <button
                    ref={menuCloseRef}
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close navigation drawer"
                    className="ny-icon-btn"
                  >
                    <StreetCloseIcon className="h-[18px] w-[18px]" />
                  </button>
                </div>

                <ul className="mt-4 divide-y divide-[var(--ny-line)]">
                  {DRAWER_LINKS.map((item, idx) => {
                    const isCurrent =
                      (item.href === "/shop" && isShopRoute) ||
                      (item.href === "/explore" && isExploreRoute);
                    return (
                      <motion.li
                        key={item.href}
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -14 }}
                        animate={prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                        transition={{
                          duration: prefersReduced ? 0.15 : 0.38,
                          delay: prefersReduced ? 0 : 0.05 + idx * 0.03,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => navigateTo(item.href)}
                          aria-current={isCurrent ? "page" : undefined}
                          className="group flex w-full items-center justify-between py-3.5 text-left"
                        >
                          <div className="flex items-baseline gap-3.5">
                            <span className="ny-tnum text-[10px] tracking-[0.2em] text-[var(--fg-subtle)]">
                              {item.tag}
                            </span>
                            <div>
                              <span className="ny-display block text-base font-medium uppercase tracking-[0.08em] text-[var(--fg-strong)] transition-transform duration-300 group-hover:translate-x-1 sm:text-lg">
                                {item.label}
                              </span>
                              <span className="mt-0.5 block text-[10px] uppercase tracking-[0.18em] text-[var(--fg-soft)]">
                                {item.note}
                              </span>
                            </div>
                          </div>
                          <StreetArrowUpRightIcon className="h-4 w-4 text-[var(--fg-soft)] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--fg-strong)]" />
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>

              {/* Drawer Footer Utility Block */}
              <div className="mt-8 border-t border-[var(--ny-line)] pt-5">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[var(--fg)]">
                  <a
                    href="https://instagram.com/nairobiyetu_brand"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ny-ulink opacity-80 hover:opacity-100"
                  >
                    @nairobiyetu_brand
                  </a>
                  <a
                    href="tel:+254704372003"
                    className="ny-tnum ny-ulink opacity-80 hover:opacity-100"
                  >
                    0704 372 003
                  </a>
                </div>
                <p className="mt-3 text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)]">
                  Nairobi, Kenya · Same-Day CBD &amp; Worldwide Dispatch
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ====================================================================
          RIGHT SLIDE-IN SHOPPING BAG DRAWER (Synced with Checkout)
         ==================================================================== */}
      <AnimatePresence>
        {cartOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setCartOpen(false)}
              className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Shopping Bag"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.45,
                ease: [0.16, 1, 0.3, 1],
              }}
              data-lenis-prevent
              className="ny-drawer ny-drawer--right fixed inset-y-0 right-0 z-[80] flex w-[min(92vw,420px)] flex-col overscroll-contain px-6 pb-[calc(24px+var(--ny-safe-bottom))] pt-[calc(20px+var(--ny-safe-top))]"
            >
              <div className="flex items-center justify-between border-b border-[var(--ny-line)] pb-5">
                <div className="flex items-center gap-2.5">
                  <StreetBagIcon className="h-[18px] w-[18px]" />
                  <h2 className="ny-display text-sm font-medium uppercase tracking-[0.26em] text-[var(--fg-strong)]">
                    Your Bag ({cartCount})
                  </h2>
                </div>
                <button
                  ref={cartCloseRef}
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close shopping bag"
                  className="ny-icon-btn"
                >
                  <StreetCloseIcon className="h-[18px] w-[18px]" />
                </button>
              </div>

              {cartItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
                  <StreetBagIcon className="h-10 w-10 text-[var(--fg-subtle)] opacity-45" />
                  <p className="ny-display text-sm uppercase tracking-[0.2em] text-[var(--fg-strong)]">
                    Your bag is empty
                  </p>
                  <p className="max-w-[26ch] text-xs text-[var(--fg-soft)]">
                    Use Quick Add on any Nairobi Edition tee, 047 Jersey, Trucker Cap, or Tote to build your fit.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo("/shop")}
                    className="ny-pill mt-2"
                  >
                    <span>Shop 047 Archive</span>
                    <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <ul className="flex-1 divide-y divide-[var(--ny-line)] overflow-y-auto overscroll-contain py-3">
                    {cartItems.map((item) => {
                      const itemHref = item.slug ? `/shop/${item.slug}` : "/shop";
                      return (
                        <li key={item.key} className="flex gap-3.5 py-4">
                          <Link
                            href={itemHref}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateTo(itemHref);
                            }}
                            className="relative h-20 w-16 shrink-0 overflow-hidden bg-[var(--ny-surface)]"
                          >
                            {item.imageSrc ? (
                              <Image
                                src={item.imageSrc}
                                alt={item.name}
                                fill
                                sizes="64px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <Image
                                  src="/logo.svg"
                                  alt=""
                                  width={40}
                                  height={16}
                                  unoptimized
                                  aria-hidden="true"
                                  className="ny-brand-mark h-5 w-auto opacity-30"
                                />
                              </div>
                            )}
                          </Link>

                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <Link
                                  href={itemHref}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigateTo(itemHref);
                                  }}
                                  className="ny-display block truncate text-xs font-medium uppercase tracking-[0.06em] text-[var(--fg-strong)] hover:underline"
                                >
                                  {item.name}
                                </Link>
                                <p className="mt-0.5 truncate text-[11px] text-[var(--fg-soft)]">
                                  {item.colorway} · Size {item.size}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.key)}
                                aria-label={`Remove ${item.name}`}
                                className="p-1.5 text-[var(--fg-subtle)] transition-colors hover:text-[var(--fg-strong)]"
                              >
                                <StreetCloseIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between pt-2">
                              <div className="inline-flex items-center border border-[var(--ny-line-strong)]">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.key, -1)}
                                  aria-label="Decrease quantity"
                                  className="flex h-8 w-8 items-center justify-center text-xs transition-colors hover:bg-[var(--ny-surface)] sm:h-7 sm:w-7"
                                >
                                  −
                                </button>
                                <span className="ny-tnum px-2.5 text-[11px]">
                                  {item.qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.key, 1)}
                                  aria-label="Increase quantity"
                                  className="flex h-8 w-8 items-center justify-center text-xs transition-colors hover:bg-[var(--ny-surface)] sm:h-7 sm:w-7"
                                >
                                  +
                                </button>
                              </div>

                              <span className="ny-tnum text-xs font-medium text-[var(--fg-strong)]">
                                KES {(item.priceKes * item.qty).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="border-t border-[var(--ny-line)] pt-4">
                    <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em]">
                      <span className="text-[var(--fg-soft)]">Subtotal</span>
                      <span className="ny-tnum text-sm font-semibold text-[var(--fg-strong)]">
                        KES {cartSubtotal.toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--fg-subtle)]">
                      M-Pesa, Card &amp; Apple Pay · Worldwide shipping calculated at checkout
                    </p>

                    <div className="mt-4 flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={() => navigateTo("/checkout")}
                        className="ny-pill w-full py-3"
                      >
                        <span>Proceed to Checkout</span>
                        <StreetArrowUpRightIcon className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={clearCart}
                        className="py-1.5 text-[10px] uppercase tracking-[0.22em] text-[var(--fg-subtle)] transition-colors hover:text-[var(--fg-strong)]"
                      >
                        Clear Bag
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

interface BottomNavLinkProps {
  label: string;
  href: string;
  active: boolean;
  prefersReduced: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}

function BottomNavLink({
  label,
  href,
  active,
  prefersReduced,
  icon,
  onClick,
}: BottomNavLinkProps) {
  return (
    <Link
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center justify-center gap-1 py-2 transition-opacity ${
        active ? "opacity-100" : "opacity-55 hover:opacity-85"
      }`}
    >
      {active && (
        <motion.span
          layoutId="ny-bottom-tab-indicator"
          transition={
            prefersReduced
              ? { duration: 0.15 }
              : { type: "spring", stiffness: 420, damping: 34 }
          }
          className="absolute inset-x-3 inset-y-1 -z-10 rounded-full bg-current opacity-[0.09]"
        />
      )}
      {icon}
      <span className="ny-display text-[9px] font-medium uppercase tracking-[0.22em]">
        {label}
      </span>
    </Link>
  );
}

interface SearchResultsPanelProps {
  query: string;
  items: ShopProduct[];
  totalCount: number;
  suggestion: string | null;
  onPickTag: (tag: string) => void;
  onSelectProduct: (product: ShopProduct) => void;
  onViewAllInShop: () => void;
}

function SearchResultsPanel({
  query,
  items,
  totalCount,
  suggestion,
  onPickTag,
  onSelectProduct,
  onViewAllInShop,
}: SearchResultsPanelProps) {
  const trimmed = query.trim();

  return (
    <div className="max-h-[62svh] overflow-y-auto overscroll-contain p-3.5">
      {!trimmed && (
        <div className="mb-3 border-b border-[var(--ny-line)] pb-3">
          <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
            Trending Drops
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SEARCH_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onPickTag(tag)}
                className="rounded-full border border-[var(--ny-line-strong)] px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-soft)] transition hover:border-[var(--fg-strong)] hover:text-[var(--fg-strong)]"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <p className="text-[9px] uppercase tracking-[0.24em] text-[var(--fg-subtle)]">
          {trimmed ? `${totalCount} Matching Pieces` : "Featured Archive"}
        </p>
        <button
          type="button"
          onClick={onViewAllInShop}
          className="ny-ulink inline-flex items-center gap-1 text-[9px] font-medium uppercase tracking-[0.2em] text-[var(--fg-strong)]"
        >
          <span>{trimmed ? "Filter in Shop" : "Open Shop"}</span>
          <StreetArrowUpRightIcon className="h-3 w-3" />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--fg-soft)]">
          <p>No pieces matched &ldquo;{trimmed}&rdquo;.</p>
          {suggestion && (
            <p className="mt-2">
              Did you mean{" "}
              <button
                type="button"
                onClick={() => onPickTag(suggestion)}
                className="ny-ulink font-semibold text-[var(--fg-strong)]"
              >
                {suggestion}
              </button>
              ?
            </p>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ny-line)]">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelectProduct(item)}
                className="group flex w-full items-center gap-3 py-2.5 text-left transition-opacity hover:opacity-100"
              >
                <div className="relative h-12 w-10 shrink-0 overflow-hidden bg-[var(--ny-surface)]">
                  <Image
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    fill
                    sizes="40px"
                    style={{ objectPosition: item.objectPosition }}
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="ny-display truncate text-xs font-medium tracking-[0.04em] text-[var(--fg-strong)]">
                    {item.name}
                  </p>
                  <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[var(--fg-soft)]">
                    {item.categoryLabel} · {item.colorway}
                  </p>
                </div>
                <span className="ny-tnum shrink-0 text-[11px] font-medium text-[var(--fg)]">
                  KES {item.priceKes.toLocaleString()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}