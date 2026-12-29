import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ quote: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/integrations/shiprocket", () => ({ isShiprocketConfigured: () => true, fetchCourierQuote: mocks.quote }));
import { quoteLiveDelivery } from "./live-delivery";

const dims = { lengthCm: 20, breadthCm: 15, heightCm: 10 };
const courier = (id: number, rate: number, days: number) => ({ courier_company_id: id, courier_name: `Courier ${id}`, rate, estimated_delivery_days: days });
const line = (vendorId: string, net: number) => ({ vendorId, vendorName: vendorId, net, quantity: 1, weightGrams: 500, dimensions: dims });
const settings = { freeDeliveryThreshold: 1999, deliveryQuoteBuffer: 5 };

describe("live shipping quotes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ select: () => ({ in: async () => ({ data: ["a", "b", "c"].map((vendor_id) => ({ vendor_id, warehouse_address: { pincode: "700001" } })), error: null }) }) });
    mocks.quote.mockResolvedValue({ data: { available_courier_companies: [courier(1, 100, 3), courier(2, 120, 1)] } });
  });
  it("quotes each vendor separately, adds ₹5, and makes only totals above ₹1,999 free", async () => {
    const result = await quoteLiveDelivery([line("a", 1999), line("b", 2000), line("c", 1000), line("c", 900)], "110001", settings);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.vendors.map((v) => [v.vendorId, v.cheapest.customerChargePaise, v.fastest?.customerChargePaise])).toEqual([["a", 10500, 12500], ["b", 0, 0], ["c", 10500, 12500]]);
    expect(mocks.quote).toHaveBeenCalledTimes(3);
    expect(mocks.quote).toHaveBeenCalledWith(expect.objectContaining({ declaredValue: 1900, weightKg: 1, heightCm: 20 }));
  });
  it("does not call the courier when a product has no packed measurements", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await quoteLiveDelivery([{ ...line("a", 100), dimensions: null }], "110001", settings)).toMatchObject({ ok: false });
    expect(mocks.quote).not.toHaveBeenCalled();
    log.mockRestore();
  });
  it("uses an administrator's changed threshold and quote buffer", async () => {
    const result = await quoteLiveDelivery([line("a", 500), line("b", 501)], "110001", { freeDeliveryThreshold: 500, deliveryQuoteBuffer: 12.5 });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.vendors.map((v) => v.cheapest.customerChargePaise)).toEqual([11250, 0]);
  });
});
