import { describe, expect, it } from "vitest";
import { vendorOrderSummary } from "./order-display";
import type { VendorOrder } from "@/lib/db/vendor-portal";

const item = (fulfilment_status: string, quantity: number) => ({ fulfilment_status, quantity }) as VendorOrder["items"][number];
describe("vendor order summary", () => {
  it("distinguishes product lines from units and requests acceptance", () => {
    expect(vendorOrderSummary({ orderStatus: "confirmed", items: [item("pending", 3)], shipment: null })).toEqual({ description: "1 product line · 3 units", status: "Awaiting acceptance", action: "Accept the order below" });
  });
  it("does not call delivered items pending when shipment data is missing", () => {
    expect(vendorOrderSummary({ orderStatus: "delivered", items: [item("delivered", 1)], shipment: null }).status).toBe("Delivered");
  });
  it("uses the shipment status when tracking is available", () => {
    const shipment = { awb_number: "123", status: "in_transit" } as VendorOrder["shipment"];
    expect(vendorOrderSummary({ orderStatus: "processing", items: [item("confirmed", 1)], shipment }).status).toBe("In transit");
  });
  it("prioritises cancellation over pending items", () => {
    expect(vendorOrderSummary({ orderStatus: "cancelled", items: [item("pending", 1)], shipment: null }).status).toBe("Cancelled");
  });
});
