import { describe, expect, it } from "vitest";
import { summarisePayoutTotals } from "./payout-totals";

describe("admin payout totals", () => {
  it("separates paid and pending settlements from remaining earnings", () => {
    const result = summarisePayoutTotals([{ vendorId: "v", gross: 17500, refunded: 0, available: true }], [{ vendorId: "v", amount: 10000, status: "settled" }, { vendorId: "v", amount: 2000, status: "pending" }]);
    expect(result).toMatchObject({ expected: 17500, paid: 10000, remaining: 7500, inProgress: 2000 });
  });
  it("keeps refund overpayments separate from other vendors' balances", () => {
    const result = summarisePayoutTotals([{ vendorId: "a", gross: 100, refunded: 100, available: true }, { vendorId: "b", gross: 150, refunded: 0, available: true }], [{ vendorId: "a", amount: 100, status: "settled" }, { vendorId: "b", amount: 10, status: "failed" }]);
    expect(result).toMatchObject({ gross: 250, reversed: 100, expected: 150, paid: 100, remaining: 150, overpaid: 100 });
  });
  it("signals missing financial records", () => {
    expect(summarisePayoutTotals([{ vendorId: "a", gross: 0, refunded: 0, available: false }], []).missing).toBe(1);
  });
});
