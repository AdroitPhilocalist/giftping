import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ members: [] as { user_id: string }[], mode: "test" as string | null, membershipError: null as unknown, tables: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/diary/access", () => ({ diaryEntitlementMode: async () => m.mode }));
vi.mock("@/lib/diary/reminder-settings-server", () => ({ getReminderDefaults: async () => [7] }));
vi.mock("@/lib/integrations/onesignal", () => ({ isOneSignalConfigured: () => false, sendPush: vi.fn() }));
vi.mock("@/lib/integrations/resend", () => ({ isResendConfigured: () => false, sendEmail: vi.fn() }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: (table: string) => {
  m.tables.push(table);
  const q = { select: () => q, eq: () => q, in: () => q, lte: () => q, gt: () => q, order: () => q, range: () => q,
    then: (resolve: (v: unknown) => void) => Promise.resolve(table === "diary_events" ? { data: [{ id: "event", user_id: "customer", contact_id: "person", event_date: "2026-12-08", is_recurring: false, reminder_days: [7], reminders_enabled: true, owner: { timezone: "Asia/Kolkata", is_active: true, deleted_at: null, anonymized_at: null }, contact: { name: "Sam" } }], error: null } : table === "membership_subscriptions" ? { data: m.members, error: m.membershipError } : { data: [], error: null }).then(resolve),
  }; return q;
} }) }));
import { runDiaryReminders } from "./reminders";

describe("diary reminder membership", () => {
  beforeEach(() => { m.members = []; m.mode = "test"; m.membershipError = null; m.tables = []; });
  const options = { now: new Date("2026-12-01T05:00:00Z"), appUrl: "https://example.test", dryRun: true };
  it("skips expired and nonmembers before preparing reminders", async () => {
    expect((await runDiaryReminders(options)).remindersDue).toBe(0);
    expect(m.tables).not.toContain("notification_preferences");
    expect(m.tables).not.toContain("diary_reminder_log");
  });
  it("prepares reminders again when the user has an active paid period", async () => {
    m.members = [{ user_id: "customer" }];
    expect((await runDiaryReminders(options)).remindersDue).toBe(1);
  });
  it("fails without sending when membership cannot be checked", async () => {
    m.membershipError = new Error("database down");
    await expect(runDiaryReminders(options)).rejects.toThrow("database down");
    expect(m.tables).not.toContain("diary_reminder_log");
    m.mode = null;
    await expect(runDiaryReminders(options)).rejects.toThrow(/membership mode/);
  });
});
