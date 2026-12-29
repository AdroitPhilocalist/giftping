import { z } from "zod";

export const GAME_SETTINGS_KEY = "member_game_settings";
export const gameSettingsSchema = z.object({
  enabled: z.boolean(), robinEnabled: z.boolean(), memoryEnabled: z.boolean(), catchEnabled: z.boolean().default(false),
  robinFive: z.number().int().min(0).max(100), robinTen: z.number().int().min(0).max(100), robinFifteen: z.number().int().min(0).max(100),
  memoryAttempts: z.number().int().min(3).max(12),
}).refine((s) => s.robinFive + s.robinTen + s.robinFifteen === 100, { message: "Robin's chances must add up to 100%." });
export type GameSettings = z.infer<typeof gameSettingsSchema>;
export const DEFAULT_GAME_SETTINGS: GameSettings = { enabled: true, robinEnabled: true, memoryEnabled: true, catchEnabled: false, robinFive: 60, robinTen: 30, robinFifteen: 10, memoryAttempts: 5 };
export function parseGameSettings(value: unknown): GameSettings { const result = gameSettingsSchema.safeParse(value); return result.success ? result.data : DEFAULT_GAME_SETTINGS; }
