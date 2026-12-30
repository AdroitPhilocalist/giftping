import { describe, expect, it } from "vitest";
import { dispatchOptions, eligibleCouriers, parseCourierQuotes, selectDeliveryOptions } from "./courier-ranking";

const quote = (id: number, rate: number | string, days: number | string, rating: number) => ({ courier_company_id: id, courier_name: `Courier ${id}`, rate, estimated_delivery_days: days, rating });
const response = (entries: unknown[]) => ({ data: { available_courier_companies: entries } });

describe("courier quote selection", () => {
  it("uses price then speed then rating for cheapest, and speed then price then rating for fastest", () => {
    const result = selectDeliveryOptions(response([quote(1, 100, 4, 5), quote(2, 100, 3, 3), quote(3, 100, 3, 4), quote(4, 160, 1, 5), quote(5, 130, 1, 3), quote(6, 130, 1, 4)]));
    expect(result.cheapest?.courierId).toBe(3);
    expect(result.fastest?.courierId).toBe(6);
  });
  it("selects the same service when it is both cheapest and fastest", () => {
    const result = selectDeliveryOptions(response([quote(1, 90, 2, 4), quote(2, 100, 3, 5)]));
    expect(result.cheapest?.courierId).toBe(1);
    expect(result.fastest?.courierId).toBe(1);
  });
  it("does not turn missing, invalid, blocked or N/A quotes into free deliveries", () => {
    expect(parseCourierQuotes(response([{ ...quote(1, "", 2, 5) }, { ...quote(2, "N/A", 2, 5) }, { ...quote(3, 10, 2, 5), blocked: 1 }, { ...quote(4, 10, 0, 5) }, { ...quote(5, 12.34, 2, 4) }]))).toEqual([{ courierId: 5, name: "Courier 5", ratePaise: 1234, deliveryDays: 2, rating: 4 }]);
    expect(selectDeliveryOptions(null)).toEqual({ cheapest: null, fastest: null });
  });
  it("permits only fresh quotes within both the price and delivery promise", () => {
    const options = response([quote(1, 100, 2, 4), quote(2, 101, 2, 5), quote(3, 99, 3, 5), quote(4, 90, 1, 3)]);
    expect(eligibleCouriers(options, { maxRatePaise: 10000, maxDeliveryDays: 2 }).map((c) => c.courierId)).toEqual([4, 1]);
    expect(eligibleCouriers(options, { maxRatePaise: -1, maxDeliveryDays: 2 })).toEqual([]);
  });
  it("offers all qualifying couriers in the order of the customer's selected priority", () => {
    const options = response([quote(1, 102, 1, 4), quote(2, 95, 2, 3), quote(3, 106, 1, 5), quote(4, 90, 3, 5)]);
    expect(dispatchOptions(options, {speed:"cheapest",courierRatePaise:10000,bufferPaise:500,etdDays:2}).options.map(c=>c.courierId)).toEqual([2,1]);
    expect(dispatchOptions(options, {speed:"fastest",courierRatePaise:10000,bufferPaise:500,etdDays:2}).options.map(c=>c.courierId)).toEqual([1,2]);
  });
  it("uses the ₹5 buffer and offers no courier when none meets both limits", () => {
    const options = response([quote(1, 105, 2, 4), quote(2, 110, 1, 5)]);
    expect(dispatchOptions(options, { speed: "fastest", courierRatePaise: 10000, etdDays: 2 })).toMatchObject({ fallback: false, options: [{ courierId: 1 }] });
    expect(dispatchOptions(options, { speed: "fastest", courierRatePaise: 9000, etdDays: 1 })).toMatchObject({ fallback: false, options: [] });
    expect(dispatchOptions(options, { speed: "fastest", courierRatePaise: 10000, bufferPaise: 1000, etdDays: 2 }).options.map((c) => c.courierId)).toEqual([2, 1]);
  });
});
