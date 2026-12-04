import { CATEGORIES, PEOPLE, PRODUCTS, VENDORS } from "./demo-catalogue";

/** All identifiers are unmistakably demo-only; no provider request is performed here. */
export const DEMO_PREFIX = "giftping-demo-v2-";
export const DEMO_DOMAIN = "giftping.test";
export const VENDOR_SHOPS = [
  { slug: "giftping-originals", name: "GiftPing Originals", registered: true },
  { slug: "aurelia-gifts", name: "Aurelia Gifts", registered: false },
  { slug: "lumiere-keepsakes-c9cef8", name: "Lumière Keepsakes", registered: true },
  ...VENDORS.map((v, i) => ({ slug: v.slug, name: v.name, registered: i % 2 === 0 })),
];
export const statuses = ["delivered", "delivered", "delivered", "delivered", "shipped", "partially_shipped", "processing", "confirmed", "created", "cancelled"] as const;
const integerRupees = (n: number) => Math.round(n * 100) / 100;

export function makeDemoPlan() {
  const vendors = VENDOR_SHOPS.map((v, i) => ({ ...v, slug: `${DEMO_PREFIX}${v.slug}`, email: `demo.v2.vendor${String(i + 1).padStart(2, "0")}@${DEMO_DOMAIN}`, status: "approved" as const }));
  const applications = ["pending", "pending", "rejected"].map((status, i) => ({ slug: `${DEMO_PREFIX}application-${i + 1}`, name: ["Marigold Studio", "The Paper Garden", "Willow & Thread"][i], email: `demo.v2.application${i + 1}@${DEMO_DOMAIN}`, status, registered: i === 0 }));
  const products = PRODUCTS.map((p, i) => {
    const vendor = vendors.find((v) => v.slug === `${DEMO_PREFIX}${p.vendor}`);
    if (!vendor) throw new Error(`Demo vendor not defined for ${p.slug}`);
    const selling = p.sale ?? p.price;
    const vendorCost = integerRupees(Math.max(10, Math.floor(selling * (i === 4 ? 1.05 : 0.52 + (i % 4) * 0.06))));
    const status = i % 19 === 0 ? "pending" : i % 23 === 0 ? "rejected" : i % 29 === 0 ? "inactive" : "active";
    return { ...p, slug: `${DEMO_PREFIX}${p.slug}`, vendorSlug: vendor.slug, vendorCost, vendorGstRate: vendor.registered ? 18 : 0, customerGstRate: 18, selling, status, stock: status === "active" ? (i % 17 === 0 ? 0 : i % 13 === 0 ? 6 : 80 + i % 40) : 30, sku: `DEMO-V2-${String(i + 1).padStart(4, "0")}` };
  });
  const buyers = Array.from({ length: 24 }, (_, i) => ({ ...PEOPLE[i % PEOPLE.length], email: `demo.v2.customer${String(i + 1).padStart(2, "0")}@${DEMO_DOMAIN}`, demoName: `${PEOPLE[i % PEOPLE.length].first} ${PEOPLE[i % PEOPLE.length].last}${i >= PEOPLE.length ? " (Demo)" : ""}` }));
  const purchasable = products.filter((p) => p.status === "active" && p.stock > 10);
  const orders = Array.from({ length: 80 }, (_, i) => {
    const stage = statuses[i % statuses.length];
    const first = purchasable[(i * 7) % purchasable.length];
    const second = purchasable.find((p, j) => j >= (i * 3) % purchasable.length && p.vendorSlug !== first.vendorSlug) ?? purchasable.find((p) => p.vendorSlug !== first.vendorSlug);
    if (!second) throw new Error("Demo orders need at least two approved vendors with stock.");
    const daysAgo = Math.floor((i * 71) / 80);
    return { key: `${DEMO_PREFIX}order-${String(i + 1).padStart(3, "0")}`, customerEmail: buyers[i % buyers.length].email, stage, daysAgo: stage === "delivered" ? Math.max(3, daysAgo) : daysAgo, productSlugs: stage === "partially_shipped" || i % 3 === 0 ? [first.slug, second.slug] : [first.slug], quantity: i % 8 === 0 ? 2 : 1 };
  });
  const eligibleReturns = orders.filter((o) => o.stage === "delivered");
  const returns = (["requested", "approved", "rejected", "refunded", "refunded", "approved"] as const).map((status, i) => ({ orderKey: eligibleReturns[i].key, status, reason: (["quality", "damaged", "not_as_described", "wrong_item", "damaged", "other"] as const)[i] }));
  const corporateEnquiries = (["new", "contacted", "quoted", "won", "lost"] as const).map((status, i) => ({ company: ["Amberline Consulting", "Northstar Labs", "Cedarworks", "Mosaic Digital", "Evergreen Analytics"][i], email: `demo.v2.corporate${i + 1}@${DEMO_DOMAIN}`, status }));
  return { vendors, applications, products, buyers, orders, returns, corporateEnquiries, categories: CATEGORIES };
}

/** Current resale model: vendor receives the agreed gross amount per unit; coupons affect GiftPing's margin. */
export function makeLineTotals(selling: number, vendorCost: number, quantity: number, gstRate: number, discount = 0) {
  const total = integerRupees(selling * quantity);
  const vendorPayout = integerRupees(vendorCost * quantity);
  const margin = integerRupees(total - discount - vendorPayout);
  const gst = integerRupees((total - discount) * gstRate / (100 + gstRate));
  return { total, vendorPayout, margin, gst };
}
