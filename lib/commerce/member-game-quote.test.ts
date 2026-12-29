import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { quoteFor, type CheckoutSnapshot } from "./checkout";

const snapshot = {
  lines: [{ key: "item", vendorId: "vendor", categoryId: null, unitPrice: 1000, quantity: 1, gstRate: 25, commissionRate: 0, vendorUnitPayout: 700 }],
  settings: { deliveryCharge: 80, freeDeliveryThreshold: 2000, giftWrapCharge: 20, expressSurcharge: 0 },
  coupon: { id: "coupon", code: "SAVE20", discountType: "percentage", discountValue: 20, minOrderAmount: 0, maxDiscountAmount: null, vendorId: null, categoryId: null },
  giftPingScore: { tier: { id: "score", minScore: 10, discountPercent: 8, maxDiscountAmount: 50 } },
} as unknown as CheckoutSnapshot;

describe("member game and other checkout rewards", () => {
  it("applies the game only to products, preserving GST and vendor payout", () => {
    const quote = quoteFor(snapshot, true, undefined, "game", 15);
    expect(quote).toMatchObject({ subtotal: 1000, discount: 150, delivery: 80, giftWrap: 20, gstTotal: 170, total: 950 });
    expect(quote.lines[0]).toMatchObject({ net: 850, vendorPayout: 700, platformFundedDiscount: 150, commissionAmount: 150 });
  });
  it("does not stack the game with coupons or GiftPing Score", () => {
    expect(quoteFor(snapshot, false, undefined, "game", 10).discount).toBe(100);
    expect(quoteFor(snapshot, false, undefined, "coupon").discount).toBe(200);
    expect(quoteFor(snapshot, false, undefined, "score").discount).toBe(50);
  });
  it("allows a large reward without a rupee cap", () => {
    const expensive = { ...snapshot, lines: [{ ...snapshot.lines[0], unitPrice: 10000 }] };
    expect(quoteFor(expensive, false, undefined, "game", 15).discount).toBe(1500);
  });
});
