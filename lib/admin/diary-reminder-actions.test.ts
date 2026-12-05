import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), upsert: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: mocks.user }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ from: () => ({ upsert: mocks.upsert }) }) }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { saveDiaryReminderDefaults } from "./diary-reminder-actions";

describe("default diary reminder administration", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.upsert.mockResolvedValue({ error: null }); });
  it("rejects non-admins and invalid schedules", async () => {
    mocks.user.mockResolvedValue({ id: "customer", role: "customer" });
    expect((await saveDiaryReminderDefaults([21])).error).toBeTruthy();
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    expect((await saveDiaryReminderDefaults([0])).error).toBeTruthy();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("saves a validated schedule in descending order", async () => {
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    expect(await saveDiaryReminderDefaults([7, 21, 14])).toEqual({});
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ key: "diary_default_reminder_days", value: [21, 14, 7], updated_by: "admin" }));
    expect(mocks.revalidate).toHaveBeenCalledWith("/diary", "layout");
  });
  it("reports failed writes", async () => {
    mocks.user.mockResolvedValue({ id: "admin", role: "admin" });
    mocks.upsert.mockResolvedValue({ error: { message: "error" } });
    expect((await saveDiaryReminderDefaults([7])).error).toBeTruthy();
  });
});
