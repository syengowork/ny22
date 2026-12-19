export type GarmentCategoryId = 'tshirts' | 'hoodies' | 'jackets';

export interface GarmentCategory {
  id: GarmentCategoryId;
  label: string;
  tagline: string;
}

export interface GarmentItem {
  id: string;
  category: GarmentCategoryId;
  name: string;
  colorway: string;
  fabricLabel: string;
  priceKes: number;
  modelUrl: string;
  hasModel?: boolean;
  fallbackColor: string;
  fallbackAccent: string;
  silhouette: 'tee' | 'hoodie' | 'jacket';
  sideSpacing: number;
  frontWidth: number;
  mass: number;
  clothStiffness: number;
}

export const GARMENT_CATEGORIES: GarmentCategory[] = [
  { id: 'tshirts', label: 'T-Shirts', tagline: '280–320 GSM Heavy Combed Cotton' },
  { id: 'hoodies', label: 'Hoodies', tagline: '440 GSM Brushed French Terry' },
  { id: 'jackets', label: 'Outerwear', tagline: 'Washed Canvas & Street Shells' },
];

export const GARMENTS: GarmentItem[] = [
  // --- T-SHIRTS (True-scale Size-L Blender GLBs from scripts/make_tshirts.py) ---
  {
    id: 'ny-tee-obsidian',
    category: 'tshirts',
    name: 'Core Heavy Tee',
    colorway: 'Washed Obsidian',
    fabricLabel: '300 GSM Combed Cotton',
    priceKes: 4500,
    modelUrl: '/models/garments/tee-ny-obsidian.glb',
    hasModel: true,
    fallbackColor: '#161619',
    fallbackAccent: '#e6e4dd',
    silhouette: 'tee',
    sideSpacing: 0.22,
    frontWidth: 0.88,
    mass: 0.38,
    clothStiffness: 0.36,
  },
  {
    id: 'ny-tee-bone',
    category: 'tshirts',
    name: 'Kasarani Archive Tee',
    colorway: 'Raw Bone',
    fabricLabel: '280 GSM Heavy Jersey',
    priceKes: 4200,
    modelUrl: '/models/garments/tee-ny-bone.glb',
    hasModel: true,
    fallbackColor: '#ddd6c7',
    fallbackAccent: '#181614',
    silhouette: 'tee',
    sideSpacing: 0.22,
    frontWidth: 0.86,
    mass: 0.34,
    clothStiffness: 0.32,
  },
  {
    id: 'ny-tee-olive',
    category: 'tshirts',
    name: 'Westlands Camo Tee',
    colorway: 'Urban Moss Camo',
    fabricLabel: '300 GSM Enzyme-Dyed',
    priceKes: 4800,
    modelUrl: '/models/garments/tee-ny-olive.glb',
    hasModel: true,
    fallbackColor: '#3e4a38',
    fallbackAccent: '#f1eee6',
    silhouette: 'tee',
    sideSpacing: 0.22,
    frontWidth: 0.89,
    mass: 0.40,
    clothStiffness: 0.42,
  },
  {
    id: 'ny-tee-terracotta',
    category: 'tshirts',
    name: 'Rift Clay Boxy Tee',
    colorway: 'Sun-Faded Clay',
    fabricLabel: '280 GSM Garment-Dyed',
    priceKes: 4500,
    modelUrl: '/models/garments/tee-ny-terracotta.glb',
    hasModel: true,
    fallbackColor: '#853f2f',
    fallbackAccent: '#f3ebdd',
    silhouette: 'tee',
    sideSpacing: 0.22,
    frontWidth: 0.87,
    mass: 0.36,
    clothStiffness: 0.34,
  },
  {
    id: 'ny-tee-slate',
    category: 'tshirts',
    name: 'CBD Concrete Tee',
    colorway: 'Acid Slate',
    fabricLabel: '320 GSM Boxy Knit',
    priceKes: 5000,
    modelUrl: '/models/garments/tee-ny-slate.glb',
    hasModel: true,
    fallbackColor: '#343b44',
    fallbackAccent: '#f2f3f5',
    silhouette: 'tee',
    sideSpacing: 0.22,
    frontWidth: 0.90,
    mass: 0.42,
    clothStiffness: 0.44,
  },

  // --- HOODIES (Procedural placeholder until we build scripts/make_hoodies.py) ---
  {
    id: 'ny-hoodie-noir',
    category: 'hoodies',
    name: 'Uhuru Heavy Hoodie',
    colorway: 'Carbon Black',
    fabricLabel: '440 GSM French Terry',
    priceKes: 8500,
    modelUrl: '/models/garments/hoodie-ny-noir.glb',
    hasModel: false,
    fallbackColor: '#151517',
    fallbackAccent: '#cfceca',
    silhouette: 'hoodie',
    sideSpacing: 0.28,
    frontWidth: 0.90,
    mass: 0.82,
    clothStiffness: 0.58,
  },
  {
    id: 'ny-hoodie-ash',
    category: 'hoodies',
    name: 'Ngong Mist Hoodie',
    colorway: 'Heather Ash',
    fabricLabel: '440 GSM Brushed Fleece',
    priceKes: 8500,
    modelUrl: '/models/garments/hoodie-ny-ash.glb',
    hasModel: false,
    fallbackColor: '#9d9c96',
    fallbackAccent: '#1a1a1a',
    silhouette: 'hoodie',
    sideSpacing: 0.28,
    frontWidth: 0.90,
    mass: 0.80,
    clothStiffness: 0.55,
  },
  {
    id: 'ny-hoodie-espresso',
    category: 'hoodies',
    name: 'Kenyatta Ave Hoodie',
    colorway: 'Deep Espresso',
    fabricLabel: '460 GSM Heavy Terry',
    priceKes: 8800,
    modelUrl: '/models/garments/hoodie-ny-espresso.glb',
    hasModel: false,
    fallbackColor: '#2d211b',
    fallbackAccent: '#ebe4d8',
    silhouette: 'hoodie',
    sideSpacing: 0.28,
    frontWidth: 0.92,
    mass: 0.86,
    clothStiffness: 0.60,
  },

  // --- OUTERWEAR (Procedural placeholder until we build scripts/make_jackets.py) ---
  {
    id: 'ny-jacket-work',
    category: 'jackets',
    name: 'Industrial Work Jacket',
    colorway: 'Washed Charcoal Canvas',
    fabricLabel: '14oz Duck Canvas',
    priceKes: 12500,
    modelUrl: '/models/garments/jacket-ny-work.glb',
    hasModel: false,
    fallbackColor: '#232629',
    fallbackAccent: '#d6d4ce',
    silhouette: 'jacket',
    sideSpacing: 0.30,
    frontWidth: 0.94,
    mass: 1.05,
    clothStiffness: 0.72,
  },
  {
    id: 'ny-jacket-sand',
    category: 'jackets',
    name: 'Savannah Field Shell',
    colorway: 'Dry Khaki',
    fabricLabel: 'Water-Repellent Twill',
    priceKes: 11800,
    modelUrl: '/models/garments/jacket-ny-sand.glb',
    hasModel: false,
    fallbackColor: '#9c8f78',
    fallbackAccent: '#1e1c18',
    silhouette: 'jacket',
    sideSpacing: 0.30,
    frontWidth: 0.94,
    mass: 0.96,
    clothStiffness: 0.68,
  },
  {
    id: 'ny-jacket-forest',
    category: 'jackets',
    name: 'Karura Bomber',
    colorway: 'Deep Pine',
    fabricLabel: 'Matte Nylon Ripstop',
    priceKes: 13200,
    modelUrl: '/models/garments/jacket-ny-forest.glb',
    hasModel: false,
    fallbackColor: '#213026',
    fallbackAccent: '#e4e0d5',
    silhouette: 'jacket',
    sideSpacing: 0.30,
    frontWidth: 0.94,
    mass: 0.92,
    clothStiffness: 0.66,
  },
];

export function getGarmentsByCategory(category: GarmentCategoryId): GarmentItem[] {
  return GARMENTS.filter((g) => g.category === category);
}