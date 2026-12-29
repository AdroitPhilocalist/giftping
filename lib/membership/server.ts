import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/db/admin";
import { MEMBERSHIP_SETTINGS_KEY, parseMembershipSettings } from "./settings";
import { razorpayCredentials } from "@/lib/integrations/razorpay";

export const getMembershipSettings = cache(async () => {
  const { data, error } = await createAdminClient().from("platform_settings").select("value").eq("key", MEMBERSHIP_SETTINGS_KEY).maybeSingle();
  if (error) throw error;
  return parseMembershipSettings(data?.value);
});

export async function getMembershipStatus(userId: string) {
  const key = razorpayCredentials()?.keyId;
  const mode = key?.startsWith("rzp_test_") ? "test" : key?.startsWith("rzp_live_") ? "live" : null;
  if (!mode) return { kind: "unavailable" as const };
  const { data, error } = await createAdminClient().from("membership_subscriptions").select("id,status,current_period_start,current_period_end,cancel_at_period_end,price_paise,provider_mode,provider_plan_id,created_at").eq("user_id", userId).eq("provider_mode", mode).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return { kind: "unavailable" as const };
  if (!data) return { kind: "none" as const };
  const active = data.current_period_start !== null && data.current_period_end !== null && Date.parse(data.current_period_start) <= Date.now() && Date.parse(data.current_period_end) > Date.now();
  return { kind: active ? "active" as const : "inactive" as const, subscription: data };
}
