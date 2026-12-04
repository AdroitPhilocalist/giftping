import { describe, expect, it } from "vitest";
import { DEFAULT_HOME_ANIMATIONS, homeAnimationsSchema, parseHomeAnimations } from "./animations";

describe("homepage animation settings", () => {
  it("uses the chosen defaults when settings are absent or malformed", () => {
    expect(parseHomeAnimations(null)).toEqual({ fairyLights: true, ribbon: false, robin: true, centerPop: false, giftUnfold: false });
    expect(parseHomeAnimations({ fairyLights: "false", ribbon: true, robin: true })).toEqual(DEFAULT_HOME_ANIMATIONS);
  });

  it("preserves existing saved choices and leaves the new effect off", () => {
    expect(parseHomeAnimations({ fairyLights: false, ribbon: true, robin: false })).toEqual({ fairyLights: false, ribbon: true, robin: false, centerPop: false, giftUnfold: false });
  });

  it("accepts each independent combination, including all on and all off", () => {
    for (const fairyLights of [true, false]) for (const ribbon of [true, false]) for (const robin of [true, false]) for (const centerPop of [true, false]) for (const giftUnfold of [true, false]) {
      const value = { fairyLights, ribbon, robin, centerPop, giftUnfold };
      expect(homeAnimationsSchema.safeParse(value).success).toBe(true);
      expect(parseHomeAnimations(value)).toEqual(value);
    }
    expect(homeAnimationsSchema.safeParse({ ...DEFAULT_HOME_ANIMATIONS, unknown: true }).success).toBe(false);
  });
});
