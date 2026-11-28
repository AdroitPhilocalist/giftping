"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getServerUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/db/admin";

const tierSchema = z.object({
  id: z.string().uuid(),
  minScore: z.coerce.number().int().min(0).max(100),
  discountPercent: z.coerce.number().min(0).max(25),
  maxDiscountAmount: z.coerce.number().min(0).max(100000),
  isActive: z.boolean(),
});

export async function saveGiftScoreTierAction(raw: z.input<typeof tierSchema>) {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return { error: "Admin access required." };
  const parsed = tierSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the tier values." };
  const tier = parsed.data;
  const db = createAdminClient();
  const { data: before } = await db.from("gift_score_tiers").select("min_score, discount_percent, max_discount_amount, is_active").eq("id", tier.id).maybeSingle();
  if (!before) return { error: "That tier no longer exists." };
  const { error } = await db.from("gift_score_tiers").update({ min_score: tier.minScore, discount_percent: tier.discountPercent, max_discount_amount: tier.maxDiscountAmount, is_active: tier.isActive }).eq("id", tier.id);
  if (error) return { error: error.code === "23505" ? "Each score threshold must be unique." : "Couldn't save that tier." };
  await db.from("audit_logs").insert({ actor_id: user.id, action: "gift_score.tier_changed", entity_type: "gift_score_tier", entity_id: tier.id, before_data: before as never, after_data: tier as never });
  revalidatePath("/admin/gift-score");
  revalidatePath("/checkout");
  revalidatePath("/account");
  return {};
}
