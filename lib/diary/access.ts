import "server-only";
import { redirect } from "next/navigation";
import { getMembershipStatus } from "@/lib/membership/server";
import { createAdminClient } from "@/lib/db/admin";
import { razorpayCredentials } from "@/lib/integrations/razorpay";

/** The database policy's mode and this deployment's keys must agree. */
export async function diaryEntitlementMode(): Promise<"test" | "live" | null> {
  const key = razorpayCredentials()?.keyId;
  const mode = key?.startsWith("rzp_test_") ? "test" : key?.startsWith("rzp_live_") ? "live" : null;
  if (!mode) return null;
  const { data, error } = await createAdminClient().from("platform_settings").select("value").eq("key", "membership_entitlement_mode").maybeSingle();
  return !error && data?.value === mode ? mode : null;
}

export async function diaryAccess(userId: string): Promise<"active" | "inactive" | "unavailable"> {
  if (!await diaryEntitlementMode()) return "unavailable";
  const status = await getMembershipStatus(userId);
  return status.kind === "active" ? "active" : status.kind === "unavailable" ? "unavailable" : "inactive";
}

export async function requireDiaryAccess(userId: string): Promise<void> {
  const access = await diaryAccess(userId);
  if (access !== "active") redirect(access === "unavailable" ? "/membership?diary=unavailable" : "/membership?diary=members");
}
