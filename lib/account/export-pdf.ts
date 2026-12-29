import "server-only";
import PDFDocument from "pdfkit";

type Data = Record<string, unknown>;

const PAGE = { width: 595.28, height: 841.89, margin: 48 };
const INK = "#1C1916";
const FOREST = "#0C2A1D";
const COPPER = "#B75F22";
const CREAM = "#FBF6F1";
const PEACH = "#F8E9DA";
const MUTED = "#6E6963";

const SECTIONS: Array<{ key: string; title: string; eyebrow: string; empty: string }> = [
  { key: "about_this_file", title: "About this document", eyebrow: "Your private data copy", empty: "This document was prepared as a private copy of your GiftPing data." },
  { key: "profile", title: "Your profile", eyebrow: "Account details", empty: "No profile details were recorded." },
  { key: "addresses", title: "Saved addresses", eyebrow: "Where gifts can go", empty: "You have no saved addresses yet." },
  { key: "orders", title: "Your orders", eyebrow: "Every celebration, in one place", empty: "You have not placed an order yet." },
  { key: "membership", title: "Your membership", eyebrow: "Subscriptions and payments", empty: "No membership has been recorded." },
  { key: "member_game_history", title: "Member game history", eyebrow: "Your reward draws", empty: "No member game rewards have been recorded." },
  { key: "wishlist", title: "Your wishlist", eyebrow: "Gifts you saved for later", empty: "Your wishlist is waiting for its first idea." },
  { key: "cart", title: "Your cart", eyebrow: "Currently in your basket", empty: "Your basket is empty." },
  { key: "reviews", title: "Your reviews", eyebrow: "Words you shared", empty: "You have not written a review yet." },
  { key: "product_questions", title: "Product questions", eyebrow: "Questions and answers", empty: "You have not asked a product question yet." },
  { key: "gifting_diary", title: "Your gifting diary", eyebrow: "The people and moments you remember", empty: "Your diary is ready whenever you are." },
  { key: "notifications", title: "Notifications", eyebrow: "Your GiftPing inbox", empty: "There are no notifications to show." },
  { key: "notification_preferences", title: "Notification preferences", eyebrow: "How you prefer to hear from us", empty: "No notification preferences were recorded." },
  { key: "whatsapp_preferences", title: "WhatsApp preferences", eyebrow: "Your verified number and diary reminder choice", empty: "No WhatsApp preferences were recorded." },
  { key: "rewards", title: "Rewards activity", eyebrow: "Points and moments earned", empty: "There is no rewards activity yet." },
  { key: "coupons_used", title: "Coupons used", eyebrow: "Savings you have enjoyed", empty: "You have not used a coupon yet." },
  { key: "marketing_emails", title: "Marketing emails", eyebrow: "Messages you have received", empty: "No marketing email history was recorded." },
  { key: "boutique", title: "Your boutique", eyebrow: "Business information", empty: "No boutique is connected to this account." },
];

function label(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/Gstin/g, "GSTIN")
    .replace(/Ifsc/g, "IFSC")
    .replace(/Id\b/g, "ID");
}

function valueText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not provided";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("en-IN") : String(value);
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}(T|$)/.test(value)) {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.valueOf())) return value.includes("T") ? parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST" : parsed.toLocaleDateString("en-IN", { dateStyle: "medium" });
    }
    return value.replace(/_/g, " ");
  }
  if (Array.isArray(value)) return value.map(valueText).join(", ");
  return "See details below";
}

function isRecord(value: unknown): value is Data {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

class ExportPdf {
  private readonly doc: PDFKit.PDFDocument;
  private y = PAGE.margin;
  private page = 1;

  constructor() {
    this.doc = new PDFDocument({ size: "A4", margin: PAGE.margin, bufferPages: true, info: { Title: "My GiftPing data", Author: "GiftPing" } });
  }

  async toBuffer(data: Data, fullName: string): Promise<Buffer> {
    this.cover(data, fullName);
    for (const section of SECTIONS) this.section(section, data[section.key]);
    this.addFooters();
    const chunks: Buffer[] = [];
    const output = new Promise<Buffer>((resolve, reject) => {
      this.doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      this.doc.on("end", () => resolve(Buffer.concat(chunks)));
      this.doc.on("error", reject);
    });
    this.doc.end();
    return output;
  }

  private newPage() {
    this.doc.addPage();
    this.page += 1;
    this.y = PAGE.margin;
  }

  private addFooters() {
    const range = this.doc.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index += 1) {
      this.doc.switchToPage(index);
      this.doc.save();
      this.doc.strokeColor("#E4D8CC").lineWidth(0.55).moveTo(PAGE.margin, PAGE.height - 90).lineTo(PAGE.width - PAGE.margin, PAGE.height - 90).stroke();
      this.doc.fillColor(MUTED).font("Helvetica").fontSize(7.5).text("GiftPing - Your personal data copy", PAGE.margin, PAGE.height - 81);
      this.doc.text(`Page ${index + 1} of ${range.count}`, PAGE.width - PAGE.margin - 80, PAGE.height - 81, { width: 80, align: "right" });
      this.doc.restore();
    }
  }

  private room(height: number) {
    if (this.y + height > PAGE.height - 62) this.newPage();
  }

  private cover(data: Data, fullName: string) {
    this.doc.rect(0, 0, PAGE.width, PAGE.height).fill(CREAM);
    this.doc.circle(548, 44, 178).fill(PEACH);
    this.doc.circle(540, 48, 122).fillOpacity(0.7).fill(COPPER).fillOpacity(1);
    this.doc.fillColor(FOREST).font("Times-Bold").fontSize(34).text("GiftPing", PAGE.margin, 112);
    this.doc.fillColor(COPPER).font("Helvetica-Bold").fontSize(9).text("YOUR PERSONAL DATA BOOK", PAGE.margin, 158, { characterSpacing: 1.7 });
    this.doc.fillColor(INK).font("Times-Italic").fontSize(28).text("Everything we hold,\nmade easy to understand.", PAGE.margin, 186, { lineGap: 4 });
    this.doc.fillColor(MUTED).font("Helvetica").fontSize(11).text("A clear, private record of your GiftPing account, gifting moments and preferences.", PAGE.margin, 270, { width: 350, lineGap: 4 });
    this.doc.roundedRect(PAGE.margin, 340, 390, 130, 18).fill(FOREST);
    this.doc.fillColor("#FBF6F1").font("Helvetica-Bold").fontSize(9).text("PREPARED FOR", PAGE.margin + 24, 366, { characterSpacing: 1.2 });
    this.doc.font("Times-Bold").fontSize(20).text(fullName || "GiftPing member", PAGE.margin + 24, 389);
    this.doc.font("Helvetica").fontSize(10).fillColor("#FBF6F1").fillOpacity(0.76).text(`Generated ${new Date().toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" })}`, PAGE.margin + 24, 426).fillOpacity(1);
    const count = SECTIONS.filter((section) => data[section.key] !== undefined).length;
    this.doc.fillColor(MUTED).font("Helvetica").fontSize(9).text(`${count} personal data areas included`, PAGE.margin, 522);
    this.doc.fillColor(INK).font("Times-Italic").fontSize(14).text("A private keepsake of your gifting story.", PAGE.margin, 556);
    this.doc.font("Helvetica").fontSize(8).fillColor(MUTED).text("For your eyes only. Keep this document somewhere safe.", PAGE.margin, 776);
    this.y = PAGE.height;
  }

  private section(meta: (typeof SECTIONS)[number], value: unknown) {
    this.newPage();
    this.doc.fillColor(COPPER).font("Helvetica-Bold").fontSize(8).text(meta.eyebrow.toUpperCase(), PAGE.margin, this.y, { characterSpacing: 1.3 });
    this.y += 18;
    this.doc.fillColor(FOREST).font("Times-Bold").fontSize(25).text(meta.title, PAGE.margin, this.y);
    this.y += 42;
    if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
      this.empty(meta.empty);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((entry, index) => this.card(isRecord(entry) ? entry : { item: entry }, index + 1));
    } else if (isRecord(value)) {
      this.card(value);
    } else {
      this.card({ details: value });
    }
  }

  private empty(message: string) {
    this.room(98);
    this.doc.roundedRect(PAGE.margin, this.y, PAGE.width - PAGE.margin * 2, 86, 15).fill(PEACH);
    this.doc.fillColor(FOREST).font("Times-Italic").fontSize(15).text(message, PAGE.margin + 20, this.y + 29, { width: PAGE.width - PAGE.margin * 2 - 40, align: "center" });
    this.y += 104;
  }

  private card(record: Data, number?: number) {
    const titleKey = ["order_number", "name", "product", "business_name", "category", "type", "code", "title", "person"].find((key) => typeof record[key] === "string" && record[key]);
    const title = titleKey ? valueText(record[titleKey]) : number ? `Entry ${number}` : "Details";
    const entries = Object.entries(record).filter(([key]) => key !== titleKey);
    const estimate = 64 + entries.reduce((total, [, value]) => total + (isRecord(value) || Array.isArray(value) ? 28 : Math.max(20, Math.ceil(valueText(value).length / 60) * 13)), 0);
    this.room(Math.min(estimate, 230));
    const startY = this.y;
    this.doc.roundedRect(PAGE.margin, startY, PAGE.width - PAGE.margin * 2, 1, 1).fill(COPPER);
    this.y += 14;
    this.doc.fillColor(FOREST).font("Times-Bold").fontSize(15).text(title, PAGE.margin, this.y, { width: PAGE.width - PAGE.margin * 2 });
    this.y += 23;
    for (const [key, value] of entries) {
      if (isRecord(value) || Array.isArray(value)) {
        this.nested(label(key), value);
      } else {
        this.field(label(key), valueText(value));
      }
    }
    this.y += 15;
  }

  private field(name: string, value: string) {
    const width = PAGE.width - PAGE.margin * 2;
    this.doc.font("Helvetica").fontSize(9.5);
    const height = Math.max(24, this.doc.heightOfString(value, { width: width - 142, lineGap: 2 }) + 11);
    this.room(height + 4);
    this.doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8).text(name.toUpperCase(), PAGE.margin, this.y + 4, { width: 125, characterSpacing: 0.35 });
    this.doc.fillColor(INK).font("Helvetica").fontSize(9.5).text(value, PAGE.margin + 142, this.y + 3, { width: width - 142, lineGap: 2 });
    this.doc.strokeColor("#E4D8CC").lineWidth(0.55).moveTo(PAGE.margin, this.y + height).lineTo(PAGE.width - PAGE.margin, this.y + height).stroke();
    this.y += height + 4;
  }

  private nested(name: string, value: unknown) {
    this.room(38);
    this.doc.fillColor(COPPER).font("Helvetica-Bold").fontSize(8).text(name.toUpperCase(), PAGE.margin, this.y + 8, { characterSpacing: 0.55 });
    this.y += 25;
    const items = Array.isArray(value) ? value : [value];
    if (items.length === 0) {
      this.doc.fillColor(MUTED).font("Helvetica-Oblique").fontSize(9).text("None recorded.", PAGE.margin, this.y);
      this.y += 19;
      return;
    }
    items.forEach((item, index) => {
      const content = isRecord(item) ? item : { details: item };
      this.room(38);
      this.doc.roundedRect(PAGE.margin + 8, this.y, PAGE.width - PAGE.margin * 2 - 8, 24, 8).fill(PEACH);
      this.doc.fillColor(FOREST).font("Helvetica-Bold").fontSize(9).text(`${name.slice(0, -1) || name} ${items.length > 1 ? index + 1 : ""}`.trim(), PAGE.margin + 18, this.y + 8);
      this.y += 30;
      for (const [key, entry] of Object.entries(content)) {
        if (isRecord(entry) || Array.isArray(entry)) this.nested(label(key), entry);
        else this.field(label(key), valueText(entry));
      }
      this.y += 6;
    });
  }
}

export async function buildDataExportPdf(data: unknown, fullName: string): Promise<Buffer> {
  const safeData = isRecord(data) ? data : {};
  return new ExportPdf().toBuffer(safeData, fullName);
}
