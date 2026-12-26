"use server";
import { requireRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/db/admin";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export async function clearFulfilmentIssueAction(id: string, orderId: string): Promise<{ error?: string }> {
  const user = await requireRole("admin");
  if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(orderId).success) return { error: "Invalid report." };
  const { data, error } = await createAdminClient().from("vendor_fulfilment_issues").update({ resolved_at: new Date().toISOString(), resolved_by: user.id }).eq("id", id).eq("order_id", orderId).is("resolved_at", null).select("id").maybeSingle();
  if (error || !data) return { error: "Could not clear the report. Refresh and try again." };
  revalidatePath(`/admin/orders/${orderId}`); revalidatePath(`/orders/${orderId}`); revalidatePath("/vendor/orders");
  return {};
}
