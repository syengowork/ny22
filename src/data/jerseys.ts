export interface JerseyProduct {
  id: string;
  slug: string;
  name: string;
  colorway: string;
  swatchPrimary: string;
  swatchSecondary: string;
  fabricSpec: string;
  priceKes: number;
  badge?: string;
  imageSrc: string;
  styledImageSrc: string;
  imageAlt: string;
  styledImageAlt: string;
  objectPosition: string;
  styledObjectPosition: string;
  sizes: string[];
}

export const JERSEY_PRODUCTS: JerseyProduct[] = [
  {
    id: "ny-jersey-blue",
    slug: "nairobi-yetu-047-jersey-royal",
    name: "047 Nairobi Yetu Jersey",
    colorway: "Royal Indigo / White",
    swatchPrimary: "#322A6B",
    swatchSecondary: "#F3F2EE",
    fabricSpec: "Breathable Jacquard Mesh · Gold Rib",
    priceKes: 4500,
    badge: "047 Kit",
    imageSrc: "/media/jerseys/JBlue.webp",
    styledImageSrc: "/media/jerseys/JBlueStyled2.webp",
    imageAlt: "Nairobi Yetu royal indigo and white striped jersey with gold collar and three stars",
    styledImageAlt: "Model styled in Nairobi CBD wearing the royal indigo and white Nairobi Yetu jersey",
    objectPosition: "50% 38%",
    styledObjectPosition: "50% 56%",
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id: "ny-jersey-red",
    slug: "nairobi-yetu-047-jersey-crimson",
    name: "047 Nairobi Yetu Jersey",
    colorway: "Rift Crimson / Charcoal",
    swatchPrimary: "#E8563A",
    swatchSecondary: "#232327",
    fabricSpec: "Breathable Jacquard Mesh · 047 Back",
    priceKes: 4500,
    badge: "Back 047",
    imageSrc: "/media/jerseys/JRed.webp",
    styledImageSrc: "/media/jerseys/JRedStyledBack.webp",
    imageAlt: "Nairobi Yetu crimson red and charcoal black striped jersey with tonal pattern",
    styledImageAlt: "Back styled view of the crimson and black Nairobi Yetu 047 jersey with skyline hem print",
    objectPosition: "50% 38%",
    styledObjectPosition: "50% 48%",
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id: "ny-jersey-yellow",
    slug: "nairobi-yetu-047-jersey-gold",
    name: "047 Nairobi Yetu Jersey",
    colorway: "Savannah Gold / Charcoal",
    swatchPrimary: "#D7B977",
    swatchSecondary: "#232327",
    fabricSpec: "Breathable Jacquard Mesh · Gold Rib",
    priceKes: 4500,
    badge: "047 Kit",
    imageSrc: "/media/jerseys/JYell.webp",
    styledImageSrc: "/media/jerseys/JYellStyled.webp",
    imageAlt: "Nairobi Yetu savannah gold and charcoal black striped jersey with tonal graphic",
    styledImageAlt: "Model styled in the gold and black Nairobi Yetu jersey with layered chains and camo cargos",
    objectPosition: "50% 38%",
    styledObjectPosition: "50% 24%",
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id: "ny-jersey-pink",
    slug: "nairobi-yetu-047-jersey-magenta",
    name: "047 Nairobi Yetu Jersey",
    colorway: "Neon Pink / Charcoal",
    swatchPrimary: "#F42E7B",
    swatchSecondary: "#232327",
    fabricSpec: "Breathable Jacquard Mesh · Raglan Cut",
    priceKes: 4500,
    badge: "Limited",
    imageSrc: "/media/jerseys/JPink.webp",
    styledImageSrc: "/media/jerseys/JPinkStyled.webp",
    imageAlt: "Nairobi Yetu neon pink and charcoal black striped jersey with three gold stars",
    styledImageAlt: "Model styled in the neon pink and black Nairobi Yetu jersey with oversized black parachute pants",
    objectPosition: "50% 38%",
    styledObjectPosition: "50% 46%",
    sizes: ["S", "M", "L", "XL"],
  },
];