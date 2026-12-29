"use server";
import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { GAME_SETTINGS_KEY, gameSettingsSchema, type GameSettings } from "@/lib/membership/game-settings";

export async function saveGameSettings(input: GameSettings): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return { error: "Admin access required." };
  const parsed = gameSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: "Check the settings: chances must add to 100%, and attempts must be between 3 and 12." };
  const { error } = await (await createClient()).from("platform_settings").upsert({ key: GAME_SETTINGS_KEY, value: parsed.data, description: "Member checkout games and rewards", updated_by: user.id });
  if (error) return { error: "Could not save game settings." };
  revalidatePath("/", "layout");
  return {};
}
