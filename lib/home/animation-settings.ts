import "server-only";
import { createAdminClient } from "@/lib/db/admin";
import { HOME_ANIMATIONS_KEY, parseHomeAnimations, type HomeAnimations } from "./animations";

// Only these public presentation choices are returned; the settings table itself is admin-only.
export async function getHomeAnimations(): Promise<{ animations: HomeAnimations; error: boolean }> {
  try {
    const { data, error } = await createAdminClient().from("platform_settings").select("value").eq("key", HOME_ANIMATIONS_KEY).maybeSingle();
    if (error) throw error;
    return { animations: parseHomeAnimations(data?.value), error: false };
  } catch (error) {
    console.error("Could not load homepage animation settings", error);
    return { animations: parseHomeAnimations(null), error: true };
  }
}
