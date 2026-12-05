import "server-only";
import { createAdminClient } from "@/lib/db/admin";
import { DIARY_REMINDER_SETTINGS_KEY, parseReminderDefaults } from "./reminder-settings";

export async function getReminderDefaults(): Promise<number[]> {
  const { data, error } = await createAdminClient().from("platform_settings").select("value").eq("key", DIARY_REMINDER_SETTINGS_KEY).maybeSingle();
  if (error) throw error;
  return parseReminderDefaults(data?.value);
}
