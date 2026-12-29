import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ snapshot: vi.fn(), quote: vi.fn(), persist: vi.fn(), live: vi.fn(), enabled: vi.fn(), game: vi.fn(), mode: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: async () => ({ id: "buyer" }) }));
vi.mock("@/lib/auth/request-ip", () => ({ getRequestIp: async () => "test" }));
vi.mock("@/lib/auth/rate-limit", () => ({ checkoutRateLimit: null, deliveryRateLimit: null, checkRateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ select: () => { const q = { eq: () => q, maybeSingle: async () => ({ data: { pincode: "110001" } }) }; return q; } }) }) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/commerce/checkout", () => ({ loadCheckoutSnapshot: m.snapshot, quoteFor: m.quote, persistOrder: m.persist }));
vi.mock("@/lib/commerce/coupons", () => ({ lookupCoupon: vi.fn() }));
vi.mock("@/lib/commerce/live-delivery", () => ({ liveDeliveryEnabled: () => true, quoteLiveDelivery: m.live }));
vi.mock("@/lib/membership/game-server", () => ({ gameEnabled: m.enabled, memberGameState: m.game }));
vi.mock("@/lib/diary/access", () => ({ diaryEntitlementMode: m.mode }));
import { placeOrderAction } from "./checkout-actions";

const vendorId = "11111111-1111-4111-8111-111111111111";
const input = { addressId: "22222222-2222-4222-8222-222222222222", idempotencyKey: "33333333-3333-4333-8333-333333333333", reviewedItems: { subtotalPaise: 50000, discountPaise: 0 }, liveDeliverySelections: [{ vendorId, speed: "cheapest" as const, courierId: 5, customerChargePaise: 10500, deliveryDays: 2 }] };
describe("live delivery checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.enabled.mockReturnValue(false); m.mode.mockResolvedValue("test"); m.game.mockResolvedValue(null);
    m.snapshot.mockResolvedValue({ lines: [{ key: "line", vendorId, vendorName: "Shop", quantity: 1, weightGrams: 500, dimensions: { lengthCm: 20, breadthCm: 15, heightCm: 10 } }], settings: { freeDeliveryThreshold: 1999, deliveryQuoteBuffer: 5 }, issues: [], couponLookupError: null });
    m.quote.mockImplementation(() => ({ subtotal: 500, discount: 0, delivery: 79, deliveryByVendor: {}, giftWrap: 0, gstTotal: 0, total: 579, couponError: null, lines: [{ key: "line", net: 500 }] }));
    m.live.mockResolvedValue({ ok: true, vendors: [{ vendorId, vendorName: "Shop", package: { weightGrams: 500, lengthCm: 20, breadthCm: 15, heightCm: 10 }, cheapest: { courierId: 5, courierRatePaise: 10000, customerChargePaise: 10500, deliveryDays: 2 }, fastest: null }] });
    m.persist.mockResolvedValue({ ok: true, orderId: "order", orderNumber: "GP-1" });
  });
  it("stores the server-verified delivery amount and selected courier", async () => {
    expect(await placeOrderAction(input)).toEqual({ orderId: "order" });
    expect(m.persist).toHaveBeenCalledWith(expect.objectContaining({ quote: expect.objectContaining({ delivery: 105, total: 605 }), liveDeliverySpeed: expect.objectContaining({ [vendorId]: expect.objectContaining({ courierId: 5, courierRatePaise: 10000 }) }) }));
  });
  it("blocks changed shipping or product prices before creating an order", async () => {
    expect((await placeOrderAction({ ...input, liveDeliverySelections: [{ ...input.liveDeliverySelections[0], customerChargePaise: 10000 }] })).error).toMatch(/delivery options changed/i);
    expect((await placeOrderAction({ ...input, reviewedItems: { subtotalPaise: 1, discountPaise: 0 } })).error).toMatch(/cart prices changed/i);
    expect(m.persist).not.toHaveBeenCalled();
  });
  it("uses the server-stored game reward and records it with the order", async () => {
    m.enabled.mockReturnValue(true);
    m.game.mockResolvedValue({ mode: "test", session: { id: "server-game", reward_percent: 15, envelope: 1 } });
    expect(await placeOrderAction({ ...input, discountChoice: "game" })).toEqual({ orderId: "order" });
    expect(m.quote).toHaveBeenCalledWith(expect.anything(), expect.anything(), undefined, "game", 15);
    expect(m.persist).toHaveBeenCalledWith(expect.objectContaining({ useCoupon: false, memberGame: { mode: "test", gameId: "server-game", useGame: true } }));
  });
  it("refuses a game discount when membership or reward is unavailable", async () => {
    m.enabled.mockReturnValue(true); m.game.mockResolvedValue(null);
    expect((await placeOrderAction({ ...input, discountChoice: "game" })).error).toMatch(/play the member game/i);
    expect(m.persist).not.toHaveBeenCalled();
  });
});
