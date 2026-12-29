import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), revalidate: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: m.user }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ upsert: m.upsert }) }) }));
import { saveDeliverySettings } from "./delivery-settings-actions";

const valid = { freeDeliveryThreshold: "1999", deliveryQuoteBuffer: "5", deliveryCharge: "79", expressSurcharge: "99", liveCourierCheckout: true };
describe("delivery settings", () => {
  beforeEach(() => { vi.clearAllMocks(); m.user.mockResolvedValue({ id: "admin", role: "admin" }); m.upsert.mockResolvedValue({ error: null }); });
  it("saves all four validated settings together", async () => {
    expect(await saveDeliverySettings(valid)).toEqual({});
    expect(m.upsert).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ key: "free_delivery_threshold", value: 1999 }), expect.objectContaining({ key: "delivery_quote_buffer", value: 5 })]), { onConflict: "key" });
    expect(m.revalidate).toHaveBeenCalledWith("/", "layout");
  });
  it("rejects non-admins and invalid money without writing", async () => {
    m.user.mockResolvedValue({ id: "buyer", role: "customer" });
    expect((await saveDeliverySettings(valid)).error).toMatch(/admin/i);
    m.user.mockResolvedValue({ id: "admin", role: "admin" });
    for (const deliveryQuoteBuffer of ["", "-1", "1.234", "NaN"]) expect((await saveDeliverySettings({ ...valid, deliveryQuoteBuffer })).error).toBeTruthy();
    expect(m.upsert).not.toHaveBeenCalled();
  });
});
