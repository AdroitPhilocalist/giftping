import { z } from "zod";

export const VALENTINE_MOTION_KEY = "valentines_motion";
export const valentineMotionSchema = z.object({
  letterArrival: z.boolean(),
  petals: z.boolean(),
  sealGlint: z.boolean(),
}).strict();

export type ValentineMotion = z.infer<typeof valentineMotionSchema>;
export const defaultValentineMotion: ValentineMotion = { letterArrival: true, petals: true, sealGlint: true };
