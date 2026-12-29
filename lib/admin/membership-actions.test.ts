import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), refresh: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.refresh }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: m.user }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ upsert: m.upsert }) }) }));
import { saveMembershipSettings } from "./membership-actions";

const settings = { annualPricePaise: 9900, visible: true, purchasesEnabled: true, benefitDescriptions: [] };
describe("membership administrator settings", () => {
  beforeEach(() => { vi.clearAllMocks(); m.user.mockResolvedValue({ id: "admin", role: "admin" }); m.upsert.mockResolvedValue({ error: null }); });
  it("saves the annual price for new subscriptions", async () => {
    expect(await saveMembershipSettings(settings)).toEqual({});
    expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({ key: "membership_program", value: expect.objectContaining({ annualPricePaise: 9900 }) }));
  });
  it("does not allow non-admins or invalid prices to update the programme", async () => {
    m.user.mockResolvedValue({ id: "user", role: "customer" });
    expect((await saveMembershipSettings(settings)).error).toMatch(/admin/i);
    m.user.mockResolvedValue({ id: "admin", role: "admin" });
    expect((await saveMembershipSettings({ ...settings, annualPricePaise: -1 })).error).toBeTruthy();
    expect(m.upsert).not.toHaveBeenCalled();
  });
});
