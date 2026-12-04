import "server-only";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { requireRole } from "@/lib/auth/session";
import { fetchAllRows } from "@/lib/db/paginate";
import { addDays } from "@/lib/diary/recurrence";
import { summariseSales, type SalesData } from "@/lib/admin/sales-dashboard";

const one = <T,>(v: T | T[] | null | undefined): T | null => Array.isArray(v) ? v[0] ?? null : v ?? null;
const MAX_ROWS = 50000;
async function emptyPastEnd<T>(page: PromiseLike<{ data: T[] | null; error: { code?: string } | null }>) {
  const result = await page;
  return result.error?.code === "PGRST103" ? { data: [] as T[], error: null } : result;
}
/** Uses the administrator session and RLS. Never silently present partial financial totals. */
export async function getAdminSales(from: string, to: string, options: { includePayoutPosition?: boolean } = {}) {
  await requireRole("admin");
  const db = await createClient();
  const since = `${from}T00:00:00+05:30`;
  const until = `${addDays(to, 1)}T00:00:00+05:30`;
  const [orders, wholeRefunds, lineRefunds, settlements, payoutOverview] = await Promise.all([
    fetchAllRows((a, b) => emptyPastEnd(db.from("orders").select("id,status,total_amount,discount_amount,delivery_charge,gift_wrap_charge,gst_amount,placed_at,items:order_items(product_id,product_name,vendor_id,quantity,total_price,discount_amount,vendor:vendors(business_name),financials:order_item_financials(pricing_model,vendor_payout,commission_amount))").gte("placed_at", since).lt("placed_at", until).order("placed_at").order("id").range(a, b)), { maxRows: MAX_ROWS }),
    fetchAllRows((a, b) => emptyPastEnd(db.from("payments").select("amount,refunded_at").eq("status", "refunded").or("refund_reason.is.null,refund_reason.neq.Fully refunded by line refunds").gte("refunded_at", since).lt("refunded_at", until).order("id").range(a, b)), { maxRows: MAX_ROWS }),
    fetchAllRows((a, b) => emptyPastEnd(db.from("refunds").select("amount,processed_at").eq("status", "processed").gte("processed_at", since).lt("processed_at", until).order("id").range(a, b)), { maxRows: MAX_ROWS }),
    fetchAllRows((a, b) => emptyPastEnd(db.from("vendor_settlements").select("amount,settled_at").eq("status", "settled").gte("settled_at", since).lt("settled_at", until).order("id").range(a, b)), { maxRows: MAX_ROWS }),
    options.includePayoutPosition === false ? Promise.resolve({ rows: [], truncated: false }) : fetchAllRows((a, b) => emptyPastEnd(createAdminClient().rpc("payout_overview").order("business_name").order("vendor_id").range(a, b)), { maxRows: MAX_ROWS }),
  ]);
  if ([orders, wholeRefunds, lineRefunds, settlements, payoutOverview].some((part) => part.truncated)) throw new Error("Too many records for this period. Choose a shorter date range.");
  const data: SalesData = {
    orders: orders.rows.filter((o) => o.placed_at !== null).map((o) => ({ id: o.id, status: o.status, placedAt: o.placed_at!, total: Number(o.total_amount), discount: Number(o.discount_amount), delivery: Number(o.delivery_charge), wrapping: Number(o.gift_wrap_charge), tax: Number(o.gst_amount), items: o.items.map((i) => {
      const financials = one(i.financials);
      return { productId: i.product_id, productName: i.product_name, vendorId: i.vendor_id, vendorName: one(i.vendor)?.business_name ?? "Unknown vendor", quantity: i.quantity, total: Number(i.total_price), discount: Number(i.discount_amount), vendorAmount: financials ? Number(financials.vendor_payout) : null, margin: financials ? Number(financials.commission_amount) : null, model: financials?.pricing_model ?? null };
    }) })),
    refunds: [...wholeRefunds.rows.map((r) => ({ amount: Number(r.amount), at: r.refunded_at! })), ...lineRefunds.rows.map((r) => ({ amount: Number(r.amount), at: r.processed_at! }))],
    settlements: settlements.rows.map((s) => ({ amount: Number(s.amount), at: s.settled_at! })),
  };
  const positions = payoutOverview.rows;
  const payoutPosition = { payable: positions.reduce((sum, v) => sum + Math.max(0, Math.round(Number(v.payable) * 100) + Math.round(Number(v.open_adjustments) * 100)), 0) / 100, inHold: positions.reduce((sum, v) => sum + Math.round(Number(v.in_hold) * 100), 0) / 100 };
  return { ...summariseSales(data, from, to), payoutPosition: options.includePayoutPosition === false ? undefined : payoutPosition };
}
