import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
const { prepareGstCertificate, GST_CERTIFICATE_MAX_BYTES } = await import("./gst-certificate");

describe("GST certificate validation", () => {
  it("accepts a PDF by its content, regardless of the filename", async () => {
    const result = await prepareGstCertificate(new File(["%PDF-1.4\nexample"], "certificate.pdf", { type: "application/pdf" }));
    expect(result).toMatchObject({ extension: "pdf", contentType: "application/pdf" });
  });
  it("re-encodes a real image and rejects spoofed or oversized files", async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "white" } }).png().toBuffer();
    const result = await prepareGstCertificate(new File([new Uint8Array(png)], "certificate.png", { type: "image/png" }));
    expect(result.contentType).toBe("image/jpeg");
    expect((await sharp(result.body).metadata()).format).toBe("jpeg");
    await expect(prepareGstCertificate(new File(["not an image"], "proof.jpg", { type: "image/jpeg" }))).rejects.toThrow(/PDF, PNG or JPEG/);
    await expect(prepareGstCertificate(new File([new Uint8Array(GST_CERTIFICATE_MAX_BYTES + 1)], "proof.pdf"))).rejects.toThrow(/2 MB/);
  });
});
