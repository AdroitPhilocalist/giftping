import { createClient } from "@/lib/db/server";

/**
 * Admin order queries run with the ADMIN'S OWN SESSION, so RLS (is_admin()) is the enforcement — not a service-role shortcut.
 * (The diary tables have no admin policy at all, so nothing here can ever read them.)
 */
import { indiaDayStart, type OrderFilters } from "@/lib/admin/order-filters";
import { ORDER_STATUS_GROUPS } from "@/lib/admin/order-statuses";

const PAGE_SIZE = 25;

export async function listAdminOrders(filters: OrderFilters) {
  const supabase = await createClient();
  const count = (statuses?: string[]) => {
    let query = supabase.from("orders").select("id", { count: "exact", head: true });
    if (statuses) query = query.in("status", statuses);
    return query;
  };
  const metricsPromise = Promise.all([
    count(), count(ORDER_STATUS_GROUPS.fulfilment), count(ORDER_STATUS_GROUPS.transit), count(["delivered"]), count(ORDER_STATUS_GROUPS.closed),
  ]);
  let query = supabase.from("orders")
    .select("id, order_number, status, total_amount, created_at, placed_at, coupon_code, customer:users ( full_name, email )", { count: "exact" });
  if (filters.status) query = ORDER_STATUS_GROUPS[filters.status] ? query.in("status", ORDER_STATUS_GROUPS[filters.status]) : query.eq("status", filters.status);
  if (filters.q) query = query.ilike("order_number", `%${filters.q}%`);
  if (filters.from && !filters.error) query = query.gte("created_at", indiaDayStart(filters.from));
  if (filters.to && !filters.error) query = query.lt("created_at", indiaDayStart(filters.to, true));
  if (filters.min !== null) query = query.gte("total_amount", filters.min);
  if (filters.max !== null) query = query.lte("total_amount", filters.max);
  if (filters.coupon === "used") query = query.not("coupon_code", "is", null).neq("coupon_code", "");
  if (filters.coupon === "none") query = query.or("coupon_code.is.null,coupon_code.eq.");
  const order = filters.sort === "total-high" ? { col: "total_amount" as const, asc: false }
    : filters.sort === "total-low" ? { col: "total_amount" as const, asc: true }
    : { col: "created_at" as const, asc: filters.sort === "oldest" };
  const [metricResults, result] = await Promise.all([
    metricsPromise,
    filters.error ? Promise.resolve({ data: [], count: 0, error: null }) : query.order(order.col, { ascending: order.asc }).order("id", { ascending: true }).range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1),
  ]);
  for (const metric of metricResults) if (metric.error) throw metric.error;
  if (result.error && result.error.code !== "PGRST103") throw result.error;
  const [all, fulfilment, transit, delivered, closed] = metricResults.map((m) => m.count ?? 0);
  return { orders: result.data ?? [], total: result.count ?? 0, pageSize: PAGE_SIZE, metrics: { all, fulfilment, transit, delivered, closed } };
}

export async function getAdminOrder(orderId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, subtotal, discount_amount, delivery_charge, gift_wrap_charge, gift_wrap_style, gst_amount, total_amount, coupon_code, gift_message,
       delivery_address, notes, placed_at, created_at,
       customer:users ( full_name, email ),
       items:order_items ( id, product_name, variant_label, quantity, unit_price, total_price, discount_amount, gst_rate, gst_amount, hsn_code, fulfilment_status, refunded_amount, returned_quantity,
         vendor:vendors ( business_name, logo_url ), financials:order_item_financials ( pricing_model, commission_rate, commission_amount, vendor_payout, refunded_commission, refunded_payout ) ),
       return_requests ( id, order_item_id, quantity, reason, details, status, decision_note, created_at ),
       refunds ( id, order_item_id, amount, status, reason, returned_quantity, restock, gateway_refund_id, failure_reason, return_request_id, created_at, processed_at ),
       payments ( id, status, amount, payment_method, razorpay_payment_id, refund_id, refund_reason, failure_reason, captured_at, refunded_at ),
       shipments ( id, status, awb_number, courier_name, tracking_url, is_return, vendor:vendors ( business_name, logo_url ),
         events:shipment_events ( id, raw_status, activity, location, occurred_at ) )`,
    )
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
