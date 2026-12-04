import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: mocks.user }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ upsert: mocks.upsert }) }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { saveValentineMotion } from "./valentine-motion-action";

const effects = { petals: false, sealGlint: false, letterArrival: true };
beforeEach(() => vi.clearAllMocks());

it("requires an admin and a complete set of boolean switches", async () => {
  for (const role of [null, "customer", "vendor"]) {
    mocks.user.mockResolvedValue(role && { role });
    expect((await saveValentineMotion(effects)).error).toBeTruthy();
  }
  mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
  for (const invalid of [{ petals: true }, { ...effects, sealGlint: "false" }, { ...effects, robin: true }]) {
    expect((await saveValentineMotion(invalid)).error).toBeTruthy();
  }
  expect(mocks.upsert).not.toHaveBeenCalled();
});

it("reports a failed write without refreshing the storefront", async () => {
  mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
  mocks.upsert.mockResolvedValue({ error: { message: "write failed" } });
  expect((await saveValentineMotion(effects)).error).toBeTruthy();
  expect(mocks.refresh).not.toHaveBeenCalled();
});
