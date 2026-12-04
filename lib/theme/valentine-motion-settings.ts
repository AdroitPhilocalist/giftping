import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/db/admin";
import { defaultValentineMotion, VALENTINE_MOTION_KEY, valentineMotionSchema } from "./valentine-motion";

export const getValentineMotion = cache(async () => {
  try {
    const { data, error } = await createAdminClient().from("platform_settings").select("value")
      .eq("key", VALENTINE_MOTION_KEY).maybeSingle();
    if (error) throw error;
    const effects = data ? valentineMotionSchema.parse(data.value) : defaultValentineMotion;
    return { effects, error: false };
  } catch (error) {
    console.error("Could not load Valentine’s motion settings", error);
    return { effects: { letterArrival: false, petals: false, sealGlint: false }, error: true };
  }
});
