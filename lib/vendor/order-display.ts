import { SHIPMENT_STATUS_LABEL } from "@/lib/integrations/shiprocket-status";
import type { VendorOrder } from "@/lib/db/vendor-portal";

export function vendorOrderSummary(order: Pick<VendorOrder, "orderStatus" | "items" | "shipment">) {
  const lines = order.items.length;
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const description = `${lines} product ${lines === 1 ? "line" : "lines"} · ${units} ${units === 1 ? "unit" : "units"}`;
  if (order.orderStatus === "cancelled") return { description, status: "Cancelled", action: "No action needed" };
  if (order.orderStatus === "refunded") return { description, status: "Refunded", action: "No action needed" };
  if (order.shipment?.awb_number) return { description, status: SHIPMENT_STATUS_LABEL[order.shipment.status] ?? order.shipment.status.replaceAll("_", " "), action: "See shipment details below" };
  const statuses = new Set(order.items.map((item) => item.fulfilment_status));
  if (statuses.has("pending")) return { description, status: "Awaiting acceptance", action: "Accept the order below" };
  if (statuses.size === 1 && statuses.has("confirmed")) return { description, status: "Accepted", action: "Pack the order and book pickup below" };
  if (statuses.size === 1 && statuses.has("delivered")) return { description, status: "Delivered", action: "No action needed" };
  if (statuses.size === 1 && statuses.has("shipped")) return { description, status: "Shipped", action: "See order details" };
  if (statuses.size === 1 && statuses.has("returned")) return { description, status: "Returned", action: "See order details" };
  if (statuses.size === 1 && statuses.has("cancelled")) return { description, status: "Cancelled", action: "No action needed" };
  return { description, status: "Mixed item statuses", action: "See order details" };
}
