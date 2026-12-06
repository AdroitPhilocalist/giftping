import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), updateTag: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: mocks.user }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ upsert: mocks.upsert }) }) }));
vi.mock("@/lib/db/themes", () => ({ SITE_THEMES_TAG: "site-themes" }));
vi.mock("@/lib/theme/preview", () => ({ THEME_PREVIEW_COOKIE: "gp_theme_preview" }));
vi.mock("next/cache", () => ({ updateTag: mocks.updateTag, revalidatePath: mocks.refresh }));
import { setStorefrontChoiceAction } from "./theme-actions";

beforeEach(() => vi.clearAllMocks());

it("rejects unauthorized callers and private demo themes before writing", async () => {
  for (const user of [null, { role: "customer" }, { role: "vendor" }]) {
    mocks.user.mockResolvedValue(user);
    expect((await setStorefrontChoiceAction("valentines")).error).toBeTruthy();
  }
  mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
  expect((await setStorefrontChoiceAction("demo-night")).error).toBeTruthy();
  expect(mocks.upsert).not.toHaveBeenCalled();
});

it("reports a failed switch and invalidates the storefront cache only after a successful write", async () => {
  mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
  mocks.upsert.mockResolvedValueOnce({ error: { message: "offline" } }).mockResolvedValueOnce({ error: null });
  expect((await setStorefrontChoiceAction("native")).error).toBeTruthy();
  expect(mocks.updateTag).not.toHaveBeenCalled();
  expect(await setStorefrontChoiceAction("schedule")).toEqual({});
  expect(mocks.upsert).toHaveBeenLastCalledWith(expect.objectContaining({ key: "storefront_theme_choice", value: "schedule", updated_by: "admin" }));
  expect(mocks.updateTag).toHaveBeenCalledWith("site-themes");
});
