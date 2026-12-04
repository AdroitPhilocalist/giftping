import "server-only";
import sharp from "sharp";

export const GST_CERTIFICATE_BUCKET = "vendor-gst-certificates";
export const GST_CERTIFICATE_MAX_BYTES = 2 * 1024 * 1024;

/** Inspect bytes, not just the submitted MIME type. Re-encode images to strip metadata. */
export async function prepareGstCertificate(file: File): Promise<{ body: Buffer; contentType: string; extension: string }> {
  if (!file.size || file.size > GST_CERTIFICATE_MAX_BYTES) throw new Error("GST certificate must be no larger than 2 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  if (input.subarray(0, 5).toString("ascii") === "%PDF-") return { body: input, contentType: "application/pdf", extension: "pdf" };
  const isPng = input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff;
  if (!isPng && !isJpeg) throw new Error("Upload a PDF, PNG or JPEG GST certificate.");
  try {
    const body = await sharp(input, { failOn: "error", limitInputPixels: 30_000_000 }).rotate().jpeg({ quality: 85 }).toBuffer();
    if (body.length > GST_CERTIFICATE_MAX_BYTES) throw new Error("GST certificate must be no larger than 2 MB.");
    return { body, contentType: "image/jpeg", extension: "jpg" };
  } catch {
    throw new Error("The GST certificate image could not be processed. Try another image or PDF under 2 MB.");
  }
}
