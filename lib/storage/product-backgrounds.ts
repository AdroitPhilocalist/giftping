import "server-only";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { PRODUCT_BACKGROUNDS, type ProductBackground } from "@/lib/product-images/backgrounds";
import { ImageValidationError, type ProcessedImage } from "@/lib/storage/resize";

const backgroundPath = (background: ProductBackground) => path.join(process.cwd(), "public", "images", "product-backgrounds", background.filename);

export async function availableProductBackgrounds(): Promise<ProductBackground[]> {
  const exists = await Promise.all(PRODUCT_BACKGROUNDS.map(async (background) => {
    try { await access(backgroundPath(background)); return true; } catch { return false; }
  }));
  return PRODUCT_BACKGROUNDS.filter((_, index) => exists[index]);
}

/** Composite only a real transparent cutout. A white image needs segmentation first. */
export async function composeProductBackground(original: ProcessedImage, template: Buffer): Promise<ProcessedImage> {
  const statistics = await sharp(original.full).stats();
  if (statistics.isOpaque || statistics.channels.length < 4 || statistics.channels[3].min >= 250) {
    throw new ImageValidationError("This photo has no transparent background. Upload a transparent PNG or WebP, or choose the original photo.");
  }
  const canvasSize = 1600;
  const product = await sharp(original.full).resize({ width: 1280, height: 1280, fit: "inside" }).toBuffer();
  let composite: Buffer;
  try {
    composite = await sharp(template, { limitInputPixels: 50_000_000 }).rotate().resize(canvasSize, canvasSize, { fit: "cover" })
      .composite([{ input: product, gravity: "centre" }]).png().toBuffer();
  } catch { throw new ImageValidationError("The selected background could not be processed."); }
  const base = () => sharp(composite);
  const [full, medium, thumb] = await Promise.all([1600, 800, 400].map((width, i) => base().resize(width, width).webp({ quality: [84, 82, 78][i] }).toBuffer()));
  return { full, medium, thumb, width: canvasSize, height: canvasSize };
}

export async function applyProductBackground(original: ProcessedImage, background: ProductBackground): Promise<ProcessedImage> {
  let template: Buffer;
  try { template = await readFile(backgroundPath(background)); }
  catch { throw new ImageValidationError("That background is not available. Please choose another."); }
  return composeProductBackground(original, template);
}
