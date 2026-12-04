import { z } from "zod";

export const homeAnimationsSchema = z.object({
  fairyLights: z.boolean(),
  ribbon: z.boolean(),
  robin: z.boolean(),
  centerPop: z.boolean().default(false),
  giftUnfold: z.boolean().default(false),
}).strict();
export type HomeAnimations = z.infer<typeof homeAnimationsSchema>;
export const DEFAULT_HOME_ANIMATIONS: HomeAnimations = { fairyLights: true, ribbon: false, robin: true, centerPop: false, giftUnfold: false };
export const HOME_ANIMATIONS_KEY = "homepage_animations";

export function parseHomeAnimations(value: unknown): HomeAnimations {
  const parsed = homeAnimationsSchema.safeParse(value);
  return parsed.success ? parsed.data : { ...DEFAULT_HOME_ANIMATIONS };
}
