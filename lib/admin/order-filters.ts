import { ORDER_STATUSES, ORDER_STATUS_GROUPS } from "@/lib/admin/order-statuses";

type SearchParams = Record<string, string | string[] | undefined>;
const value = (v: string | string[] | undefined) => typeof v === "string" ? v : "";
const date = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const parsed = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === v;
};
const amount = (v: string) => /^(?:\d{1,8})(?:\.\d{1,2})?$/.test(v) ? Number(v) : null;
const sorts = ["newest", "oldest", "total-high", "total-low"] as const;

export function parseOrderFilters(params: SearchParams) {
  const q = value(params.q).replace(/[^A-Za-z0-9-]/g, "").slice(0, 20);
  const rawStatus = value(params.status);
  const status = (ORDER_STATUSES as readonly string[]).includes(rawStatus) || Object.hasOwn(ORDER_STATUS_GROUPS, rawStatus) ? rawStatus : "";
  const from = value(params.from).trim(); const to = value(params.to).trim();
  const minText = value(params.min).trim(); const maxText = value(params.max).trim();
  const min = amount(minText); const max = amount(maxText);
  const couponRaw = value(params.coupon); const coupon = couponRaw === "used" || couponRaw === "none" ? couponRaw : "";
  const rawSort = value(params.sort); const sort = (sorts as readonly string[]).includes(rawSort) ? rawSort : "newest";
  const rawPage = value(params.page); const page = /^\d{1,6}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const error = (from && !date(from)) || (to && !date(to)) ? "Enter valid dates." : from && to && from > to ? "Start date cannot be after end date." : (minText && min === null) || (maxText && max === null) ? "Enter valid amounts with up to two decimal places." : min !== null && max !== null && min > max ? "Minimum amount cannot be greater than maximum amount." : null;
  return { q, status, from, to, minText, maxText, min, max, coupon, sort, page, error };
}
export type OrderFilters = ReturnType<typeof parseOrderFilters>;
export function orderListUrl(filters: OrderFilters, page?: number) {
  const params = new URLSearchParams();
  const values: Record<string, string> = { q: filters.q, status: filters.status, from: filters.from, to: filters.to, min: filters.minText, max: filters.maxText, coupon: filters.coupon, sort: filters.sort === "newest" ? "" : filters.sort, page: page && page > 1 ? String(page) : "" };
  for (const [key, val] of Object.entries(values)) if (val) params.set(key, val);
  const query = params.toString();
  return `/admin/orders${query ? `?${query}` : ""}`;
}
/** Start and exclusive end of a calendar day in India. */
export function indiaDayStart(day: string, next = false) {
  const start = new Date(`${day}T00:00:00+05:30`);
  if (next) start.setUTCDate(start.getUTCDate() + 1);
  return start.toISOString();
}
