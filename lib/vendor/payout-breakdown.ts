import { createAdminClient } from "@/lib/db/admin";

/** Fetch every vendor-owned line; the service client is scoped by the verified vendor ID. */
export async function getPayoutBreakdown(vendorId: string) {
  const db = createAdminClient();
  async function page(from: number) {
    return db.from("order_items").select("id, product_name, quantity, fulfilment_status, order:orders!inner(order_number,status,placed_at), financials:order_item_financials(vendor_payout,refunded_payout,settlement_id,settlement:vendor_settlements(status)), returns:return_requests(status)")
      .eq("vendor_id", vendorId).not("order.status", "in", "(created,payment_initiated,cancelled)")
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + 499);
  }
  const rows: NonNullable<Awaited<ReturnType<typeof page>>["data"]> = [];
  for (let offset = 0; ; offset += 500) {
    const result = await page(offset);
    if (result.error) throw result.error;
    rows.push(...(result.data ?? []));
    if ((result.data?.length ?? 0) < 500) break;
  }
  return rows;
}
