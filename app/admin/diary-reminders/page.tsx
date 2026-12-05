import { DiaryReminderSettings } from "@/components/admin/DiaryReminderSettings";
import { requireRole } from "@/lib/auth/session";
import { getReminderDefaults } from "@/lib/diary/reminder-settings-server";
export const metadata = { title: "Diary reminders — GiftPing Admin" };
export default async function DiaryRemindersPage() {
  await requireRole("admin");
  const days = await getReminderDefaults();
  return <div className="space-y-6"><div><h1 className="font-heading text-3xl text-brand-dark">Diary reminders</h1><p className="mt-2 text-sm text-brand-muted">Manage the standard schedule for customers’ saved occasions.</p></div><DiaryReminderSettings initial={days} /></div>;
}
