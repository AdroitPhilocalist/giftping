"use server";

import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { HOME_ANIMATIONS_KEY, homeAnimationsSchema } from "@/lib/home/animations";

export async function saveHomeAnimationsAction(input: unknown): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return { error: "Admin access required." };
  const parsed = homeAnimationsSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid animation settings." };
  const { error } = await (await createClient()).from("platform_settings").upsert({
    key: HOME_ANIMATIONS_KEY,
    value: parsed.data,
    description: "Animations displayed on the homepage",
    updated_by: user.id,
  });
  if (error) return { error: "Could not save animation settings. Please try again." };
  revalidatePath("/");
  revalidatePath("/admin/themes");
  return {};
}
