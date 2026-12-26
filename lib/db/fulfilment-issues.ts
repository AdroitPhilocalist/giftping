import { createClient } from "@/lib/db/server";

export async function getFulfilmentIssues(orderIds: string[]) {
  if (!orderIds.length) return [];
  const db = await createClient();
  const { data, error } = await db.from("vendor_fulfilment_issues").select("id,order_id,vendor_id,reason,created_at,resolved_at").in("order_id", orderIds).order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
