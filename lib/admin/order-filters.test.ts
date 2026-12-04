import { describe, expect, it } from "vitest";
import { indiaDayStart, orderListUrl, parseOrderFilters } from "./order-filters";

describe("order dashboard filters", () => {
  it("validates dates and bounds without silently changing a query", () => {
    expect(parseOrderFilters({ from: "2026-02-30" }).error).toMatch(/valid dates/);
    expect(parseOrderFilters({ from: "2026-12-03", to: "2026-12-02" }).error).toMatch(/Start date/);
    expect(parseOrderFilters({ min: "200", max: "100" }).error).toMatch(/Minimum/);
    expect(parseOrderFilters({ min: "1.123" }).error).toMatch(/valid amounts/);
  });
  it("makes date boundaries inclusive in India time", () => {
    expect(indiaDayStart("2026-12-03")).toBe("2026-12-02T18:30:00.000Z");
    expect(indiaDayStart("2026-12-03", true)).toBe("2026-12-03T18:30:00.000Z");
  });
  it("preserves filters when paging and rejects unrecognised status and sort", () => {
    const filters = parseOrderFilters({ q: "GP-123%", status: "transit", from: "2026-12-01", min: "100", coupon: "used", sort: "total-high" });
    expect(orderListUrl(filters, 2)).toBe("/admin/orders?q=GP-123&status=transit&from=2026-12-01&min=100&coupon=used&sort=total-high&page=2");
    expect(parseOrderFilters({ status: "__proto__", sort: "invalid" })).toMatchObject({ status: "", sort: "newest" });
  });
});
