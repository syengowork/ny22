export interface AccessoryProduct {
  id: string;
  slug: string;
  name: string;
  colorway: string;
  swatchPrimary: string;
  swatchSecondary?: string;
  fabricSpec: string;
  priceKes: number;
  badge?: string;
  imageSrc: string;
  hoverImageSrc: string;
  imageAlt: string;
  hoverImageAlt: string;
  objectPosition: string;
  hoverObjectPosition: string;
  touchAltLabel: string;
  sizeLabel: string;
}

export const ACCESSORY_PRODUCTS: AccessoryProduct[] = [
  {
    id: "ny-trucker-obsidian",
    slug: "nairobi-yetu-trucker-black",
    name: "Nairobi Yetu Trucker Cap",
    colorway: "Obsidian Black",
    swatchPrimary: "#151518",
    fabricSpec: "Embroidered 3-Star Front · Mesh Back",
    priceKes: 2500,
    badge: "Core",
    imageSrc: "/media/accessories/BlackHat.webp",
    hoverImageSrc: "/media/accessories/NYHat2.webp",
    imageAlt: "Obsidian black Nairobi Yetu embroidered three-star trucker hat beside branded shopping bag",
    hoverImageAlt: "Model styled in the obsidian black Nairobi Yetu trucker cap under golden light",
    objectPosition: "48% 68%",
    hoverObjectPosition: "50% 28%",
    touchAltLabel: "Styled",
    sizeLabel: "One Size",
  },
  {
    id: "ny-trucker-maroon-red",
    slug: "nairobi-yetu-trucker-crimson",
    name: "Nairobi Yetu Trucker Cap",
    colorway: "Deep Maroon / Crimson",
    swatchPrimary: "#6B1624",
    swatchSecondary: "#C6212C",
    fabricSpec: "Embroidered 3-Star Front · Mesh Back",
    priceKes: 2500,
    badge: "2 Tones",
    imageSrc: "/media/accessories/MarHat.webp",
    hoverImageSrc: "/media/accessories/RedHat.webp",
    imageAlt: "Deep maroon Nairobi Yetu embroidered three-star trucker hat beside branded shopping bag",
    hoverImageAlt: "Crimson red Nairobi Yetu embroidered three-star trucker hat beside branded shopping bag",
    objectPosition: "48% 68%",
    hoverObjectPosition: "48% 68%",
    touchAltLabel: "Crimson",
    sizeLabel: "One Size",
  },
  {
    id: "ny-trucker-blush-pink",
    slug: "nairobi-yetu-trucker-pink",
    name: "Nairobi Yetu Trucker Cap",
    colorway: "Blush Pink / Optic White",
    swatchPrimary: "#F2A9C0",
    swatchSecondary: "#F5F4F0",
    fabricSpec: "Two-Tone Foam Front · Mesh Back",
    priceKes: 2500,
    badge: "Coastal",
    imageSrc: "/media/accessories/NYPinkHat.webp",
    hoverImageSrc: "/media/accessories/PinkHatModel.webp",
    imageAlt: "Blush pink and white Nairobi Yetu trucker hat photographed on white beach sand",
    hoverImageAlt: "Model on the coast wearing the blush pink and white Nairobi Yetu trucker cap",
    objectPosition: "50% 34%",
    hoverObjectPosition: "50% 26%",
    touchAltLabel: "Styled",
    sizeLabel: "One Size",
  },
  {
    id: "ny-trucker-cobalt-sky",
    slug: "nairobi-yetu-trucker-blue",
    name: "Nairobi Yetu Trucker Cap",
    colorway: "Cobalt / Sky Blue",
    swatchPrimary: "#1146B8",
    swatchSecondary: "#59B7E8",
    fabricSpec: "Embroidered 3-Star Front · Mesh Back",
    priceKes: 2500,
    badge: "2 Tones",
    imageSrc: "/media/accessories/BlueHat.webp",
    hoverImageSrc: "/media/accessories/LBlueHat.webp",
    imageAlt: "Cobalt blue Nairobi Yetu embroidered three-star trucker hat beside branded shopping bag",
    hoverImageAlt: "Sky blue Nairobi Yetu embroidered three-star trucker hat beside branded shopping bag",
    objectPosition: "48% 68%",
    hoverObjectPosition: "48% 68%",
    touchAltLabel: "Sky",
    sizeLabel: "One Size",
  },
];