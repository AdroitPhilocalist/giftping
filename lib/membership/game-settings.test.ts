import { describe, expect, it } from "vitest";
import { DEFAULT_GAME_SETTINGS, gameSettingsSchema, parseGameSettings } from "./game-settings";

describe("member game settings", () => {
  it("uses the agreed defaults and rejects invalid chances or turn limits", () => {
    expect(gameSettingsSchema.parse(DEFAULT_GAME_SETTINGS)).toEqual(DEFAULT_GAME_SETTINGS);
    expect(gameSettingsSchema.safeParse({...DEFAULT_GAME_SETTINGS, robinFive: 61}).success).toBe(false);
    expect(gameSettingsSchema.safeParse({...DEFAULT_GAME_SETTINGS, memoryAttempts: 2}).success).toBe(false);
    expect(gameSettingsSchema.safeParse({...DEFAULT_GAME_SETTINGS, memoryAttempts: 13}).success).toBe(false);
  });
  it("keeps existing saved settings when adding Catching Gifts", () => {
    const olderSettings = { ...DEFAULT_GAME_SETTINGS } as Partial<typeof DEFAULT_GAME_SETTINGS>;
    delete olderSettings.catchEnabled;
    expect(parseGameSettings(olderSettings)).toEqual({...olderSettings, catchEnabled: false});
  });
  it("falls back safely if stored configuration is malformed", () => {
    expect(parseGameSettings({enabled: true})).toEqual(DEFAULT_GAME_SETTINGS);
  });
});
