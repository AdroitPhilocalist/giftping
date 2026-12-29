import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ optIn: true, active: true, claimed: true, send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/diary/access", () => ({ diaryEntitlementMode: async () => "test" }));
vi.mock("@/lib/diary/reminder-settings-server", () => ({ getReminderDefaults: async () => [7] }));
vi.mock("@/lib/integrations/onesignal", () => ({ isOneSignalConfigured: () => false, sendPush: vi.fn() }));
vi.mock("@/lib/integrations/resend", () => ({ isResendConfigured: () => false, sendEmail: vi.fn() }));
vi.mock("@/lib/whatsapp/meta", () => ({ whatsappConfigured: () => true, sendWhatsAppReminder: m.send }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: (table: string) => {
  let single = false;
  const q = {
    select: () => q, eq: () => q, in: () => q, lte: () => q, gt: () => q, order: () => q, range: () => q, limit: () => q, upsert: () => q, insert: () => q,
    maybeSingle: () => { single = true; return q; },
    then: (resolve: (v: unknown) => void) => {
      const event = { id: "event", user_id: "customer", contact_id: "person", event_date: "2026-12-08", is_recurring: false, event_type: "birthday", reminder_days: [7], reminders_enabled: true, owner: { timezone: "Asia/Kolkata", is_active: true, deleted_at: null, anonymized_at: null }, contact: { name: "Sam" } };
      const data = table === "diary_events" ? [event] : table === "membership_subscriptions" ? (single ? (m.active ? { id: "membership" } : null) : [{ user_id: "customer" }]) : table === "whatsapp_preferences" ? { phone: "+919999999999", diary_opt_in: m.optIn } : table === "diary_reminder_log" ? (m.claimed ? [{ id: "claim" }] : []) : table === "notification_preferences" || table === "gift_history" ? [] : null;
      return Promise.resolve({ data, error: null }).then(resolve);
    },
  }; return q;
} }) }));
import { runDiaryReminders } from "./reminders";

describe("WhatsApp diary reminder dispatch", () => {
  beforeEach(() => { m.optIn = true; m.active = true; m.claimed = true; m.send.mockReset().mockResolvedValue({ ok: true, id: "wamid" }); });
  const options = { now: new Date("2026-12-01T05:00:00Z"), appUrl: "https://example.test" };
  it("sends only after consent, current membership, and a unique claim", async () => {
    const summary = await runDiaryReminders(options);
    expect(m.send).toHaveBeenCalledOnce();
    expect(summary.whatsappSent).toBe(1);
  });
  it("does not send after an opt-out, expiry, or duplicate claim", async () => {
    for (const mode of ["optout", "expired", "duplicate"]) {
      m.optIn = mode !== "optout"; m.active = mode !== "expired"; m.claimed = mode !== "duplicate";
      await runDiaryReminders(options);
      expect(m.send).not.toHaveBeenCalled();
    }
  });
});
