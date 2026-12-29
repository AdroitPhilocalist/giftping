import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ key: "rzp_test_key", setting: "test" as string | null, error: null as unknown, status: "active" as string, redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/integrations/razorpay", () => ({ razorpayCredentials: () => ({ keyId: m.key, keySecret: "secret" }) }));
vi.mock("@/lib/membership/server", () => ({ getMembershipStatus: async () => ({ kind: m.status }) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.setting ? { value: m.setting } : null, error: m.error }) }) }) }) }) }));
import { diaryAccess, diaryEntitlementMode, requireDiaryAccess } from "./access";

describe("diary membership access", () => {
  beforeEach(() => { m.key = "rzp_test_key"; m.setting = "test"; m.error = null; m.status = "active"; m.redirect.mockReset(); });
  it("permits a current paid member", async () => {
    expect(await diaryAccess("member")).toBe("active");
    await requireDiaryAccess("member");
    expect(m.redirect).not.toHaveBeenCalled();
  });
  it("directs nonmembers and expired members to membership", async () => {
    for (const status of ["none", "inactive"]) {
      m.status = status;
      expect(await diaryAccess("buyer")).toBe("inactive");
      await requireDiaryAccess("buyer");
      expect(m.redirect).toHaveBeenLastCalledWith("/membership?diary=members");
    }
  });
  it("fails closed if the membership lookup or mode is unavailable", async () => {
    m.status = "unavailable";
    expect(await diaryAccess("buyer")).toBe("unavailable");
    m.status = "active"; m.setting = "live";
    expect(await diaryEntitlementMode()).toBeNull();
    expect(await diaryAccess("buyer")).toBe("unavailable");
    await requireDiaryAccess("buyer");
    expect(m.redirect).toHaveBeenCalledWith("/membership?diary=unavailable");
    m.setting = "test"; m.error = new Error("database unavailable");
    expect(await diaryAccess("buyer")).toBe("unavailable");
  });
});
