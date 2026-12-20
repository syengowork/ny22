export interface CartItem {
  key: string;
  id: string;
  variantId?: string;
  slug: string;
  name: string;
  colorway: string;
  size: string;
  priceKes: number;
  weightGrams: number;
  imageSrc?: string;
  qty: number;
  maxStock?: number;
}

export interface CartAddPayload {
  id: string;
  variantId?: string;
  slug: string;
  name: string;
  colorway: string;
  size: string;
  priceKes: number;
  weightGrams?: number;
  imageSrc?: string;
  maxStock?: number;
}

export interface LiveVariantSync {
  productId: string;
  size: string;
  variantId: string;
  priceKes: number;
  weightGrams: number;
  maxStock: number;
}

const STORAGE_KEY = "ny-bag-v1";
const EMPTY_CART: CartItem[] = [];

let cachedItems: CartItem[] = EMPTY_CART;
let initialized = false;
const listeners = new Set<() => void>();

function defaultWeightForItem(name: string): number {
  const lower = name.toLowerCase();
  if (lower.includes("jersey") || lower.includes("kit")) return 260;
  if (lower.includes("cap") || lower.includes("hat") || lower.includes("beanie")) return 160;
  if (lower.includes("tote") || lower.includes("bag")) return 330;
  return 360;
}

function normalizeParsedItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return EMPTY_CART;
  return raw
    .filter((item): item is CartItem => Boolean(item && typeof item === "object" && "id" in item))
    .map((item) => ({
      ...item,
      weightGrams: item.weightGrams || defaultWeightForItem(item.name || ""),
      qty: Math.max(1, Math.min(item.maxStock ?? 25, Number(item.qty) || 1)),
    }));
}

function emit() {
  for (const listener of listeners) listener();
}

function persist(next: CartItem[]) {
  cachedItems = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore private browsing quota limits
    }
  }
  emit();
}

function hydrateOnce() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      cachedItems = normalizeParsedItems(JSON.parse(raw));
    }
  } catch {
    cachedItems = EMPTY_CART;
  }

  window.addEventListener("ny:cart-add", (e: Event) => {
    const detail = (e as CustomEvent<CartAddPayload>).detail;
    if (!detail || !detail.id) return;
    addToCart(detail);
  });

  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    try {
      cachedItems = e.newValue ? normalizeParsedItems(JSON.parse(e.newValue)) : EMPTY_CART;
      emit();
    } catch {
      cachedItems = EMPTY_CART;
      emit();
    }
  });
}

export function subscribeCart(listener: () => void): () => void {
  hydrateOnce();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCartSnapshot(): CartItem[] {
  hydrateOnce();
  return cachedItems;
}

export function getCartServerSnapshot(): CartItem[] {
  return EMPTY_CART;
}

export function addToCart(payload: CartAddPayload): void {
  hydrateOnce();
  const key = `${payload.id}::${payload.size}`;
  const weightGrams = payload.weightGrams ?? defaultWeightForItem(payload.name);
  const existing = cachedItems.find((item) => item.key === key);

  if (existing) {
    const cap = payload.maxStock ?? existing.maxStock ?? 25;
    persist(
      cachedItems.map((item) =>
        item.key === key
          ? {
              ...item,
              variantId: payload.variantId ?? item.variantId,
              priceKes: payload.priceKes ?? item.priceKes,
              weightGrams,
              imageSrc: payload.imageSrc ?? item.imageSrc,
              maxStock: payload.maxStock ?? item.maxStock,
              qty: Math.min(cap, item.qty + 1),
            }
          : item
      )
    );
  } else {
    persist([...cachedItems, { ...payload, key, weightGrams, qty: 1 }]);
  }
}

export function updateCartQty(key: string, delta: number): void {
  hydrateOnce();
  const next = cachedItems
    .map((item) => {
      if (item.key !== key) return item;
      const cap = item.maxStock ?? 25;
      return { ...item, qty: Math.min(cap, item.qty + delta) };
    })
    .filter((item) => item.qty > 0);
  persist(next);
}

export function removeFromCart(key: string): void {
  hydrateOnce();
  persist(cachedItems.filter((item) => item.key !== key));
}

export function clearCart(): void {
  hydrateOnce();
  persist(EMPTY_CART);
}

/** Reconciles client cart against live Supabase prices & inventory */
export function syncCartWithLiveStock(updates: LiveVariantSync[]): boolean {
  hydrateOnce();
  let changed = false;

  const next = cachedItems
    .map((item) => {
      const fresh = updates.find(
        (u) => u.productId === item.id && u.size === item.size
      );
      if (!fresh) return item;

      const clampedQty = Math.min(item.qty, fresh.maxStock);
      if (
        item.variantId !== fresh.variantId ||
        item.priceKes !== fresh.priceKes ||
        item.weightGrams !== fresh.weightGrams ||
        item.maxStock !== fresh.maxStock ||
        item.qty !== clampedQty
      ) {
        changed = true;
      }

      return {
        ...item,
        variantId: fresh.variantId,
        priceKes: fresh.priceKes,
        weightGrams: fresh.weightGrams,
        maxStock: fresh.maxStock,
        qty: clampedQty,
      };
    })
    .filter((item) => item.qty > 0);

  if (changed || next.length !== cachedItems.length) {
    persist(next);
    return true;
  }
  return false;
}