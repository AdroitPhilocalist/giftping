import { MetricInfo } from "@/components/ui/MetricInfo";
import { Zap } from "lucide-react";
import { OrderFulfilment } from "@/components/vendor/OrderFulfilment";
import { VendorOrderDetails } from "@/components/vendor/VendorOrderDetails";
import { getVendorOrders, requireApprovedVendor } from "@/lib/db/vendor-portal";
import { isShiprocketConfigured } from "@/lib/integrations/shiprocket";
import { defaultWeightGrams } from "@/lib/vendor/dispatch";
import { formatCurrency } from "@/lib/utils/format";
import { vendorOrderSummary } from "@/lib/vendor/order-display";
import Link from "next/link";
import { getFulfilmentIssues } from "@/lib/db/fulfilment-issues";

export const metadata = { title: "Orders — GiftPing Vendor" };

export default async function VendorOrdersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { vendor } = await requireApprovedVendor();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 40) : "";
  const valid = /^[a-zA-Z0-9-]*$/.test(query);
  const normalized = query.replace(/^gp(?=\d)/i, "GP-");
  const orders = valid ? await getVendorOrders(vendor.id, normalized) : [];
  const issues = await getFulfilmentIssues(orders.map((order) => order.orderId));
  const courierEnabled = isShiprocketConfigured();

  return (
    <div>
      <h1 className="font-heading text-3xl text-brand-dark">Orders</h1>
      <p className="mt-1 text-sm text-brand-muted">
        Paid orders containing your products. Accept an order, pack it, then book a courier — the customer is kept
        up to date automatically.
      </p>

      <form action="/vendor/orders" method="get" role="search" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
        <label htmlFor="vendor-order-search" className="min-w-48 flex-1 text-sm font-medium text-brand-dark">Find an order by number
          <input id="vendor-order-search" name="q" type="search" defaultValue={query} maxLength={40} placeholder="e.g. GP-100243" className="mt-1.5 block w-full rounded-xl border border-brand-dark/20 bg-brand-light px-3 py-2.5 text-sm focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/25" />
        </label>
        <button type="submit" className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-medium text-brand-on-primary">Search</button>
        {query && <Link href="/vendor/orders" className="rounded-xl px-3 py-2.5 text-sm font-medium text-brand-primary underline underline-offset-4">Clear</Link>}
        {!valid && <p role="alert" className="w-full text-sm text-red-700">Use letters, numbers and hyphens only.</p>}
      </form>

      {valid && orders.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-brand-dark/15 p-12 text-center text-brand-muted">
          {query ? "No matching orders found. Check the order number and try again." : "No orders yet."}
        </p>
      ) : valid ? (
        <ul className="mt-6 space-y-5">
          {orders.map((order) => {
            const summary = vendorOrderSummary(order);
            const issue = issues.find((item) => item.vendor_id === vendor.id && item.order_id === order.orderId && !item.resolved_at) ?? null;
            return (
              <li key={order.orderId} className="space-y-4 rounded-2xl border border-brand-dark/10 bg-brand-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-heading text-lg text-brand-dark">{order.orderNumber}</p>
                    {order.placedAt ? <p className="text-xs text-brand-muted">{new Date(order.placedAt).toLocaleString("en-IN")}</p> : null}
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-brand-muted">Your earnings <MetricInfo term="Your earnings" /></p>
                    <p className="font-medium text-brand-dark">{formatCurrency(order.payout)}</p>
                  </div>
                </div>

                {order.deliveryPlan ? (
                  <p className="flex items-center gap-1.5 rounded-xl bg-brand-secondary/15 px-3 py-2 text-xs font-semibold text-brand-secondary-dark">
                    <Zap className="h-3.5 w-3.5" /> {order.deliveryPlan.source === "demo_backfill" ? "Demo delivery plan" : "Customer selected"}: {order.deliveryPlan.speed === "fastest" ? "Fastest" : "Lowest cost"} · about {order.deliveryPlan.etdDays} days after dispatch.
                  </p>
                ) : order.expressRequested ? (
                  <p className="flex items-center gap-1.5 rounded-xl bg-brand-secondary/15 px-3 py-2 text-xs font-semibold text-brand-secondary-dark"><Zap className="h-3.5 w-3.5" /> Customer selected Express delivery — please accept and dispatch promptly.</p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-dark/10 bg-brand-light/50 px-3 py-2.5">
                  <div className="min-w-0"><p className="text-sm font-medium text-brand-dark">{summary.description}</p><p className="truncate text-xs text-brand-muted">{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(" · ")}</p><p className="mt-2 text-xs text-brand-dark"><span className="font-semibold">{issue ? "Reported to GiftPing" : summary.status}</span> · {issue ? "Awaiting admin review" : summary.action}</p></div>
                  <VendorOrderDetails order={order} />
                </div>

                <OrderFulfilment order={order} defaultWeightGrams={defaultWeightGrams(order.weightItems)} courierEnabled={courierEnabled} issue={issue} quotePreviewEnabled={process.env.NODE_ENV !== "production" || process.env.SHIPROCKET_QUOTE_PREVIEW_ENABLED === "true"} />
              </li>
          ); })}
        </ul>
      ) : null}
    </div>
  );
}
