export type JigsawSlot = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface JigsawCardItem {
  id: string;
  slot: JigsawSlot;
  shape: "tall" | "wide";
  imageSrc: string;
  imageAlt: string;
  objectPosition: string;
  toneClass: string;
  /** Initial directional offset (px) so the 4 cards lock together like a jigsaw on scroll */
  enterOffset: { x: number; y: number };
}

export const ACCESSORIES_JIGSAW_CARDS: JigsawCardItem[] = [
  {
    id: "jigsaw-card-1-beanie",
    slot: "top-left",
    shape: "tall",
    imageSrc: "/media/accessories/NYBeanie.webp",
    imageAlt: "Model wearing the black embroidered Nairobi Yetu knit beanie with three gold stars and dark sunglasses",
    objectPosition: "50% 24%",
    toneClass: "contrast-[1.03] saturate-[1.04]",
    enterOffset: { x: -16, y: -16 },
  },
  {
    id: "jigsaw-card-2-tote",
    slot: "top-right",
    shape: "wide",
    imageSrc: "/media/accessories/tote.webp",
    imageAlt: "Close editorial view of the cream pinstriped Nairobi Yetu canvas tote bag worn over the shoulder",
    objectPosition: "50% 76%",
    toneClass: "brightness-[1.06] contrast-[1.04] saturate-[1.05]",
    enterOffset: { x: 16, y: -16 },
  },
  {
    id: "jigsaw-card-3-tote-model",
    slot: "bottom-left",
    shape: "wide",
    imageSrc: "/media/accessories/ToteModel.webp",
    imageAlt: "Model seated on wooden steps styled with the white and blue Nairobi Yetu skyline canvas tote bag",
    objectPosition: "50% 60%",
    toneClass: "brightness-[1.05] contrast-[1.04] saturate-[1.05]",
    enterOffset: { x: -16, y: 16 },
  },
  {
    id: "jigsaw-card-4-hat-model",
    slot: "bottom-right",
    shape: "tall",
    imageSrc: "/media/accessories/HatModel.webp",
    imageAlt: "Model under red neon lights wearing the pink and white Nairobi Yetu trucker cap",
    objectPosition: "55% 48%",
    toneClass: "contrast-[1.04] saturate-[1.05]",
    enterOffset: { x: 16, y: 16 },
  },
];