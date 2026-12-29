import { requireRole } from "@/lib/auth/session";
import { getMembershipSettings } from "@/lib/membership/server";
import { MembershipSettings } from "@/components/admin/MembershipSettings";
import { createAdminClient } from "@/lib/db/admin";
import { isRazorpayConfigured, razorpayCredentials, razorpayWebhookSecret } from "@/lib/integrations/razorpay";
export const metadata = { title: "Membership — GiftPing Admin" };
export default async function AdminMembershipPage() {
  await requireRole("admin");
  const key = razorpayCredentials()?.keyId;
  const mode = key?.startsWith("rzp_test_") ? "test" : key?.startsWith("rzp_live_") ? "live" : null;
  const [settings, members] = await Promise.all([
    getMembershipSettings(),
    mode ? createAdminClient().from("membership_subscriptions").select("id", { count: "exact", head: true }).eq("provider_mode", mode).gt("current_period_end", new Date().toISOString()) : Promise.resolve({ error: true, count: null }),
  ]);
  return <MembershipSettings initial={settings} members={members.error ? null : members.count ?? 0} checkoutConfigured={process.env.MEMBERSHIP_CHECKOUT_ENABLED === "true" && isRazorpayConfigured() && Boolean(razorpayWebhookSecret())} />;
}
