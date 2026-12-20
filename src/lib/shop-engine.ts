import {
  SHOP_CATALOG,
  type ShopCategoryId,
  type ShopCollectionId,
  type ShopColorFamily,
  type ShopFit,
  type ShopProduct,
} from "@/data/catalog";

export type ShopSortId =
  | "featured"
  | "newest"
  | "bestselling"
  | "price-asc"
  | "price-desc"
  | "name-asc";

export type ShopLayoutMode = "grid-4" | "grid-3" | "list";

export interface ShopFilterState {
  query: string;
  categories: ShopCategoryId[];
  collections: ShopCollectionId[];
  sizes: string[];
  colors: ShopColorFamily[];
  fits: ShopFit[];
  priceMin: number;
  priceMax: number;
  inStockOnly: boolean;
  sort: ShopSortId;
}

export const CATALOG_PRICE_BOUNDS = {
  min: Math.min(...SHOP_CATALOG.map((p) => p.priceKes)),
  max: Math.max(...SHOP_CATALOG.map((p) => p.priceKes)),
};

export const DEFAULT_FILTER_STATE: ShopFilterState = {
  query: "",
  categories: [],
  collections: [],
  sizes: [],
  colors: [],
  fits: [],
  priceMin: CATALOG_PRICE_BOUNDS.min,
  priceMax: CATALOG_PRICE_BOUNDS.max,
  inStockOnly: false,
  sort: "featured",
};

export const SORT_OPTIONS: { id: ShopSortId; label: string }[] = [
  { id: "featured", label: "Featured" },
  { id: "newest", label: "Newest Drops" },
  { id: "bestselling", label: "Most Popular" },
  { id: "price-asc", label: "Price: Low to High" },
  { id: "price-desc", label: "Price: High to Low" },
  { id: "name-asc", label: "Alphabetical (A–Z)" },
];

// Domain-specific streetwear synonym graph so natural shopper phrasing always finds matches
const SYNONYM_MAP: Record<string, string[]> = {
  tee: ["tshirt", "t-shirt", "shirt", "top", "boxy"],
  tshirt: ["tee", "t-shirt", "shirt"],
  "t-shirt": ["tee", "tshirt", "shirt"],
  shirt: ["tee", "tshirt", "jersey"],
  jersey: ["kit", "047", "football", "striped"],
  kit: ["jersey", "047", "football"],
  cap: ["hat", "trucker", "headwear"],
  hat: ["cap", "trucker", "beanie", "headwear"],
  trucker: ["cap", "hat", "headwear"],
  beanie: ["knit", "hat", "headwear"],
  bag: ["tote", "canvas", "carry"],
  tote: ["bag", "canvas", "carry"],
  black: ["obsidian", "charcoal", "dark"],
  obsidian: ["black", "charcoal"],
  white: ["optic", "cream"],
  red: ["crimson", "maroon", "burgundy"],
  crimson: ["red", "maroon"],
  maroon: ["red", "crimson"],
  yellow: ["gold", "savannah"],
  gold: ["yellow", "savannah"],
  pink: ["blush", "magenta", "neon"],
  blue: ["cobalt", "sky", "indigo", "royal"],
  gta: ["nairobi", "edition", "auto"],
};

/** Damerau-Levenshtein distance with fast early exit for typo-tolerant search */
function editDistance(a: string, b: string, maxDist = 2): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: la + 1 }, () =>
    new Array<number>(lb + 1).fill(0)
  );
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[la][lb];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

function expandToken(token: string): string[] {
  const extras = SYNONYM_MAP[token];
  return extras ? [token, ...extras] : [token];
}

/** Weighted multi-field relevance scorer (0 = no match, > 0 = relevance score) */
export function scoreProductQuery(product: ShopProduct, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 1;

  const skuLower = product.sku.toLowerCase();
  const nameLower = product.name.toLowerCase();
  const colorLower = product.colorway.toLowerCase();
  const catLower = product.categoryLabel.toLowerCase();
  const colLower = product.collectionLabel.toLowerCase();
  const haystack = [
    nameLower,
    product.subtitle.toLowerCase(),
    colorLower,
    product.colorFamily.toLowerCase(),
    catLower,
    colLower,
    product.fabricSpec.toLowerCase(),
    product.fit.toLowerCase(),
    skuLower,
    product.badge?.toLowerCase() ?? "",
    ...product.tags,
  ].join(" ");

  const haystackWords = Array.from(new Set(tokenize(haystack)));
  const queryTokens = tokenize(q);
  if (queryTokens.length === 0) return 1;

  let score = 0;
  if (skuLower === q) score += 140;
  if (nameLower.includes(q)) score += 90;
  if (colorLower.includes(q)) score += 60;

  let matchedCount = 0;

  for (const token of queryTokens) {
    const candidates = expandToken(token);
    let tokenBest = 0;

    for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
      const cand = candidates[cIdx];
      const isDirect = cIdx === 0;
      const mult = isDirect ? 1 : 0.72;

      if (nameLower.includes(cand)) {
        tokenBest = Math.max(tokenBest, 42 * mult);
      } else if (colorLower.includes(cand) || catLower.includes(cand) || colLower.includes(cand)) {
        tokenBest = Math.max(tokenBest, 34 * mult);
      } else if (haystack.includes(cand)) {
        tokenBest = Math.max(tokenBest, 24 * mult);
      } else if (isDirect && cand.length >= 4) {
        // Fuzzy typo tolerance (edit distance <= 1 for 4-5 chars, <= 2 for 6+ chars)
        const maxD = cand.length >= 6 ? 2 : 1;
        for (const w of haystackWords) {
          if (w.length < 3) continue;
          const d = editDistance(cand, w, maxD);
          if (d <= maxD) {
            tokenBest = Math.max(tokenBest, d === 1 ? 18 : 11);
            break;
          }
        }
      }
    }

    if (tokenBest > 0) {
      matchedCount++;
      score += tokenBest;
    }
  }

  // Require all query tokens to match (strict AND semantics for precise filtering)
  if (matchedCount < queryTokens.length) return 0;
  return score;
}

/** Suggest closest catalog term when a search yields zero hits */
export function findSearchSuggestion(rawQuery: string): string | null {
  const tokens = tokenize(rawQuery);
  if (tokens.length === 0) return null;

  const vocab = [
    "Nairobi Edition",
    "047 Jersey",
    "Trucker Cap",
    "Canvas Tote",
    "Beanie",
    "Washed Black",
    "Optic White",
    "Crimson",
    "Royal Indigo",
    "Savannah Gold",
    "Neon Pink",
    "Skyline",
  ];

  const q = rawQuery.trim().toLowerCase();
  let bestTerm: string | null = null;
  let bestDist = Infinity;

  for (const term of vocab) {
    const lower = term.toLowerCase();
    const dFull = editDistance(q, lower, 3);
    if (dFull < bestDist) {
      bestDist = dFull;
      bestTerm = term;
    }
    for (const part of tokenize(lower)) {
      for (const qt of tokens) {
        const dPart = editDistance(qt, part, 2);
        if (dPart < bestDist) {
          bestDist = dPart;
          bestTerm = term;
        }
      }
    }
  }

  return bestDist <= 3 ? bestTerm : null;
}

type FacetSkipKey =
  | "categories"
  | "collections"
  | "sizes"
  | "colors"
  | "fits"
  | "price"
  | "inStockOnly"
  | null;

function matchesFilters(
  product: ShopProduct,
  state: ShopFilterState,
  skip: FacetSkipKey = null
): boolean {
  if (state.query.trim() && scoreProductQuery(product, state.query) <= 0) {
    return false;
  }
  if (skip !== "categories" && state.categories.length > 0 && !state.categories.includes(product.category)) {
    return false;
  }
  if (skip !== "collections" && state.collections.length > 0 && !state.collections.includes(product.collection)) {
    return false;
  }
  if (skip !== "sizes" && state.sizes.length > 0) {
    const hasAnySize = state.sizes.some((s) => product.inStockSizes.includes(s));
    if (!hasAnySize) return false;
  }
  if (skip !== "colors" && state.colors.length > 0 && !state.colors.includes(product.colorFamily)) {
    return false;
  }
  if (skip !== "fits" && state.fits.length > 0 && !state.fits.includes(product.fit)) {
    return false;
  }
  if (skip !== "price" && (product.priceKes < state.priceMin || product.priceKes > state.priceMax)) {
    return false;
  }
  if (skip !== "inStockOnly" && state.inStockOnly && product.inStockSizes.length === 0) {
    return false;
  }
  return true;
}

export interface FacetCounts {
  categories: Record<ShopCategoryId, number>;
  collections: Record<ShopCollectionId, number>;
  sizes: Record<string, number>;
  colors: Record<ShopColorFamily, number>;
  fits: Record<ShopFit, number>;
}

export interface ShopQueryResult {
  products: ShopProduct[];
  facets: FacetCounts;
  suggestion: string | null;
  activeFilterCount: number;
}

/** Runs search + disjunctive faceted counting + multi-criteria sorting in one pure pass */
export function runShopEngine(
  catalog: ShopProduct[],
  state: ShopFilterState
): ShopQueryResult {
  const scored: { product: ShopProduct; score: number }[] = [];

  for (const product of catalog) {
    if (!matchesFilters(product, state, null)) continue;
    const relevance = state.query.trim() ? scoreProductQuery(product, state.query) : 0;
    scored.push({ product, score: relevance });
  }

  scored.sort((a, b) => {
    switch (state.sort) {
      case "price-asc":
        return a.product.priceKes - b.product.priceKes || b.product.popularityScore - a.product.popularityScore;
      case "price-desc":
        return b.product.priceKes - a.product.priceKes || b.product.popularityScore - a.product.popularityScore;
      case "newest":
        return b.product.releaseDate.localeCompare(a.product.releaseDate) || b.product.popularityScore - a.product.popularityScore;
      case "bestselling":
        return b.product.popularityScore - a.product.popularityScore;
      case "name-asc":
        return a.product.name.localeCompare(b.product.name) || a.product.colorway.localeCompare(b.product.colorway);
      case "featured":
      default: {
        // When searching, prioritize query relevance first, then editorial popularity
        if (state.query.trim() && b.score !== a.score) {
          return b.score - a.score;
        }
        return b.product.popularityScore - a.product.popularityScore;
      }
    }
  });

  // Disjunctive cross-facet counts (count options while relaxing only that facet's own filter)
  const facets: FacetCounts = {
    categories: { tees: 0, jerseys: 0, headwear: 0, bags: 0 },
    collections: { "nairobi-edition": 0, "047-kits": 0, "047-essentials": 0 },
    sizes: { S: 0, M: 0, L: 0, XL: 0, OS: 0 },
    colors: { Black: 0, White: 0, Red: 0, Blue: 0, Gold: 0, Pink: 0, Cream: 0 },
    fits: { "Boxy Oversized": 0, "Athletic Raglan": 0, Structured: 0, "Everyday Carry": 0 },
  };

  for (const p of catalog) {
    if (matchesFilters(p, state, "categories")) facets.categories[p.category]++;
    if (matchesFilters(p, state, "collections")) facets.collections[p.collection]++;
    if (matchesFilters(p, state, "sizes")) {
      for (const s of p.inStockSizes) {
        if (s in facets.sizes) facets.sizes[s]++;
      }
    }
    if (matchesFilters(p, state, "colors")) facets.colors[p.colorFamily]++;
    if (matchesFilters(p, state, "fits")) facets.fits[p.fit]++;
  }

  const priceModified =
    state.priceMin > CATALOG_PRICE_BOUNDS.min || state.priceMax < CATALOG_PRICE_BOUNDS.max;

  const activeFilterCount =
    state.categories.length +
    state.collections.length +
    state.sizes.length +
    state.colors.length +
    state.fits.length +
    (priceModified ? 1 : 0) +
    (state.inStockOnly ? 1 : 0);

  const products = scored.map((entry) => entry.product);
  const suggestion =
    products.length === 0 && state.query.trim()
      ? findSearchSuggestion(state.query)
      : null;

  return { products, facets, suggestion, activeFilterCount };
}

/** Content-based "Complete the 047 Fit" recommendation algorithm */
export function getCompleteTheFit(
  target: ShopProduct,
  catalog: ShopProduct[],
  limit = 3
): ShopProduct[] {
  return catalog
    .filter((p) => p.id !== target.id)
    .map((candidate) => {
      let score = 0;
      // Prefer complementary categories (e.g., pair a tee/jersey with headwear or a tote)
      if (candidate.category !== target.category) score += 32;
      if (
        (target.category === "tees" || target.category === "jerseys") &&
        (candidate.category === "headwear" || candidate.category === "bags")
      ) {
        score += 18;
      }
      // Color harmony bonus
      if (candidate.colorFamily === target.colorFamily) score += 22;
      if (candidate.colorFamily === "Black" || candidate.colorFamily === "White") score += 8;
      // Same capsule cohesion bonus
      if (candidate.collection === target.collection) score += 12;
      score += candidate.popularityScore * 0.15;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.candidate);
}

/** Parse URLSearchParams into validated ShopFilterState */
export function parseShopSearchParams(params: URLSearchParams): ShopFilterState {
  const splitList = (key: string) =>
    (params.get(key) ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

  const validCats = new Set<ShopCategoryId>(["tees", "jerseys", "headwear", "bags"]);
  const validCols = new Set<ShopCollectionId>(["nairobi-edition", "047-kits", "047-essentials"]);
  const validColors = new Set<ShopColorFamily>(["Black", "White", "Red", "Blue", "Gold", "Pink", "Cream"]);
  const validFits = new Set<ShopFit>(["Boxy Oversized", "Athletic Raglan", "Structured", "Everyday Carry"]);
  const validSorts = new Set<ShopSortId>(["featured", "newest", "bestselling", "price-asc", "price-desc", "name-asc"]);

  const rawMin = Number(params.get("min"));
  const rawMax = Number(params.get("max"));
  const sortParam = params.get("sort") as ShopSortId | null;

  return {
    query: params.get("q") ?? "",
    categories: splitList("cat").filter((v): v is ShopCategoryId => validCats.has(v as ShopCategoryId)),
    collections: splitList("col").filter((v): v is ShopCollectionId => validCols.has(v as ShopCollectionId)),
    sizes: splitList("size"),
    colors: splitList("color").filter((v): v is ShopColorFamily => validColors.has(v as ShopColorFamily)),
    fits: splitList("fit").filter((v): v is ShopFit => validFits.has(v as ShopFit)),
    priceMin: Number.isFinite(rawMin) && rawMin >= CATALOG_PRICE_BOUNDS.min ? rawMin : CATALOG_PRICE_BOUNDS.min,
    priceMax: Number.isFinite(rawMax) && rawMax > 0 && rawMax <= CATALOG_PRICE_BOUNDS.max ? rawMax : CATALOG_PRICE_BOUNDS.max,
    inStockOnly: params.get("stock") === "1",
    sort: sortParam && validSorts.has(sortParam) ? sortParam : "featured",
  };
}

/** Serialize non-default filter values cleanly to a shareable query string */
export function serializeShopState(state: ShopFilterState): string {
  const params = new URLSearchParams();
  if (state.query.trim()) params.set("q", state.query.trim());
  if (state.categories.length) params.set("cat", state.categories.join(","));
  if (state.collections.length) params.set("col", state.collections.join(","));
  if (state.sizes.length) params.set("size", state.sizes.join(","));
  if (state.colors.length) params.set("color", state.colors.join(","));
  if (state.fits.length) params.set("fit", state.fits.join(","));
  if (state.priceMin > CATALOG_PRICE_BOUNDS.min) params.set("min", String(state.priceMin));
  if (state.priceMax < CATALOG_PRICE_BOUNDS.max) params.set("max", String(state.priceMax));
  if (state.inStockOnly) params.set("stock", "1");
  if (state.sort !== "featured") params.set("sort", state.sort);
  const str = params.toString();
  return str ? `?${str}` : "";
}

/**
 * Resolves any homepage card (lookbook, jersey, accessory) to its canonical
 * SHOP_CATALOG / Supabase record so /shop/[slug] links never 404 and
 * checkout always receives the exact Postgres product_id & weight.
 */
export function resolveCanonicalProduct(candidate: {
  id: string;
  slug: string;
  name?: string;
  colorway?: string;
  imageSrc?: string;
}): ShopProduct | undefined {
  return (
    SHOP_CATALOG.find((p) => p.slug === candidate.slug) ??
    SHOP_CATALOG.find((p) => p.id === candidate.id) ??
    (candidate.imageSrc
      ? SHOP_CATALOG.find((p) => p.imageSrc === candidate.imageSrc)
      : undefined) ??
    (candidate.name && candidate.colorway
      ? SHOP_CATALOG.find(
          (p) =>
            p.name.toLowerCase() === candidate.name!.toLowerCase() &&
            p.colorway.toLowerCase() === candidate.colorway!.toLowerCase()
        )
      : undefined)
  );
}

/** Returns sibling colorways of the exact same silhouette (e.g. all 4 047 Jerseys) */
export function getColorwaySiblings(
  target: Pick<ShopProduct, "id" | "name" | "category">,
  catalog: ShopProduct[] = SHOP_CATALOG
): ShopProduct[] {
  const siblings = catalog.filter(
    (p) => p.category === target.category && p.name === target.name
  );
  return siblings.length > 1 ? siblings : [];
}

/**
 * Content-based "You Might Also Like" recommender.
 * Prioritizes same category/collection/fit alternatives while excluding already-shown IDs.
 */
export function getSimilarPieces(
  target: Pick<
    ShopProduct,
    "id" | "category" | "collection" | "colorFamily" | "fit" | "priceKes" | "tags"
  >,
  catalog: ShopProduct[] = SHOP_CATALOG,
  limit = 4,
  excludeIds: string[] = []
): ShopProduct[] {
  const excluded = new Set([target.id, ...excludeIds]);
  const targetTags = new Set(target.tags.map((t) => t.toLowerCase()));

  return catalog
    .filter((p) => !excluded.has(p.id))
    .map((candidate) => {
      let score = 0;
      if (candidate.category === target.category) score += 34;
      if (candidate.collection === target.collection) score += 22;
      if (candidate.fit === target.fit) score += 14;
      // Encourage colorway variety within same silhouette, or color match across silhouettes
      if (
        candidate.category === target.category &&
        candidate.colorFamily !== target.colorFamily
      ) {
        score += 10;
      } else if (
        candidate.category !== target.category &&
        candidate.colorFamily === target.colorFamily
      ) {
        score += 16;
      }
      const priceDiff = Math.abs(candidate.priceKes - target.priceKes);
      if (priceDiff <= 500) score += 8;

      let sharedTags = 0;
      for (const tag of candidate.tags) {
        if (targetTags.has(tag.toLowerCase())) sharedTags++;
      }
      score += Math.min(18, sharedTags * 4);
      score += candidate.popularityScore * 0.14;

      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

// ============================================================================
// SHARED PERSISTENT WISHLIST STORE (Synced across /shop & /shop/[slug])
// ============================================================================
const SAVED_STORAGE_KEY = "ny-saved-v1";
const EMPTY_SAVED: string[] = [];
let savedCache: string[] = EMPTY_SAVED;
let savedHydrated = false;
const savedListeners = new Set<() => void>();

function hydrateSavedOnce() {
  if (savedHydrated || typeof window === "undefined") return;
  savedHydrated = true;
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) savedCache = parsed;
    }
  } catch {
    savedCache = EMPTY_SAVED;
  }

  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key !== SAVED_STORAGE_KEY) return;
    try {
      const parsed = e.newValue ? JSON.parse(e.newValue) : EMPTY_SAVED;
      savedCache = Array.isArray(parsed) ? parsed : EMPTY_SAVED;
    } catch {
      savedCache = EMPTY_SAVED;
    }
    savedListeners.forEach((cb) => cb());
  });
}

export function subscribeSaved(cb: () => void): () => void {
  hydrateSavedOnce();
  savedListeners.add(cb);
  return () => {
    savedListeners.delete(cb);
  };
}

export function getSavedSnapshot(): string[] {
  hydrateSavedOnce();
  return savedCache;
}

export function getSavedServerSnapshot(): string[] {
  return EMPTY_SAVED;
}

export function toggleSavedId(id: string): void {
  hydrateSavedOnce();
  savedCache = savedCache.includes(id)
    ? savedCache.filter((x) => x !== id)
    : [...savedCache, id];

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedCache));
    } catch {
      // Ignore storage quota restrictions
    }
  }
  savedListeners.forEach((cb) => cb());
}