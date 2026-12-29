import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: vi.fn(), settings: vi.fn(), from: vi.fn(), createPlan: vi.fn(), createSub: vi.fn(), fetchSub: vi.fn(), cancel: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: m.user }));
vi.mock("@/lib/auth/rate-limit", () => ({ checkRateLimit: async () => ({ success: true }), paymentRateLimit: null }));
vi.mock("@/lib/auth/request-ip", () => ({ getRequestIp: async () => "test" }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: m.from }) }));
vi.mock("./server", () => ({ getMembershipSettings: m.settings }));
vi.mock("@/lib/diary/access", () => ({ diaryEntitlementMode: async () => "test" }));
vi.mock("@/lib/integrations/razorpay", () => ({ razorpayCredentials: () => ({ keyId: "rzp_test_example", keySecret: "secret" }), createMembershipPlan: m.createPlan, createMembershipSubscription: m.createSub, cancelMembershipSubscription: m.cancel, fetchMembershipSubscription: m.fetchSub, RazorpayError: class extends Error { status = 400; } }));
import { cancelMembershipAction, startMembershipAction } from "./actions";

function setup(existing: unknown = null, paid: unknown = null) {
  m.from.mockImplementation((table: string) => {
    let op = "select";
    const value = () => table === "membership_plan_versions" ? { data: { provider_plan_id: "plan_1" }, error: null } : op === "insert" ? { data: { id: "local-1" }, error: null } : op === "update" ? { data: { id: "local-1" }, error: null } : { data: existing, error: null };
    let checkingPaidPeriod = false;
    const q = { select: () => q, eq: () => q, neq: () => q, gt: () => { checkingPaidPeriod = true; return q; }, limit: () => q, in: () => q, insert: () => { op = "insert"; return q; }, update: () => { op = "update"; return q; }, maybeSingle: async () => checkingPaidPeriod ? { data: paid, error: null } : value(), single: async () => value(), then: (resolve: (v: unknown) => void) => Promise.resolve(value()).then(resolve) };
    return q;
  });
}
const previousEnabled = process.env.MEMBERSHIP_CHECKOUT_ENABLED;
const previousSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
describe("membership subscription start", () => {
  beforeEach(() => { vi.clearAllMocks(); process.env.MEMBERSHIP_CHECKOUT_ENABLED = "true"; process.env.RAZORPAY_WEBHOOK_SECRET = "webhook"; m.user.mockResolvedValue({ id: "buyer", fullName: "Demo", email: "demo@example.test" }); m.settings.mockResolvedValue({ annualPricePaise: 9900, purchasesEnabled: true }); m.createSub.mockResolvedValue({ id: "sub_1", status: "created" }); setup(); });
  afterEach(() => { if (previousEnabled === undefined) delete process.env.MEMBERSHIP_CHECKOUT_ENABLED; else process.env.MEMBERSHIP_CHECKOUT_ENABLED = previousEnabled; if (previousSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET; else process.env.RAZORPAY_WEBHOOK_SECRET = previousSecret; });
  it("creates a yearly subscription using the server's price and plan", async () => {
    expect(await startMembershipAction(9900)).toMatchObject({ subscriptionId: "sub_1", keyId: "rzp_test_example" });
    expect(m.createSub).toHaveBeenCalledWith("plan_1", "local-1");
  });
  it("rejects stale prices and disabled sales before contacting the gateway", async () => {
    expect((await startMembershipAction(10000)).error).toMatch(/price changed/i);
    m.settings.mockResolvedValue({ annualPricePaise: 9900, purchasesEnabled: false });
    expect((await startMembershipAction(9900)).error).toMatch(/not available/i);
    expect(m.createSub).not.toHaveBeenCalled();
  });
  it("does not create a second subscription for a current member", async () => {
    setup({ status: "active", provider_subscription_id: "sub_existing", price_paise: 9900 });
    expect((await startMembershipAction(9900)).error).toMatch(/already have/i);
    expect(m.createSub).not.toHaveBeenCalled();
  });
  it("does not allow repurchase while a cancelled subscription's paid period remains", async () => {
    setup(null, { id: "previous" });
    expect((await startMembershipAction(9900)).error).toMatch(/already have a paid membership/i);
    expect(m.createSub).not.toHaveBeenCalled();
  });
  it("schedules cancellation at the end of an already paid period", async () => {
    setup({ id: "local-1", status: "active", provider_subscription_id: "sub_1" });
    m.fetchSub.mockResolvedValue({ id: "sub_1", status: "active", current_end: Math.floor(Date.now() / 1000) + 10000 });
    m.cancel.mockResolvedValue({ id: "sub_1", status: "active" });
    expect(await cancelMembershipAction()).toEqual({});
    expect(m.cancel).toHaveBeenCalledWith("sub_1", true);
  });
  it("does not mark a subscription cancelled when the provider rejects the cancellation", async () => {
    setup({ id: "local-1", status: "active", provider_subscription_id: "sub_1" });
    m.fetchSub.mockResolvedValue({ id: "sub_1", status: "active", current_end: Math.floor(Date.now() / 1000) + 10000 });
    m.cancel.mockRejectedValue(new Error("provider unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await cancelMembershipAction()).error).toMatch(/couldn't confirm/i);
    log.mockRestore();
  });
});
