import "server-only";
import PDFDocument from "pdfkit";

export type ApplicationPdfData = {
  id: string; businessName: string; businessType: string | null; description: string | null; tagline: string | null;
  email: string | null; phone: string | null; status: string; createdAt: string;
  gstin: string | null; certificateAvailable: boolean; pan: string | null; licenceStatus: string | null; licenceDetails: string | null;
  bankName: string | null; bankLast4: string | null; bankIfsc: string | null;
  address: { line1?: string; city?: string; state?: string; pincode?: string } | null;
};

/** The owner's review copy intentionally contains no decrypted bank account number. */
export async function buildVendorApplicationPdf(data: ApplicationPdfData): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 52, bottom: 64, left: 50, right: 50 }, bufferPages: true, info: { Title: `GiftPing vendor application - ${data.businessName}`, Author: "GiftPing" } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => { doc.on("data", (chunk: Buffer) => chunks.push(chunk)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject); });
  const width = doc.page.width - 100;
  doc.rect(0, 0, doc.page.width, 135).fill("#102d20");
  doc.fillColor("#d6a574").font("Helvetica-Bold").fontSize(9).text("GIFTPING  /  VENDOR APPLICATION", 50, 38, { width });
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(21).text(data.businessName, 50, 58, { width, height: 50, ellipsis: true });
  doc.fillColor("#d9e4dd").font("Helvetica").fontSize(9).text(`Application status: ${data.status}     |     Received: ${new Date(data.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })}`, 50, 112, { width });
  doc.y = 155;
  function section(title: string, subtitle: string) {
    if (doc.y > doc.page.height - 150) doc.addPage();
    doc.moveDown(0.5).fillColor("#b26934").font("Helvetica-Bold").fontSize(8).text(subtitle.toUpperCase(), { width, characterSpacing: 1 });
    doc.moveDown(0.25).fillColor("#102d20").font("Helvetica-Bold").fontSize(14).text(title, { width });
    doc.moveDown(0.5).strokeColor("#e7ded5").moveTo(50, doc.y).lineTo(50 + width, doc.y).stroke();
    doc.moveDown(0.55);
  }
  function row(title: string, value: string | null | undefined) {
    const shown = value?.trim() || "Not provided";
    if (doc.y > doc.page.height - 110) doc.addPage();
    doc.fillColor("#776e65").font("Helvetica-Bold").fontSize(8).text(title.toUpperCase(), { width, characterSpacing: 0.5 });
    doc.moveDown(0.25).fillColor("#252b26").font("Helvetica").fontSize(10).text(shown, { width, lineGap: 2 });
    doc.moveDown(0.65);
  }
  section("Business profile", "01 / About the boutique");
  row("Business name", data.businessName); row("Business type", data.businessType); row("Tagline", data.tagline); row("Business description", data.description);
  section("Contact details", "02 / Getting in touch"); row("Support email", data.email); row("Support phone", data.phone);
  section("Tax and product licences", "03 / Declarations"); row("GSTIN", data.gstin); row("GST certificate", data.certificateAvailable ? "Provided - available as a separate secure download in the admin dashboard." : data.gstin ? "Not on file - follow up with the applicant." : "Not applicable - GSTIN not provided."); row("PAN", data.pan);
  row("Product licence declaration", data.licenceStatus === "yes" ? "Vendor says licences or registrations are required" : data.licenceStatus === "no" ? "Vendor says none are required" : data.licenceStatus === "unsure" ? "Vendor is not sure" : "Not collected"); row("Licence details", data.licenceDetails); row("Review note", "Licence and tax information is self-declared and requires verification.");
  section("Payout details", "04 / Bank account"); row("Account holder", data.bankName); row("Account number", data.bankLast4 ? `Ending ${data.bankLast4}` : null); row("IFSC", data.bankIfsc); row("Security note", "The full account number is intentionally not included in this review copy.");
  section("Pickup address", "05 / Collection"); row("Address", data.address ? [data.address.line1, data.address.city, data.address.state, data.address.pincode].filter(Boolean).join(", ") : null);
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    // Footers live below the content margin; temporarily disable the margin so PDFKit
    // does not add a new page for each footer while iterating buffered pages.
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.strokeColor("#e7ded5").moveTo(50, doc.page.height - 46).lineTo(doc.page.width - 50, doc.page.height - 46).stroke();
    doc.font("Helvetica").fontSize(7).fillColor("#776e65").text("CONFIDENTIAL  /  GiftPing vendor application", 50, doc.page.height - 36, { width: 300, lineBreak: false });
    doc.text(`${i + 1} / ${pages.count}`, doc.page.width - 100, doc.page.height - 36, { width: 50, align: "right", lineBreak: false });
    doc.page.margins.bottom = bottomMargin;
  }
  doc.end();
  return done;
}
