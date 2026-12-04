import { describe, expect, it } from "vitest";
import { DEMO_DOMAIN, DEMO_PREFIX, makeDemoPlan, makeLineTotals } from "./demo-plan";

describe("demo data planning", () => {
  it("uses labelled fictional accounts and unambiguous catalogue keys", () => {
    const plan = makeDemoPlan();
    expect(plan.vendors.length).toBeGreaterThanOrEqual(10);
    expect(plan.products.length).toBeGreaterThan(40);
    expect(plan.orders).toHaveLength(80);
    expect(plan.corporateEnquiries).toHaveLength(5);
    expect(plan.returns).toHaveLength(6);
    expect(new Set(plan.products.map((p) => p.slug)).size).toBe(plan.products.length);
    expect(plan.products.every((p) => p.slug.startsWith(DEMO_PREFIX))).toBe(true);
    expect([...plan.buyers, ...plan.vendors, ...plan.applications].every((p) => p.email.endsWith(`@${DEMO_DOMAIN}`))).toBe(true);
    expect(plan.products.some((p) => p.vendorGstRate === 0)).toBe(true);
    expect(plan.products.some((p) => p.vendorGstRate > 0)).toBe(true);
  });
  it("uses fixed vendor payout and lets a discount reduce the margin", () => {
    expect(makeLineTotals(250, 150, 1, 10, 30)).toEqual({ total: 250, vendorPayout: 150, margin: 70, gst: 20 });
    expect(makeLineTotals(100, 150, 1, 0)).toMatchObject({ vendorPayout: 150, margin: -50 });
  });
  it("only selects available active products for orders", () => {
    const plan = makeDemoPlan();
    for (const order of plan.orders) {
      const products = order.productSlugs.map((slug) => plan.products.find((p) => p.slug === slug));
      for (const product of products) {
        expect(product).toBeDefined();
        expect(product?.status).toBe("active");
        expect(product!.stock).toBeGreaterThan(10);
      }
      if (order.stage === "partially_shipped") expect(new Set(products.map((p) => p!.vendorSlug)).size).toBeGreaterThan(1);
    }
  });
});
