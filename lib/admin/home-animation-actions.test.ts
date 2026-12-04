import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: mocks.user }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ upsert: mocks.upsert }) }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { saveHomeAnimationsAction } from "./home-animation-actions";

const choice = { fairyLights: false, ribbon: true, robin: true, centerPop: true, giftUnfold: true };

describe("saving homepage animations", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.upsert.mockResolvedValue({ error: null }); });
  it("rejects non-admins and malformed settings before writing", async () => {
    mocks.user.mockResolvedValue({ id: "customer", role: "customer" });
    expect(await saveHomeAnimationsAction(choice)).toEqual({ error: "Admin access required." });
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    expect(await saveHomeAnimationsAction({ ...choice, robin: "yes" })).toEqual({ error: "Invalid animation settings." });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("persists an admin's choices and refreshes the homepage", async () => {
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    expect(await saveHomeAnimationsAction(choice)).toEqual({});
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ key: "homepage_animations", value: choice, updated_by: "admin" }));
    expect(mocks.revalidate).toHaveBeenCalledWith("/");
  });
  it("reports database failures instead of claiming success", async () => {
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.upsert.mockResolvedValue({ error: { message: "failure" } });
    expect((await saveHomeAnimationsAction(choice)).error).toBeTruthy();
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
