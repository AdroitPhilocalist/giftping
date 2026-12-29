import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/db/admin";
import { diaryEntitlementMode } from "@/lib/diary/access";
import { getMembershipStatus } from "@/lib/membership/server";
import { GAME_SETTINGS_KEY, parseGameSettings } from "./game-settings";

const reward = z.union([z.literal(5), z.literal(10), z.literal(15)]);
const sessionSchema = z.object({ id: z.string().uuid(), game: z.enum(["robin", "memory", "catch"]).default("robin"), reward_percent: reward.nullable(), envelope: z.number().int().min(0).max(2).nullable(), memory: z.object({ cards: z.array(z.number().int().min(0).max(2).nullable()).length(6), found: z.array(z.number().int().min(0).max(5)), pending: z.number().int().min(0).max(5).nullable(), attempts: z.number().int().nonnegative(), limit: z.number().int().min(3).max(12) }).nullable().default(null), catch: z.object({ round: z.number().int().min(0).max(6), caught: z.number().int().min(0).max(6), lane: z.number().int().min(0).max(2).nullable(), started_at: z.string().nullable(), server_now: z.string() }).nullable().optional(), odds: z.object({ five: z.number(), ten: z.number(), fifteen: z.number() }).nullable().optional(), reveal: z.object({ indices: z.array(z.number()).length(2), values: z.array(z.number()).length(2), matched: z.boolean() }).optional() });
export type GameSession = z.infer<typeof sessionSchema>;
export const gameEnabled = () => process.env.MEMBER_GAME_ENABLED === "true";
export async function getGameSettings() {
  const { data, error } = await createAdminClient().from("platform_settings").select("value").eq("key", GAME_SETTINGS_KEY).maybeSingle();
  if (error) throw new Error("Game settings unavailable");
  return parseGameSettings(data?.value);
}
/** An existing session remains available even after new games are disabled. */
export async function memberGameState(userId: string) {
  if (!gameEnabled()) return null;
  const mode = await diaryEntitlementMode();
  if (!mode || (await getMembershipStatus(userId)).kind !== "active") return null;
  const [{ data, error }, settings] = await Promise.all([createAdminClient().rpc("current_member_game", { p_user_id: userId, p_mode: mode }), getGameSettings()]);
  if (error) throw new Error("Membership game temporarily unavailable");
  const session = data === null ? null : parseGameSession(data);
  if (data !== null && !session) throw new Error("Invalid membership game data");
  if (!session && (!settings.enabled || (!settings.robinEnabled && !settings.memoryEnabled && !settings.catchEnabled))) return null;
  return { mode, session, settings };
}
export function parseGameSession(data: unknown): GameSession | null {
  const result = sessionSchema.safeParse(data);
  return result.success ? result.data : null;
}
