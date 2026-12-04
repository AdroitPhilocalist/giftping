"use server";

import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { VALENTINE_MOTION_KEY, valentineMotionSchema } from "@/lib/theme/valentine-motion";

export async function saveValentineMotion(input: unknown): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (user?.role !== "admin") return { error: "Admin access required." };
  const parsed = valentineMotionSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid Valentine’s motion settings." };
  const { error } = await (await createClient()).from("platform_settings").upsert({
    key: VALENTINE_MOTION_KEY, value: parsed.data, description: "Valentine’s theme animations", updated_by: user.id,
  });
  if (error) return { error: "Could not save Valentine’s motion settings. Please try again." };
  revalidatePath("/", "layout");
  return {};
}
