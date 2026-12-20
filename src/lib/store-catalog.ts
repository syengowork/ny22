import { SHOP_CATALOG, type ShopProduct } from "@/data/catalog";
import {
  DEFAULT_SHIPPING_ZONES,
  type ShippingZoneConfig,
} from "@/lib/shipping";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface LiveVariantStock {
  id: string;
  sku: string;
  size: string;
  color: string;
  priceAdjustmentCents: number;
  stockQuantity: number;
}

export interface LiveProductRecord extends ShopProduct {
  weightGrams: number;
  basePriceCents: number;
  salePriceCents: number | null;
  variants: LiveVariantStock[];
}

interface DbVariantRow {
  id: string;
  sku: string;
  size: string;
  color: string;
  price_adjustment_cents: number;
  stock_quantity: number;
  is_active: boolean;
}

interface DbProductRow {
  id: string;
  sku: string;
  slug: string;
  name: string;
  subtitle: string;
  category: ShopProduct["category"];
  category_label: string;
  collection: ShopProduct["collection"];
  collection_label: string;
  colorway: string;
  color_family: ShopProduct["colorFamily"];
  swatch_primary: string;
  swatch_secondary: string | null;
  base_price_cents: number;
  sale_price_cents: number | null;
  weight_grams: number;
  fabric_spec: string;
  gsm: number | null;
  fit: ShopProduct["fit"];
  badge: string | null;
  is_new: boolean;
  is_bestseller: boolean;
  popularity_score: number;
  release_date: string;
  image_src: string;
  hover_image_src: string | null;
  gallery: { src: string; alt: string; position?: string }[] | null;
  image_alt: string;
  object_position: string;
  hover_object_pos: string | null;
  brighten: boolean;
  description: string;
  details: string[] | null;
  tags: string[] | null;
  variants?: DbVariantRow[];
}

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "OS"];

function mapDbProduct(row: DbProductRow): LiveProductRecord {
  const activeVariants = (row.variants ?? [])
    .filter((v) => v.is_active)
    .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size));

  const effectiveCents = row.sale_price_cents ?? row.base_price_cents;

  return {
    id: row.id,
    sku: row.sku,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    category: row.category,
    categoryLabel: row.category_label,
    collection: row.collection,
    collectionLabel: row.collection_label,
    colorway: row.colorway,
    colorFamily: row.color_family,
    swatchPrimary: row.swatch_primary,
    swatchSecondary: row.swatch_secondary ?? undefined,
    priceKes: Math.round(effectiveCents / 100),
    compareAtPriceKes: row.sale_price_cents
      ? Math.round(row.base_price_cents / 100)
      : undefined,
    basePriceCents: row.base_price_cents,
    salePriceCents: row.sale_price_cents,
    weightGrams: row.weight_grams,
    sizes: activeVariants.map((v) => v.size),
    inStockSizes: activeVariants
      .filter((v) => v.stock_quantity > 0)
      .map((v) => v.size),
    variants: activeVariants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      priceAdjustmentCents: v.price_adjustment_cents,
      stockQuantity: v.stock_quantity,
    })),
    fabricSpec: row.fabric_spec,
    gsm: row.gsm ?? undefined,
    fit: row.fit,
    badge: row.badge ?? undefined,
    isNew: row.is_new,
    isBestseller: row.is_bestseller,
    popularityScore: row.popularity_score,
    releaseDate: row.release_date,
    imageSrc: row.image_src,
    hoverImageSrc: row.hover_image_src ?? undefined,
    gallery:
      Array.isArray(row.gallery) && row.gallery.length > 0
        ? row.gallery
        : [{ src: row.image_src, alt: row.image_alt, position: row.object_position }],
    imageAlt: row.image_alt,
    objectPosition: row.object_position,
    hoverObjectPosition: row.hover_object_pos ?? undefined,
    brighten: row.brighten,
    description: row.description,
    details: row.details ?? [],
    tags: row.tags ?? [],
  };
}

function fallbackProduct(p: ShopProduct): LiveProductRecord {
  const weightGrams =
    p.category === "tees"
      ? 360
      : p.category === "jerseys"
        ? 260
        : p.category === "bags"
          ? 330
          : 160;
  return {
    ...p,
    weightGrams,
    basePriceCents: p.priceKes * 100,
    salePriceCents: null,
    variants: p.sizes.map((sz) => ({
      id: `${p.id}-${sz}`,
      sku: `${p.sku}-${sz}`,
      size: sz,
      color: p.colorway,
      priceAdjustmentCents: 0,
      stockQuantity: p.inStockSizes.includes(sz) ? 10 : 0,
    })),
  };
}

export async function getLiveProductBySlug(
  slug: string
): Promise<LiveProductRecord | null> {
  try {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from("products")
        .select("*, variants(*)")
        .eq("slug", slug)
        .eq("is_active", true)
        .single();

      if (!error && data) {
        return mapDbProduct(data as unknown as DbProductRow);
      }
    }
  } catch (err) {
    console.warn("[store-catalog] Falling back to static catalog:", err);
  }

  const local = SHOP_CATALOG.find((p) => p.slug === slug);
  return local ? fallbackProduct(local) : null;
}

export async function getLiveShippingZones(): Promise<ShippingZoneConfig[]> {
  try {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase
        .from("shipping_zones")
        .select("*")
        .eq("is_active", true);

      if (!error && data && data.length > 0) {
        return data as ShippingZoneConfig[];
      }
    }
  } catch (err) {
    console.warn("[store-catalog] Using default shipping zones:", err);
  }
  return DEFAULT_SHIPPING_ZONES;
}