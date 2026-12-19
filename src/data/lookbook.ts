export interface LookbookIntroPanel {
  id: string;
  imageSrc: string;
  imageAlt: string;
  focusX: number;
  focusY: number;
  zoom?: number;
}

export interface EditionProduct {
  id: string;
  slug: string;
  name: string;
  colorway: string;
  swatchHex: string;
  fabricSpec: string;
  priceKes: number;
  badge?: string;
  imageSrc?: string;
  hoverImageSrc?: string;
  imageAlt: string;
  objectPosition?: string;
  /** Applies subtle exposure lift only to outdoor overcast shots, keeping studio flat-lays true-to-tone */
  brighten?: boolean;
  sizes: string[];
}

export const LOOKBOOK_INTRO_PANELS: LookbookIntroPanel[] = [
  {
    id: 'ny-lookbook-01',
    imageSrc: '/media/lookbook/NYGTAVIW1.webp',
    imageAlt: 'Street lookbook view of model wearing the white Nairobi Edition — Nairobi Yetu Auto graphic tee',
    focusX: 50,
    focusY: 100,
    zoom: 1,
  },
  {
    id: 'ny-lookbook-02',
    imageSrc: '/media/lookbook/NYGTAVIW2.webp',
    imageAlt: 'Back detail showcase of the Nairobi Edition — Nairobi Yetu Auto graphic tee in optic white',
    focusX: 50,
    focusY: 100,
    zoom: 1,
  },
];

export const NAIROBI_EDITION_PRODUCTS: EditionProduct[] = [
  {
    id: 'ny-ed-auto-tee-white',
    slug: 'nairobi-yetu-auto-tee-white',
    name: 'Nairobi Yetu Auto Tee',
    colorway: 'Optic White',
    swatchHex: '#F3F2EE',
    fabricSpec: '300 GSM Heavy Boxy Cotton',
    priceKes: 4500,
    badge: 'As Worn',
    imageSrc: '/media/lookbook/NYGTAVIW2.webp',
    hoverImageSrc: '/media/lookbook/NYGTAVIW1.webp',
    imageAlt: 'Nairobi Yetu Auto heavy boxy tee in optic white',
    objectPosition: '50% 82%',
    brighten: true,
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'ny-ed-auto-tee-relaxed',
    slug: 'nairobi-edition-backprint-tee-white',
    name: 'Nairobi Edition Street Tee',
    colorway: 'Optic White · Drop Shoulder',
    swatchHex: '#EAE8E1',
    fabricSpec: '300 GSM Combed Jersey',
    priceKes: 4500,
    badge: 'Drop 01',
    imageSrc: '/media/lookbook/NYGTAVIW1.webp',
    hoverImageSrc: '/media/lookbook/NYGTAVIW2.webp',
    imageAlt: 'Nairobi Edition street graphic tee in optic white',
    objectPosition: '50% 84%',
    brighten: true,
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'ny-ed-auto-tee-black-front',
    slug: 'nairobi-yetu-auto-tee-black',
    name: 'Nairobi Yetu Auto Tee',
    colorway: 'Washed Black',
    swatchHex: '#1A1A1D',
    fabricSpec: '300 GSM Heavy Boxy Cotton',
    priceKes: 4500,
    badge: 'New Drop',
    imageSrc: '/media/products/NTAVIb.webp',
    hoverImageSrc: '/media/products/NYAVIbBack.webp',
    imageAlt: 'Washed black Nairobi Yetu Auto boxy tee front with left-chest Nairobi skyline sunset crest',
    objectPosition: '50% 50%',
    brighten: false,
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: 'ny-ed-auto-tee-black-back',
    slug: 'nairobi-edition-backprint-tee-black',
    name: 'Nairobi Edition Street Tee',
    colorway: 'Washed Black · Drop Shoulder',
    swatchHex: '#232327',
    fabricSpec: '300 GSM Combed Jersey',
    priceKes: 4500,
    badge: '19.11.2026',
    imageSrc: '/media/products/NYAVIbBack.webp',
    hoverImageSrc: '/media/products/NTAVIb.webp',
    imageAlt: 'Washed black Nairobi Edition boxy tee back showing full color Nairobi Yetu Auto graphic print',
    objectPosition: '50% 50%',
    brighten: false,
    sizes: ['S', 'M', 'L', 'XL'],
  },
];