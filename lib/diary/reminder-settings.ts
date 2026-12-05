import { z } from "zod";

export const DIARY_REMINDER_SETTINGS_KEY = "diary_default_reminder_days";
export const DEFAULT_REMINDER_DAYS = [21, 14, 7];
export const REMINDER_DAY_OPTIONS = [1, 3, 7, 14, 21, 30, 45, 60];
export const reminderDefaultsSchema = z.array(z.number().int().min(1).max(60)).max(6).refine((days) => new Set(days).size === days.length, "Choose each day only once");

export function parseReminderDefaults(value: unknown): number[] {
  if (value == null) return [...DEFAULT_REMINDER_DAYS];
  const result = reminderDefaultsSchema.safeParse(value);
  if (!result.success) throw new Error("Invalid diary reminder settings");
  return [...result.data].sort((a, b) => b - a);
}

export function effectiveReminderDays(defaults: number[], extras: number[], enabled: boolean): number[] {
  return enabled ? [...new Set([...defaults, ...extras])].sort((a, b) => b - a) : [];
}
