import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { processProductImage } = await import("./resize");
const { composeProductBackground } = await import("./product-backgrounds");

const background = () => sharp({ create: { width: 500, height: 500, channels: 3, background: "#123456" } }).png().toBuffer();

describe("product background composition", () => {
  it("places a transparent cutout on the template and makes all sizes", async () => {
    const square = await sharp({ create: { width: 200, height: 200, channels: 4, background: "#ff0000" } }).png().toBuffer();
    const cutout = await sharp({ create: { width: 500, height: 500, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: square, gravity: "centre" }]).png().toBuffer();
    const result = await composeProductBackground(await processProductImage(cutout), await background());
    expect([result.width, result.height]).toEqual([1600, 1600]);
    expect((await sharp(result.medium).metadata()).width).toBe(800);
    expect((await sharp(result.thumb).metadata()).width).toBe(400);
    const pixels = await sharp(result.full).raw().toBuffer({ resolveWithObject: true });
    expect(pixels.data[0]).toBeLessThan(50);
    const centre = (800 * 1600 + 800) * pixels.info.channels;
    expect(pixels.data[centre]).toBeGreaterThan(200);
  });
  it("does not pretend an opaque white photo has a transparent background", async () => {
    const opaque = await sharp({ create: { width: 500, height: 500, channels: 3, background: "white" } }).png().toBuffer();
    await expect(composeProductBackground(await processProductImage(opaque), await background())).rejects.toThrow(/no transparent background/);
  });
});
