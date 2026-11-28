import { Zap } from "lucide-react";
import { OrderFulfilment } from "@/components/vendor/OrderFulfilment";
import { VendorOrderDetails } from "@/components/vendor/VendorOrderDetails";
import { getVendorOrders, requireApprovedVendor } from "@/lib/db/vendor-portal";
import { isShiprocketConfigured } from "@/lib/integrations/shiprocket";
import { defaultWeightGrams } from "@/lib/vendor/dispatch";
import { formatCurrency } from "@/lib/utils/format";

export const metadata = { title: "Orders — GiftPing Vendor" };

export default async function VendorOrdersPage() {
  const { vendor } = await requireApprovedVendor();
  const orders = await getVendorOrders(vendor.id);
  const courierEnabled = isShiprocketConfigured();

  return (
    <div>
      <h1 className="font-heading text-3xl text-brand-dark">Orders</h1>
      <p className="mt-1 text-sm text-brand-muted">
        Paid orders containing your products. Accept an order, pack it, then book a courier — the customer is kept
        up to date automatically.
      </p>

      {orders.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-brand-dark/15 p-12 text-center text-brand-muted">
          No orders yet.
        </p>
      ) : (
        <ul className="mt-6 space-y-5">
          {orders.map((order) => (
              <li key={order.orderId} className="space-y-4 rounded-2xl border border-brand-dark/10 bg-brand-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-heading text-lg text-brand-dark">{order.orderNumber}</p>
                    {order.placedAt ? <p className="text-xs text-brand-muted">{new Date(order.placedAt).toLocaleString("en-IN")}</p> : null}
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-brand-muted">Your earnings</p>
                    <p className="font-medium text-brand-dark">{formatCurrency(order.payout)}</p>
                  </div>
                </div>

                {order.expressRequested ? (
                  <p className="flex items-center gap-1.5 rounded-xl bg-brand-secondary/15 px-3 py-2 text-xs font-semibold text-brand-secondary-dark">
                    <Zap className="h-3.5 w-3.5" /> Customer paid for Express delivery — please accept and dispatch promptly.
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-dark/10 bg-brand-light/50 px-3 py-2.5">
                  <div className="min-w-0"><p className="text-sm font-medium text-brand-dark">{order.items.length} {order.items.length === 1 ? "item" : "items"} to fulfil</p><p className="truncate text-xs text-brand-muted">{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(" · ")}</p></div>
                  <VendorOrderDetails order={order} />
                </div>

                <OrderFulfilment order={order} defaultWeightGrams={defaultWeightGrams(order.weightItems)} courierEnabled={courierEnabled} />
              </li>
          ))}
        </ul>
      )}
    </div>
  );
}
