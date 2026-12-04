/** The only backgrounds the upload endpoint will accept. */
export const PRODUCT_BACKGROUNDS = [
  { id: "ivory-studio", label: "Ivory studio", filename: "01-ivory-studio.png" },
  { id: "blush-elegance", label: "Blush elegance", filename: "02-blush-elegance.png" },
  { id: "sage-garden", label: "Sage garden", filename: "03-sage-garden.png" },
  { id: "festive-champagne", label: "Festive champagne", filename: "04-festive-champagne.png" },
] as const;
export type ProductBackground = (typeof PRODUCT_BACKGROUNDS)[number];
