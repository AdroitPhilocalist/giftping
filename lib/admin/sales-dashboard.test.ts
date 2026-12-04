import { describe, expect, it } from "vitest";
import { parseSalesRange, previousSalesRange, salesDashboardCsv, summariseSales, type SalesData } from "./sales-dashboard";

const sample: SalesData = { orders: [
  { id: "1", placedAt: "2026-11-30T18:45:00Z", status: "cancelled", total: 250, discount: 20, tax: 10, delivery: 20, wrapping: 0, items: [{ productId: "p", productName: "=Danger", vendorId: "v", vendorName: "Vendor", quantity: 1, total: 250, discount: 20, vendorAmount: 150, margin: 80, model: "fixed" }] },
  { id: "2", placedAt: "2026-12-02T10:00:00Z", status: "delivered", total: 100, discount: 0, tax: 5, delivery: 0, wrapping: 0, items: [{ productId: "p", productName: "=Danger", vendorId: "v", vendorName: "Vendor", quantity: 2, total: 100, discount: 0, vendorAmount: 60, margin: 40, model: "commission" }] },
], refunds: [{ amount: 250, at: "2026-12-01T01:00:00Z" }], settlements: [{ amount: 60, at: "2026-12-02T01:00:00Z" }] };

describe("sales dashboard", () => {
  it("validates India date ranges and limits size", () => {
    expect(parseSalesRange({}, "2026-12-03")).toMatchObject({ from: "2026-11-04", to: "2026-12-03", error: null });
    expect(parseSalesRange({ from: "2026-02-30", to: "2026-03-01" }, "2026-12-03").error).toMatch(/valid/);
    expect(parseSalesRange({ from: "2026-12-02", to: "2026-12-01" }, "2026-12-03").error).toMatch(/start date/);
    expect(parseSalesRange({ from: "2025-01-01", to: "2026-12-01" }, "2026-12-03").error).toMatch(/366/);
    expect(previousSalesRange("2024-03-01", "2024-03-03")).toEqual({ from: "2024-02-27", to: "2024-02-29" });
  });
  it("keeps original paid order bookings separate from later refunds and payouts", () => {
    const s = summariseSales(sample, "2026-12-01", "2026-12-02");
    expect(s).toMatchObject({ orderCount: 2, sales: 350, average: 175, units: 3, cancelled: 1, vendorAmount: 210, margin: 120, refunds: 250, payouts: 60, tax: 15, discount: 20 });
    expect(s.daily.map((d) => [d.date, d.sales])).toEqual([["2026-12-01", 250], ["2026-12-02", 100]]);
    expect(s.products[0]).toMatchObject({ name: "=Danger", units: 3, sales: 330 });
    expect(salesDashboardCsv(s, "2026-12-01", "2026-12-02")).toContain("'=Danger");
  });
  it("reports missing financial snapshots instead of presenting a complete margin", () => {
    const s = summariseSales({ ...sample, orders: [{ ...sample.orders[0], items: [{ ...sample.orders[0].items[0], margin: null, vendorAmount: null }] }] }, "2026-12-01", "2026-12-02");
    expect(s.missingFinancials).toBe(1);
    expect(salesDashboardCsv(s, "2026-12-01", "2026-12-02")).toContain("Unavailable - missing financial snapshots");
    expect(summariseSales({ ...sample, orders: [{ ...sample.orders[0], items: [] }] }, "2026-12-01", "2026-12-02").missingFinancials).toBe(1);
  });
  it("adds paise accurately across many orders", () => {
    const orders = Array.from({ length: 1000 }, (_, i) => ({ ...sample.orders[0], id: String(i), total: 0.1, discount: 0, tax: 0, delivery: 0, wrapping: 0, items: [{ ...sample.orders[0].items[0], total: 0.1, discount: 0, vendorAmount: 0.03, margin: 0.07 }] }));
    const result = summariseSales({ orders, refunds: [], settlements: [] }, "2026-12-01", "2026-12-02");
    expect(result).toMatchObject({ sales: 100, vendorAmount: 30, margin: 70 });
  });
  it("ranks products separately by value and units without dropping high-volume items", () => {
    const lines = Array.from({ length: 25 }, (_, i) => ({ ...sample.orders[0].items[0], productId: `p${i}`, productName: `Product ${i}`, quantity: i === 24 ? 500 : 1, total: i === 24 ? 1 : 100 - i, discount: 0 }));
    const result = summariseSales({ orders: [{ ...sample.orders[0], items: lines }], refunds: [], settlements: [] }, "2026-12-01", "2026-12-02");
    expect(result.products).toHaveLength(20);
    expect(result.products.some((item) => item.id === "p24")).toBe(false);
    expect(result.productsByUnits[0].id).toBe("p24");
    expect(salesDashboardCsv(result, "2026-12-01", "2026-12-02", result)).toContain("Previous booked order value");
  });
});
