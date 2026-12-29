import Link from "next/link";
import { MarketingConsentCard } from "@/components/shop/MarketingConsentCard";
import { NotificationToggle } from "@/components/shop/NotificationToggle";
import { PushControls } from "@/components/shop/PushControls";
import { NOTIFICATION_CATEGORIES } from "@/lib/account/notification-categories";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { diaryAccess } from "@/lib/diary/access";
import { whatsappConfigured } from "@/lib/whatsapp/meta";
import { WhatsAppDiarySettings } from "@/components/shop/WhatsAppDiarySettings";

export const metadata = { title: "Notification settings — GiftPing" };

export default async function NotificationSettingsPage() {
  const user = await requireRole("customer", "vendor", "admin");
  const { data } = await (await createClient()).from("notification_preferences").select("category, email_enabled, push_enabled").eq("user_id", user.id);
  const prefs = new Map((data ?? []).map((p) => [p.category, p]));
  // Marketing consent: the current switch + when it last changed (both the user's own rows, read under their own session/RLS).
  const supabase = await createClient();
  const [{ data: me }, { data: lastChange }] = await Promise.all([
    supabase.from("users").select("marketing_opt_in").eq("id", user.id).maybeSingle(),
    supabase.from("marketing_consent_log").select("action, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const changedLabel = lastChange ? `${lastChange.action === "granted" ? "You turned this on" : "You turned this off"} on ${new Date(lastChange.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.` : null;
  const [wa, membership] = await Promise.all([createAdminClient().from("whatsapp_preferences").select("phone,diary_opt_in").eq("user_id", user.id).maybeSingle(), diaryAccess(user.id)]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <Link href="/account" className="text-sm text-brand-muted hover:underline">← My Account</Link>
      <h1 className="account-page-heading mt-2 font-heading text-3xl text-brand-dark">Notification settings</h1>
      <p className="mt-1 text-sm text-brand-muted">Choose which emails you&apos;d like. You&apos;ll always see updates inside GiftPing, and order emails about payments and delivery are important — keep those on.</p>
      <MarketingConsentCard initialOn={me?.marketing_opt_in ?? false} changedLabel={changedLabel} />
      <WhatsAppDiarySettings initialPhone={wa.data?.phone ?? null} initialEnabled={wa.data?.diary_opt_in ?? false} member={membership === "active"} ready={!wa.error && whatsappConfigured()} />
      <PushControls />
      <ul className="mt-6 divide-y divide-brand-dark/10 rounded-2xl border border-brand-dark/10 bg-brand-surface">
        {NOTIFICATION_CATEGORIES.map((c) => (
          <NotificationToggle key={c.key} category={c.key} label={c.label} hint={c.hint} initialEmail={prefs.get(c.key)?.email_enabled ?? true} initialPush={prefs.get(c.key)?.push_enabled ?? true} />
        ))}
      </ul>
    </div>
  );
}
