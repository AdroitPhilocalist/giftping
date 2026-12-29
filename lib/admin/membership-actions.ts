"use server";
import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { MEMBERSHIP_SETTINGS_KEY, membershipSettingsSchema, type MembershipSettings } from "@/lib/membership/settings";

export async function saveMembershipSettings(input: MembershipSettings): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return { error: "Admin access required." };
  const parsed = membershipSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: "Check the price and benefit descriptions, then try again." };
  const { error } = await (await createClient()).from("platform_settings").upsert({ key: MEMBERSHIP_SETTINGS_KEY, value: parsed.data, description: "Membership annual price and public programme details", updated_by: user.id });
  if (error) return { error: "Could not save membership settings." };
  revalidatePath("/", "layout");
  return {};
}
