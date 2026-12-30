/** A usable Shiprocket quote. Prices are stored in paise for exact comparisons. */
export interface RankedCourier {
  courierId: number;
  name: string;
  ratePaise: number;
  deliveryDays: number;
  rating: number | null;
}

function numeric(value: unknown): number | null {
  if ((typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** Ignore incomplete quotes rather than displaying an invented price or delivery estimate. */
export function parseCourierQuotes(response: unknown): RankedCourier[] {
  if (!response || typeof response !== "object" || Array.isArray(response)) return [];
  const data = (response as Record<string, unknown>).data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const entries = (data as Record<string, unknown>).available_courier_companies;
  if (!Array.isArray(entries)) return [];
  return entries.flatMap((value): RankedCourier[] => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const c = value as Record<string, unknown>;
    const id = numeric(c.courier_company_id);
    const rate = numeric(c.rate);
    const days = numeric(c.estimated_delivery_days);
    const rating = numeric(c.rating);
    if (id === null || !Number.isSafeInteger(id) || id <= 0 || rate === null || rate < 0 || days === null || days <= 0 || typeof c.courier_name !== "string" || !c.courier_name.trim() || c.blocked === 1 || c.blocked === "1" || c.blocked === true) return [];
    const ratePaise = Math.round(rate * 100);
    if (!Number.isSafeInteger(ratePaise)) return [];
    return [{ courierId: id, name: c.courier_name.trim(), ratePaise, deliveryDays: days, rating: rating !== null && rating >= 0 ? rating : null }];
  });
}

function ratingOrder(a: RankedCourier, b: RankedCourier): number {
  return (b.rating ?? -1) - (a.rating ?? -1) || a.courierId - b.courierId;
}

export function selectDeliveryOptions(response: unknown): { cheapest: RankedCourier | null; fastest: RankedCourier | null } {
  const couriers = parseCourierQuotes(response);
  const cheapest = [...couriers].sort((a, b) => a.ratePaise - b.ratePaise || a.deliveryDays - b.deliveryDays || ratingOrder(a, b))[0] ?? null;
  const fastest = [...couriers].sort((a, b) => a.deliveryDays - b.deliveryDays || a.ratePaise - b.ratePaise || ratingOrder(a, b))[0] ?? null;
  return { cheapest, fastest };
}

/** Only allow fresh quotes that meet both the recorded shipping budget and delivery estimate. */
export function eligibleCouriers(response: unknown, promise: { maxRatePaise: number; maxDeliveryDays: number }): RankedCourier[] {
  if (!Number.isSafeInteger(promise.maxRatePaise) || promise.maxRatePaise < 0 || !Number.isFinite(promise.maxDeliveryDays) || promise.maxDeliveryDays <= 0) return [];
  return parseCourierQuotes(response)
    .filter((courier) => courier.ratePaise <= promise.maxRatePaise && courier.deliveryDays <= promise.maxDeliveryDays)
    .sort((a, b) => a.ratePaise - b.ratePaise || a.deliveryDays - b.deliveryDays || ratingOrder(a, b));
}

/** Show only couriers within both the saved shipping budget and promised estimate. */
export function dispatchOptions(response: unknown, plan: { speed: "cheapest" | "fastest"; courierRatePaise: number; etdDays: number; bufferPaise?: number }): { options: RankedCourier[]; fallback: boolean } {
  if (!Number.isSafeInteger(plan.courierRatePaise) || plan.courierRatePaise < 0 || !Number.isFinite(plan.etdDays) || plan.etdDays <= 0) return { options: [], fallback: false };
  const buffer = Number.isSafeInteger(plan.bufferPaise) && (plan.bufferPaise ?? -1) >= 0 ? plan.bufferPaise! : 500;
  const options = parseCourierQuotes(response).filter((c) => c.ratePaise <= plan.courierRatePaise + buffer && c.deliveryDays <= plan.etdDays);
  options.sort((a, b) => plan.speed === "fastest"
    ? a.deliveryDays - b.deliveryDays || a.ratePaise - b.ratePaise || ratingOrder(a, b)
    : a.ratePaise - b.ratePaise || a.deliveryDays - b.deliveryDays || ratingOrder(a, b));
  return { options, fallback: false };
}
