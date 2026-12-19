export interface CartItem {
  key: string;
  id: string;
  slug: string;
  name: string;
  colorway: string;
  size: string;
  priceKes: number;
  imageSrc?: string;
  qty: number;
}

export interface CartAddPayload {
  id: string;
  slug: string;
  name: string;
  colorway: string;
  size: string;
  priceKes: number;
  imageSrc?: string;
}

const STORAGE_KEY = "ny-bag-v1";
const EMPTY_CART: CartItem[] = [];

let cachedItems: CartItem[] = EMPTY_CART;
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function persist(next: CartItem[]) {
  cachedItems = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore private-browsing quota errors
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
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedItems = parsed;
      }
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
      const parsed = e.newValue ? JSON.parse(e.newValue) : EMPTY_CART;
      cachedItems = Array.isArray(parsed) ? parsed : EMPTY_CART;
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
  const existing = cachedItems.find((item) => item.key === key);
  if (existing) {
    persist(
      cachedItems.map((item) =>
        item.key === key ? { ...item, qty: item.qty + 1 } : item
      )
    );
  } else {
    persist([...cachedItems, { ...payload, key, qty: 1 }]);
  }
}

export function updateCartQty(key: string, delta: number): void {
  hydrateOnce();
  const next = cachedItems
    .map((item) =>
      item.key === key ? { ...item, qty: item.qty + delta } : item
    )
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