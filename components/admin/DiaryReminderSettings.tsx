"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Check } from "lucide-react";
import { saveDiaryReminderDefaults } from "@/lib/admin/diary-reminder-actions";
import { REMINDER_DAY_OPTIONS } from "@/lib/diary/reminder-settings";

export function DiaryReminderSettings({ initial }: { initial: number[] }) {
  const [days, setDays] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const toggle = (day: number) => { setMessage(""); setDays((old) => old.includes(day) ? old.filter((d) => d !== day) : [...old, day]); };
  return <section className="rounded-3xl border border-brand-dark/10 bg-brand-surface p-6 shadow-card sm:p-8">
    <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-accent text-brand-primary"><BellRing className="h-6 w-6" /></span><div><p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary-dark">Diary settings</p><h2 className="mt-1 font-heading text-2xl text-brand-dark">Default reminders</h2><p className="mt-2 max-w-2xl text-sm text-brand-muted">Choose when GiftPing reminds customers before an occasion. Customers may add extra reminders or turn reminders off for an occasion.</p></div></div>
    <fieldset className="mt-7"><legend className="text-sm font-semibold text-brand-dark">Days before the occasion</legend><div className="mt-3 flex flex-wrap gap-2">{REMINDER_DAY_OPTIONS.map((day) => <label key={day} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm ${days.includes(day) ? "border-brand-primary bg-brand-primary text-brand-on-primary" : "border-brand-dark/15 text-brand-dark"}`}><input type="checkbox" checked={days.includes(day)} onChange={() => toggle(day)} className="sr-only" />{days.includes(day) && <Check className="h-4 w-4" aria-hidden="true" />}{day} {day === 1 ? "day" : "days"}</label>)}</div></fieldset>
    <p className="mt-4 text-xs text-brand-muted">Choose up to six. Changes apply to future reminders for existing and new occasions; previously sent reminders are not repeated. If none are selected, only customer-selected reminders apply.</p>
    <div className="mt-6 flex flex-wrap items-center gap-4"><button type="button" disabled={pending} onClick={() => startTransition(async () => { const result = await saveDiaryReminderDefaults(days); setMessage(result.error ?? "Saved. The new schedule will be used for upcoming reminders."); if (!result.error) router.refresh(); })} className="rounded-full bg-brand-primary px-5 py-2.5 text-sm font-medium text-brand-on-primary disabled:opacity-50">{pending ? "Saving…" : "Save reminder schedule"}</button><p role="status" className="text-sm text-brand-dark">{message}</p></div>
  </section>;
}
