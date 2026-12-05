"use server";
import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { DIARY_REMINDER_SETTINGS_KEY, reminderDefaultsSchema } from "@/lib/diary/reminder-settings";

export async function saveDiaryReminderDefaults(input: unknown): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return { error: "Admin access required." };
  const parsed = reminderDefaultsSchema.safeParse(input);
  if (!parsed.success) return { error: "Choose up to six different days between 1 and 60." };
  const days = [...parsed.data].sort((a, b) => b - a);
  const { error } = await (await createClient()).from("platform_settings").upsert({ key: DIARY_REMINDER_SETTINGS_KEY, value: days, description: "Default diary reminder days before each occasion", updated_by: user.id });
  if (error) return { error: "Could not save reminder settings. Please try again." };
  revalidatePath("/admin/diary-reminders");
  revalidatePath("/diary", "layout");
  return {};
}
