import { describe, expect, it } from "vitest";
import { parseProductFilters, productListUrl, STOCK_RANGES } from "./product-filters";

describe("admin product filters", () => {
  it("rejects PostgREST expressions and invalid options", () => {
    const f = parseProductFilters({ q: "Gift),status.eq.active%", status: "anything", vendor: "bad", page: "-3" });
    expect(f.q).toBe("Gift status.eq.active");
    expect([f.status, f.vendor, f.page]).toEqual(["", "", 1]);
  });
  it("keeps common SKU punctuation searchable", () => {
    expect(parseProductFilters({ q: "BOX_01-A.3/RED" }).q).toBe("BOX_01-A.3/RED");
  });
  it("validates price bounds instead of silently changing the query", () => {
    expect(parseProductFilters({ min: "250", max: "100" }).error).toMatch(/Minimum/);
    expect(parseProductFilters({ min: "1.234" }).error).toMatch(/valid prices/);
    expect(parseProductFilters({ min: "10.50", max: "100" })).toMatchObject({ min: 10.5, max: 100, error: null });
  });
  it("retains selected filters in pagination links", () => {
    const url = productListUrl(parseProductFilters({ q: "Gift box", stock: "low-stock", sort: "name" }), { page: 2 });
    expect(url).toBe("/admin/products?q=Gift+box&stock=low-stock&sort=name&page=2");
  });
  it("covers stock quantities at each range boundary without overlaps", () => {
    const choices = ["out-of-stock", "low-stock", "stock-11-50", "stock-51-100", "stock-over-100"] as const;
    for (const [quantity, expected] of [[0, "out-of-stock"], [1, "low-stock"], [10, "low-stock"], [11, "stock-11-50"], [50, "stock-11-50"], [51, "stock-51-100"], [100, "stock-51-100"], [101, "stock-over-100"]] as const) {
      const matches = choices.filter((choice) => {
        const range = STOCK_RANGES[choice];
        return quantity >= range.min && (range.max === null || quantity <= range.max);
      });
      expect(matches).toEqual([expected]);
      expect(parseProductFilters({ stock: expected }).stock).toBe(expected);
    }
    expect(parseProductFilters({ stock: "in-stock" }).stock).toBe("in-stock");
  });
});
