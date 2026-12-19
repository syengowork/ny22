import { NAIROBI_EDITION_PRODUCTS } from "@/data/lookbook";
import { JERSEY_PRODUCTS } from "@/data/jerseys";
import { ACCESSORY_PRODUCTS } from "@/data/accessories";
import { GARMENTS } from "@/data/garments";

export interface SearchableItem {
  id: string;
  name: string;
  colorway: string;
  category: string;
  priceKes: number;
  imageSrc?: string;
  href: string;
  keywords: string;
}

export const CATALOG_SEARCH_INDEX: SearchableItem[] = [
  ...NAIROBI_EDITION_PRODUCTS.map((p) => ({
    id: p.id,
    name: p.name,
    colorway: p.colorway,
    category: "Nairobi Edition",
    priceKes: p.priceKes,
    imageSrc: p.imageSrc,
    href: "#nairobi-edition",
    keywords: `${p.name} ${p.colorway} ${p.fabricSpec} ${p.badge ?? ""} tee tshirt nairobi edition auto`.toLowerCase(),
  })),
  ...JERSEY_PRODUCTS.map((j) => ({
    id: j.id,
    name: j.name,
    colorway: j.colorway,
    category: "047 Jersey",
    priceKes: j.priceKes,
    imageSrc: j.imageSrc,
    href: "#jersey",
    keywords: `${j.name} ${j.colorway} ${j.fabricSpec} ${j.badge ?? ""} jersey 047 kit football`.toLowerCase(),
  })),
  ...ACCESSORY_PRODUCTS.map((a) => ({
    id: a.id,
    name: a.name,
    colorway: a.colorway,
    category: "Accessories",
    priceKes: a.priceKes,
    imageSrc: a.imageSrc,
    href: "#accessories",
    keywords: `${a.name} ${a.colorway} ${a.fabricSpec} ${a.badge ?? ""} hat cap trucker headwear accessories`.toLowerCase(),
  })),
  ...GARMENTS.map((g) => ({
    id: `rack-${g.id}`,
    name: g.name,
    colorway: g.colorway,
    category: "3D Showroom",
    priceKes: g.priceKes,
    href: "#showroom",
    keywords: `${g.name} ${g.colorway} ${g.fabricLabel} ${g.category} showroom rack`.toLowerCase(),
  })),
];

export function searchCatalog(query: string): SearchableItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return CATALOG_SEARCH_INDEX.slice(0, 6);
  const tokens = q.split(/\s+/).filter(Boolean);
  return CATALOG_SEARCH_INDEX.filter((item) =>
    tokens.every((token) => item.keywords.includes(token))
  ).slice(0, 8);
}