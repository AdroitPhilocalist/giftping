import { describe, expect, it } from "vitest";
import { fixedPayoutLine, vendorUnitAmount } from "./fixed-payout";

describe("vendor pricing for product options", () => {
  it("adds option adjustments in paise", () => {
    expect(vendorUnitAmount(150.1, [20.05, -5.01])).toBe(165.14);
  });
  it("rejects invalid and non-positive agreed amounts", () => {
    expect(() => vendorUnitAmount(150, [-150])).toThrow();
    expect(() => vendorUnitAmount(150, [NaN])).toThrow();
  });
});

describe("fixed vendor payout", () => {
  it("keeps the agreed amount when GiftPing discounts the customer's price", () => {
    expect(fixedPayoutLine({ unitVendorAmount: 150, quantity: 1, customerLineTotal: 250, customerDiscount: 30 }))
      .toEqual({ vendorPayout: 150, platformMargin: 70 });
  });

  it("handles quantities and paise exactly", () => {
    expect(fixedPayoutLine({ unitVendorAmount: 150.15, quantity: 3, customerLineTotal: 750, customerDiscount: 30.01 }))
      .toEqual({ vendorPayout: 450.45, platformMargin: 269.54 });
  });

  it("exposes a negative margin instead of reducing the vendor's payout", () => {
    expect(fixedPayoutLine({ unitVendorAmount: 150, quantity: 1, customerLineTotal: 250, customerDiscount: 110 }))
      .toEqual({ vendorPayout: 150, platformMargin: -10 });
  });
});

