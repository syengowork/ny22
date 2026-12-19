export type RunwayCategoryId = "all" | "studio" | "street" | "kits" | "headwear";
export type SocialPlatform = "all" | "instagram" | "tiktok" | "youtube";

export interface WornPieceLink {
  label: string;
  shopQuery: string;
}

export interface RunwayLook {
  id: string;
  lookNumber: string;
  title: string;
  setting: string;
  location: string;
  season: string;
  categories: Exclude<RunwayCategoryId, "all">[];
  imageSrc: string;
  imageAlt: string;
  objectPosition: string;
  /** Aspect ratio tuned to each photograph's natural framing */
  aspectClass: "aspect-[4/5]" | "aspect-[3/4]" | "aspect-square";
  /** Featured looks expand into editorial runway spreads */
  featured?: boolean;
  toneClass: string;
  caption: string;
  wornPieces: WornPieceLink[];
}

export interface SocialMotionItem {
  id: string;
  platform: Exclude<SocialPlatform, "all">;
  handle: string;
  title: string;
  caption: string;
  duration: string;
  posterSrc: string;
  posterPosition: string;
  /** Direct local .mp4 for instant, zero-iframe 60fps playback when available */
  localVideoSrc?: string;
  /** External social URL for "Open in App" and Web Share */
  externalUrl: string;
  /**
   * Optional platform embed ID for click-to-load iframe playback:
   * - Instagram Reel shortcode (e.g. "DUKgGIGCp52")
   * - TikTok numeric video ID (e.g. "7412345678901234567")
   * - YouTube Shorts 11-char ID (e.g. "dQw4w9WgXcQ")
   */
  embedId?: string;
  tag: string;
}

export const RUNWAY_CATEGORIES: { id: RunwayCategoryId; label: string }[] = [
  { id: "all", label: "All Looks" },
  { id: "studio", label: "Studio" },
  { id: "street", label: "Street" },
  { id: "kits", label: "047 Kits" },
  { id: "headwear", label: "Headwear" },
];

export const RUNWAY_LOOKS: RunwayLook[] = [
  {
    id: "look-01-beanie-studio",
    lookNumber: "01",
    title: "Cyclorama Mobility",
    setting: "Studio Editorial",
    location: "Westlands Studio · 047",
    season: "Drop 01 · 2026",
    categories: ["studio", "headwear"],
    imageSrc: "/media/explore/BeanieModel.webp",
    imageAlt:
      "Studio editorial portrait of model seated on electric scooter wearing brown embroidered Nairobi Yetu knit beanie and dark utility cargos",
    objectPosition: "50% 34%",
    aspectClass: "aspect-[4/5]",
    featured: true,
    toneClass: "contrast-[1.03] saturate-[1.03]",
    caption:
      "Clean cyclorama studio lighting highlighting the heavy-gauge ribbed Nairobi Yetu beanie paired with layered knit sleeves and utility cargos.",
    wornPieces: [
      { label: "047 Ribbed Knit Beanie", shopQuery: "Beanie" },
    ],
  },
  {
    id: "look-02-rails-golden",
    lookNumber: "02",
    title: "Rail Line Dispatch",
    setting: "Location Shoot",
    location: "Nairobi Rail Corridor · 047",
    season: "Drop 01 · 2026",
    categories: ["street", "headwear"],
    imageSrc: "/media/explore/NYRails.webp",
    imageAlt:
      "Golden hour editorial shot along Nairobi railway tracks featuring fur-lined trapper hat, green graffiti Nairobi Yetu top, and signature carrier bag",
    objectPosition: "50% 38%",
    aspectClass: "aspect-[3/4]",
    featured: true,
    toneClass: "contrast-[1.04] saturate-[1.05]",
    caption:
      "Dusk along the Nairobi line: shearling-trimmed 047 trapper headwear, green graffiti knitwear, distressed denim shorts, and the signature three-star flagship bag.",
    wornPieces: [
      { label: "047 Headwear Archive", shopQuery: "Headwear" },
      { label: "Shop All Drop 01", shopQuery: "" },
    ],
  },
  {
    id: "look-03-mjei-market",
    lookNumber: "03",
    title: "Open-Air Stall Duo",
    setting: "Street Documentary",
    location: "Eastlands · Nairobi",
    season: "047 Kits · 2026",
    categories: ["street", "kits", "headwear"],
    imageSrc: "/media/explore/mjei.webp",
    imageAlt:
      "Two models in sunlit Nairobi open-air market wearing crimson and orange striped 047 Nairobi Yetu jerseys and navy embroidered bucket hat",
    objectPosition: "50% 32%",
    aspectClass: "aspect-[4/5]",
    toneClass: "contrast-[1.04] saturate-[1.06]",
    caption:
      "Unfiltered Nairobi midday light pairing the Rift Crimson and Sunset Orange jacquard 047 kits with camo cargos and the embroidered bucket hat.",
    wornPieces: [
      { label: "047 Jersey · Rift Crimson", shopQuery: "047 Jersey Red" },
      { label: "047 Headwear", shopQuery: "Cap" },
    ],
  },
  {
    id: "look-04-gold-rooftop",
    lookNumber: "04",
    title: "Savannah Gold Horizon",
    setting: "Architectural Daylight",
    location: "Kilimani Rooftop · 047",
    season: "047 Kits · 2026",
    categories: ["street", "kits"],
    imageSrc: "/media/explore/model2v2.webp",
    imageAlt:
      "Model standing against sunlit concrete parapet wearing Savannah Gold and Charcoal 047 Nairobi Yetu striped jersey and dark shades",
    objectPosition: "50% 24%",
    aspectClass: "aspect-[3/4]",
    toneClass: "contrast-[1.03] saturate-[1.05]",
    caption:
      "Hard rooftop sun catching the tonal Kenyan geometric jacquard woven across the Savannah Gold & Charcoal 047 jersey.",
    wornPieces: [
      { label: "047 Jersey · Savannah Gold", shopQuery: "047 Jersey Gold" },
    ],
  },
  {
    id: "look-05-gallery-royal",
    lookNumber: "05",
    title: "Gallery Wall Study",
    setting: "Art Space Editorial",
    location: "Nairobi Art Studio · 047",
    season: "047 Kits · 2026",
    categories: ["studio", "kits"],
    imageSrc: "/media/explore/JBlueStyled.webp",
    imageAlt:
      "Model wearing Royal Indigo and White 047 Nairobi Yetu jersey in front of contemporary African mixed-media portrait canvases",
    objectPosition: "50% 38%",
    aspectClass: "aspect-[3/4]",
    featured: true,
    toneClass: "contrast-[1.03] saturate-[1.04]",
    caption:
      "Inside the gallery: the Royal Indigo & White 047 kit with metallic gold neckline framed against mixed-media Nairobi portraiture.",
    wornPieces: [
      { label: "047 Jersey · Royal Indigo", shopQuery: "047 Jersey Blue" },
    ],
  },
  {
    id: "look-06-malia-back",
    lookNumber: "06",
    title: "047 Back Silhouette",
    setting: "Architectural Exterior",
    location: "Tatu Central · 047",
    season: "047 Kits · 2026",
    categories: ["street", "kits"],
    imageSrc: "/media/explore/JPinkStyledBack.webp",
    imageAlt:
      "Back view of model wearing Neon Pink and Charcoal 047 Nairobi Yetu jersey with custom back numbering and black parachute pants",
    objectPosition: "50% 32%",
    aspectClass: "aspect-[3/4]",
    toneClass: "contrast-[1.04] saturate-[1.05]",
    caption:
      "Oversized back typography and county 047 crest on the limited-run Neon Pink & Charcoal jacquard jersey, balanced with wide-leg parachute trousers.",
    wornPieces: [
      { label: "047 Jersey · Neon Pink", shopQuery: "047 Jersey Pink" },
    ],
  },
  {
    id: "look-07-terrace-duo",
    lookNumber: "07",
    title: "Dusk Terrace Core",
    setting: "Evening Lookbook",
    location: "Kileleshwa Terrace · 047",
    season: "Core Tees · 2026",
    categories: ["street"],
    imageSrc: "/media/explore/models1.webp",
    imageAlt:
      "Two models seated on a rooftop terrace at dusk wearing forest olive and optic white Nairobi Yetu three-star graphic tees",
    objectPosition: "50% 36%",
    aspectClass: "aspect-[3/4]",
    toneClass: "brightness-[1.04] contrast-[1.04] saturate-[1.04]",
    caption:
      "Golden-to-blue hour rooftop portrait contrasting heavyweight boxy Olive and Optic White three-star logo tees with relaxed denim and black cargos.",
    wornPieces: [
      { label: "Nairobi Edition Tees", shopQuery: "Tee" },
    ],
  },
  {
    id: "look-08-night-ushanka",
    lookNumber: "08",
    title: "After-Hours Script",
    setting: "Night Flash Portrait",
    location: "Nairobi CBD · 047",
    season: "047 Essentials · 2026",
    categories: ["studio", "headwear"],
    imageSrc: "/media/explore/NY.webp",
    imageAlt:
      "Night flash close-up of slate-blue trapper hat with bold white graffiti Nairobi Yetu embroidery over shearling collar jacket",
    objectPosition: "50% 44%",
    aspectClass: "aspect-square",
    toneClass: "contrast-[1.04] saturate-[1.04]",
    caption:
      "Direct flash study capturing the raised white graffiti-script Nairobi Yetu rear crown embroidery on heavyweight slate-navy twill.",
    wornPieces: [
      { label: "047 Headwear & Caps", shopQuery: "Headwear" },
    ],
  },
];

export const SOCIAL_MOTION_ITEMS: SocialMotionItem[] = [
  {
    id: "social-ig-campaign-01",
    platform: "instagram",
    handle: "@nairobiyetu_brand",
    title: "047 Campaign Film · Drop 01",
    caption:
      "Official motion lookbook from the streets of Nairobi — heavyweight boxy tees, 047 kits, and flagship headwear.",
    duration: "0:10",
    posterSrc: "/media/video/campaign-banner-poster.webp",
    posterPosition: "50% 50%",
    localVideoSrc: "/media/video/campaign-banner.mp4",
    externalUrl: "https://www.instagram.com/reel/DUKgGIGCp52/",
    embedId: "DUKgGIGCp52",
    tag: "Featured Reel",
  },
  {
    id: "social-tt-jerseys-02",
    platform: "tiktok",
    handle: "@nairobiyetu_brand",
    title: "047 Kit Styling · Eastlands to Tatu",
    caption:
      "Four colorways, one city code. Behind the scenes styling the Crimson, Royal, Gold, and Neon Pink 047 jerseys.",
    duration: "0:24",
    posterSrc: "/media/explore/mjei.webp",
    posterPosition: "50% 30%",
    externalUrl: "https://www.tiktok.com/@nairobiyetu_brand",
    tag: "TikTok Edit",
  },
  {
    id: "social-ig-studio-03",
    platform: "instagram",
    handle: "@nairobiyetu_brand",
    title: "Westlands Studio · Cyclorama Session",
    caption:
      "On-set lighting checks, scooter takes, and close-ups of the heavyweight ribbed 047 knit beanie.",
    duration: "0:18",
    posterSrc: "/media/explore/BeanieModel.webp",
    posterPosition: "50% 34%",
    externalUrl: "https://www.instagram.com/nairobiyetu_brand/reels/",
    tag: "Studio BTS",
  },
  {
    id: "social-yt-rails-04",
    platform: "youtube",
    handle: "@nairobiyetu_brand",
    title: "Nairobi Rails · Golden Hour Short",
    caption:
      "Chasing last light along the Nairobi tracks with the 047 trapper silhouette and signature carrier bag.",
    duration: "0:32",
    posterSrc: "/media/explore/NYRails.webp",
    posterPosition: "50% 36%",
    externalUrl: "https://www.youtube.com/@nairobiyetu_brand/shorts",
    tag: "YouTube Short",
  },
];