import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/db/admin";
import { appBaseUrl, notifyUser } from "@/lib/notifications/notify";
import { buildDataExportEmail } from "@/lib/notifications/templates";
import { buildDataExportPdf } from "@/lib/account/export-pdf";
import { getReminderDefaults } from "@/lib/diary/reminder-settings-server";
import { effectiveReminderDays } from "@/lib/diary/reminder-settings";

export const dynamic = "force-dynamic";

const MAX_PER_HOUR = 3;

/**
 * "Download my data" (DPDP right of access). POST only, and only for the SIGNED-IN person's own id — there is no id in the request. POST (not GET) so another
 * site can't make a visitor's browser trigger it: session cookies aren't sent on cross-site POSTs. Throttled from the audit log itself (works without Redis),
 * every download is audit-logged (no personal data in the log) and the account holder is told, so a hijacked session can't quietly copy their data.
 */
export async function POST() {
  const user = await getServerUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const admin = createAdminClient();
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await admin.from("audit_logs").select("id", { count: "exact", head: true }).eq("actor_id", user.id).eq("action", "account.data_exported").gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_HOUR) return NextResponse.json({ error: "You've downloaded your data a few times in the last hour. Please try again a little later." }, { status: 429 });

  const { data, error } = await admin.rpc("export_user_data", { p_user_id: user.id });
  const result = data as { result: string; data?: unknown } | null;
  if (error || !result) {
    console.error("export_user_data failed", error);
    return NextResponse.json({ error: "We couldn't prepare your data. Please try again." }, { status: 500 });
  }
  if (result.result !== "ok") return NextResponse.json({ error: "There's no data to export for this account." }, { status: 404 });

  // Include the applicant's licence disclosure in their own data export.
  const exported = result.data && typeof result.data === "object" && !Array.isArray(result.data) ? result.data as Record<string, unknown> : null;
  if (exported) {
    const games = await admin.from("member_game_sessions").select("game,reward_percent,envelope,order_id,closed_at,created_at").eq("user_id", user.id).order("created_at");
    if (games.error && !["42P01", "PGRST205"].includes(games.error.code)) return NextResponse.json({ error: "We couldn't prepare your member game data." }, { status: 500 });
    exported.member_game_history = games.data ?? [];
    const wa = await admin.from("whatsapp_preferences").select("phone,verified_at,diary_opt_in,diary_consent_at").eq("user_id", user.id).maybeSingle();
    if (wa.error && !["42P01", "PGRST205"].includes(wa.error.code)) return NextResponse.json({ error: "We couldn't prepare your WhatsApp preferences." }, { status: 500 });
    exported.whatsapp_preferences = wa.data ?? null;
    const subscriptions = await admin.from("membership_subscriptions").select("id,status,provider_mode,price_paise,currency,current_period_start,current_period_end,cancel_at_period_end,created_at").eq("user_id", user.id).order("created_at");
    if (subscriptions.error && !["42P01", "PGRST205"].includes(subscriptions.error.code)) return NextResponse.json({ error: "We couldn't prepare your membership data. Please try again." }, { status: 500 });
    const rows = subscriptions.data ?? [];
    const payments = rows.length ? await admin.from("membership_payments").select("subscription_id,provider_payment_id,amount_paise,currency,status,period_start,period_end,created_at").in("subscription_id", rows.map((row) => row.id)) : { data: [], error: null };
    if (payments.error) return NextResponse.json({ error: "We couldn't prepare your membership payment data. Please try again." }, { status: 500 });
    exported.membership = rows.map((row) => ({ ...row, payments: (payments.data ?? []).filter((payment) => payment.subscription_id === row.id) }));
  }
  if (exported?.gifting_diary && typeof exported.gifting_diary === "object" && !Array.isArray(exported.gifting_diary)) {
    const { data: events, error: eventError } = await admin.from("diary_events").select("event_type,title,event_date,is_recurring,notes,reminder_days,reminders_enabled,is_active,contact:diary_contacts!inner(name)").eq("user_id", user.id).order("event_date");
    if (eventError) return NextResponse.json({ error: "We couldn't prepare your diary data. Please try again." }, { status: 500 });
    let defaults: number[];
    try { defaults = await getReminderDefaults(); } catch { return NextResponse.json({ error: "We couldn't prepare your reminder settings. Please try again." }, { status: 500 }); }
    exported.gifting_diary = { ...exported.gifting_diary as Record<string, unknown>, dates: (events ?? []).map((event) => ({
      person: (Array.isArray(event.contact) ? event.contact[0] : event.contact)?.name ?? null,
      type: event.event_type, title: event.title, date: event.event_date, repeats_yearly: event.is_recurring, notes: event.notes,
      reminder_days_before: effectiveReminderDays(defaults, event.reminder_days, event.is_active && event.reminders_enabled),
      reminders_on: event.is_active && event.reminders_enabled,
    })) };
  }
  if (exported?.boutique && typeof exported.boutique === "object" && !Array.isArray(exported.boutique)) {
    const { data: vendor, error: licenceError } = await admin.from("vendors").select("details:vendor_private(licence_status, licence_details)").eq("user_id", user.id).maybeSingle();
    if (licenceError) {
      console.error("Could not include vendor licence data in export", licenceError);
      return NextResponse.json({ error: "We couldn't prepare your data. Please try again." }, { status: 500 });
    }
    const details = Array.isArray(vendor?.details) ? vendor.details[0] : vendor?.details;
    exported.boutique = { ...exported.boutique as Record<string, unknown>, licence_status: details?.licence_status ?? null, licence_details: details?.licence_details ?? null };
  }

  await admin.from("audit_logs").insert({ actor_id: user.id, action: "account.data_exported", entity_type: "user", entity_id: user.id, before_data: null, after_data: null });

  const base = appBaseUrl();
  await notifyUser({
    userId: user.id,
    category: "order_updates",
    type: "data_exported",
    title: "A copy of your data was downloaded",
    message: "If this wasn't you, change your password right away.",
    linkUrl: "/account",
    push: false,
    email: buildDataExportEmail({
      firstName: (user.fullName ?? "there").split(" ")[0],
      whenLabel: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST",
      accountUrl: `${base}/account`,
      preferencesUrl: `${base}/account/notifications`,
    }),
  });

  const pdf = await buildDataExportPdf(result.data, user.fullName);
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="giftping-my-data-${day}.pdf"`,
      "cache-control": "no-store",
    },
  });
}
