import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ lookup: vi.fn(), update: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: m.lookup }) }), update: m.update }), rpc: m.rpc }) }));
import { processMembershipWebhook } from "./webhooks";

const charged = { event: "subscription.charged", created_at: 1767225601, payload: { subscription: { entity: { id: "sub_1", plan_id: "plan_1", current_start: 1767225600, current_end: 1798761600 } }, payment: { entity: { id: "pay_1", amount: 9900, currency: "INR", status: "captured" } } } };
describe("membership webhook processing", () => {
  beforeEach(() => { vi.clearAllMocks(); m.lookup.mockResolvedValue({ data: { id: "local" }, error: null }); m.rpc.mockResolvedValue({ data: "recorded", error: null }); });
  it("records a captured charge using the stored subscription and provider period", async () => {
    expect(await processMembershipWebhook(charged)).toBe("membership_recorded");
    expect(m.rpc).toHaveBeenCalledWith("record_membership_charge", expect.objectContaining({ p_provider_subscription_id: "sub_1", p_provider_plan_id: "plan_1", p_provider_payment_id: "pay_1", p_amount_paise: 9900 }));
  });
  it("does not treat product payments or unknown subscriptions as memberships", async () => {
    expect(await processMembershipWebhook({ event: "payment.captured" })).toBeNull();
    m.lookup.mockResolvedValue({ data: null, error: null });
    expect(await processMembershipWebhook(charged)).toBe("ignored:unknown_subscription");
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("rejects an uncaptured or incorrectly denominated charge", async () => {
    await expect(processMembershipWebhook({ ...charged, payload: { ...charged.payload, payment: { entity: { ...charged.payload.payment.entity, status: "authorized" } } } })).rejects.toThrow(/uncaptured/);
    await expect(processMembershipWebhook({ ...charged, payload: { ...charged.payload, payment: { entity: { ...charged.payload.payment.entity, currency: "USD" } } } })).rejects.toThrow(/uncaptured/);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("records failed-renewal lifecycle events without granting access", async () => {
    expect(await processMembershipWebhook({ event: "subscription.halted", created_at: 1767225602, payload: { subscription: { entity: { id: "sub_1" } } } })).toBe("membership_recorded");
    expect(m.rpc).toHaveBeenCalledWith("record_membership_lifecycle", expect.objectContaining({ p_provider_subscription_id: "sub_1", p_status: "halted" }));
  });
});
