import { describe, expect, it } from "vitest";
import { dueReminders } from "./recurrence";
import { effectiveReminderDays, parseReminderDefaults, reminderDefaultsSchema } from "./reminder-settings";

describe("diary reminder schedules", () => {
  it("uses 21, 14 and 7 days before when no admin setting exists", () => {
    expect(parseReminderDefaults(null)).toEqual([21, 14, 7]);
  });
  it("combines admin and customer days once and fires only on the due date", () => {
    const days = effectiveReminderDays([21, 14, 7], [7, 3, 1], true);
    expect(days).toEqual([21, 14, 7, 3, 1]);
    expect(dueReminders({ eventDate: "2026-12-25", isRecurring: true, reminderDays: days, today: "2026-12-18" })).toEqual([{ occurrence: "2026-12-25", daysBefore: 7 }]);
    expect(dueReminders({ eventDate: "2026-12-25", isRecurring: false, reminderDays: days, today: "2026-12-19" })).toEqual([]);
  });
  it("respects a customer's off switch regardless of selected days", () => {
    expect(effectiveReminderDays([21, 14, 7], [3], false)).toEqual([]);
  });
  it("allows an admin to remove defaults and rejects invalid settings", () => {
    expect(parseReminderDefaults([])).toEqual([]);
    expect(effectiveReminderDays([], [3], true)).toEqual([3]);
    expect(reminderDefaultsSchema.safeParse([7, 7]).success).toBe(false);
    expect(reminderDefaultsSchema.safeParse([0]).success).toBe(false);
    expect(() => parseReminderDefaults({ invalid: true })).toThrow();
  });
});
