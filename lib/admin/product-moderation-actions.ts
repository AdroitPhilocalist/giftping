"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";

const inputSchema = z.object({ productId: z.string().uuid(), reason: z.string().trim().min(5).max(1000), hide: z.boolean() });

export async function moderateProductAction(input: unknown): Promise<{ error?: string }> {
  await requireRole("admin");
  const result = inputSchema.safeParse(input);
  if (!result.success) return { error: "Please enter a reason between 5 and 1,000 characters." };
  const { productId, reason, hide } = result.data;
  const db = await createClient();
  const { error } = await db.rpc("moderate_live_product", { p_product_id: productId, p_reason: reason, p_hide: hide });
  if (error) {
    console.error("Product moderation failed", error);
    return { error: error.message.includes("PRODUCT_NOT_LIVE") ? "This product is no longer live. Refresh the page to see its current status." : "Couldn't save the request. Please try again." };
  }
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/vendor/products");
  revalidatePath(`/vendor/products/${productId}`);
  revalidatePath("/", "layout");
  return {};
}
