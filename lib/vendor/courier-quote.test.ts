import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: vi.fn(), vendor: vi.fn(), quote: vi.fn(), from: vi.fn(), rate: vi.fn(), book: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: m.user }));
vi.mock("@/lib/db/vendor-portal", () => ({ getMyVendor: m.vendor }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: m.from }) }));
vi.mock("@/lib/auth/request-ip", () => ({ getRequestIp: async () => "test" }));
vi.mock("@/lib/auth/rate-limit", () => ({ checkRateLimit: m.rate, dispatchRateLimit: null }));
vi.mock("@/lib/integrations/shiprocket", () => ({ fetchCourierQuote: m.quote, isShiprocketConfigured: () => true }));
vi.mock("@/lib/vendor/dispatch", () => ({ acceptOrder: vi.fn(), bookShipment: m.book }));
import { bookShipmentAction, getCourierQuoteAction } from "./fulfilment-actions";

const orderId = "00000000-0000-4000-8000-000000000001";
const input = { orderId, weightGrams: "750", lengthCm: "20", breadthCm: "15", heightCm: "10" };
const courierResponse = { data: { available_courier_companies: [{ courier_company_id: 5, courier_name: "Example", rate: 75 }] } };

function database(items: unknown[] = [{ fulfilment_status: "confirmed", total_price: 500, discount_amount: 25 }], delivery_speed: unknown = {}) {
  const tableData: Record<string, unknown> = { order_items: items, orders: { status: "confirmed", delivery_address: { pincode: "110001" }, delivery_speed }, vendor_private: { warehouse_address: { pincode: "700001" } }, shipments: null };
  m.from.mockImplementation((table: string) => {
    const filters: Record<string, unknown> = {};
    const result = () => ({ data: table === "order_items" && filters.vendor_id !== "vendor-1" ? [] : tableData[table], error: null });
    const builder = { select: () => builder, eq: (key: string, value: unknown) => { filters[key] = value; return builder; }, neq: () => builder, maybeSingle: async () => result(), then: (resolve: (value: unknown) => void) => Promise.resolve(result()).then(resolve) };
    return builder;
  });
}

describe("vendor courier quote preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.user.mockResolvedValue({ id: "user-1", role: "vendor" });
    m.vendor.mockResolvedValue({ id: "vendor-1", status: "approved" });
    m.rate.mockResolvedValue({ success: true });
    m.quote.mockResolvedValue(courierResponse);
    database();
  });
  it("sends owned shipment measurements and returns the unchanged response", async () => {
    const result = await getCourierQuoteAction(input);
    expect(result.quote).toEqual(courierResponse);
    expect(m.quote).toHaveBeenCalledWith({ pickupPincode: "700001", deliveryPincode: "110001", weightKg: 0.75, lengthCm: 20, breadthCm: 15, heightCm: 10, declaredValue: 475 });
  });
  it("does not call Shiprocket for another vendor's order or an unaccepted item", async () => {
    m.vendor.mockResolvedValue({ id: "other-vendor", status: "approved" });
    expect((await getCourierQuoteAction(input)).error).toBeTruthy();
    m.vendor.mockResolvedValue({ id: "vendor-1", status: "approved" });
    database([{ fulfilment_status: "pending", total_price: 500, discount_amount: 0 }]);
    expect((await getCourierQuoteAction(input)).error).toBeTruthy();
    expect(m.quote).not.toHaveBeenCalled();
  });
  it("reports provider failures rather than inventing courier options", async () => {
    m.quote.mockRejectedValue(new Error("offline"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await getCourierQuoteAction(input);
    expect(result.error).toMatch(/couldn't retrieve/i);
    expect(result.quote).toBeUndefined();
    log.mockRestore();
  });
  it("rechecks an eligible courier before allowing a live-rate order to book", async () => {
    database(undefined, { "vendor-1": { speed: "fastest", courierRatePaise: 7500, etdDays: 2 } });
    m.quote.mockResolvedValue({ data: { available_courier_companies: [{ courier_company_id: 5, courier_name: "Example", rate: 75, estimated_delivery_days: "2" }, { courier_company_id: 6, courier_name: "Costly", rate: 150, estimated_delivery_days: "2" }] } });
    m.book.mockResolvedValue({ awb: "test" });
    expect((await bookShipmentAction({ ...input, courierId: 6 })).error).toMatch(/changed/i);
    expect(m.book).not.toHaveBeenCalled();
    expect(await bookShipmentAction({ ...input, courierId: 5 })).toEqual({ awb: "test" });
    expect(m.book).toHaveBeenCalledWith(expect.objectContaining({ selectedCourierId: 5, selectedDeliveryDays: 2 }));
  });
});
