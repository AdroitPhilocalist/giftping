import { z } from "zod";
import { OCCASION_TAGS, RECIPIENT_TAGS } from "@/lib/catalog/tags";

export const PRODUCT_STATUSES = ["active", "pending", "approved", "inactive", "rejected"] as const;
// Keep the historical in-stock URL working as well as the mutually exclusive ranges.
export const STOCK_RANGES = {
  "out-of-stock": { min: 0, max: 0 },
  "low-stock": { min: 1, max: 10 },
  "stock-11-50": { min: 11, max: 50 },
  "stock-51-100": { min: 51, max: 100 },
  "stock-over-100": { min: 101, max: null },
  "in-stock": { min: 1, max: null },
} as const;
export const STOCK_FILTERS = ["out-of-stock", "low-stock", "stock-11-50", "stock-51-100", "stock-over-100", "in-stock"] as const;
export const PRODUCT_SORTS = ["updated", "newest", "name", "stock-low", "stock-high", "best-selling"] as const;
export type ProductSort = typeof PRODUCT_SORTS[number];
export type SearchParams = Record<string, string | string[] | undefined>;

const item = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
const option = <T extends readonly string[]>(value: string, choices: T): T[number] | "" => (choices as readonly string[]).includes(value) ? value as T[number] : "";
const uuid = (value: string) => z.string().uuid().safeParse(value).success ? value : "";
const amount = (value: string): number | null => /^(?:\d{1,8})(?:\.\d{1,2})?$/.test(value) ? Number(value) : null;

/** URL input is untrusted. Do not allow PostgREST filter syntax in the search expression. */
export function parseProductFilters(params: SearchParams) {
  const q = item(params.q).replace(/[^\p{L}\p{N}\s_.\/#\-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const minText = item(params.min).trim();
  const maxText = item(params.max).trim();
  const min = amount(minText);
  const max = amount(maxText);
  const rawPage = item(params.page);
  const page = /^\d{1,6}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const error = (minText && min === null) || (maxText && max === null) ? "Enter valid prices with up to two decimal places." : min !== null && max !== null && min > max ? "Minimum price cannot be greater than maximum price." : null;
  return {
    q, status: option(item(params.status), PRODUCT_STATUSES), stock: option(item(params.stock), STOCK_FILTERS),
    vendor: uuid(item(params.vendor)), category: uuid(item(params.category)), type: uuid(item(params.type)),
    occasion: option(item(params.occasion), OCCASION_TAGS), recipient: option(item(params.recipient), RECIPIENT_TAGS),
    image: option(item(params.image), ["missing", "present"] as const),
    tax: option(item(params.tax), ["missing-hsn", "has-hsn"] as const),
    pricing: option(item(params.pricing), ["legacy", "fixed"] as const),
    minText, maxText, min, max, error, page,
    sort: option(item(params.sort), PRODUCT_SORTS) || "updated" as ProductSort,
  };
}

export type ProductFilters = ReturnType<typeof parseProductFilters>;

/** Keep active filters when paging or linking to a product and back. */
export function productListUrl(filters: ProductFilters, overrides: Record<string, string | number | undefined> = {}) {
  const values: Record<string, string | number | undefined> = {
    q: filters.q, status: filters.status, stock: filters.stock, vendor: filters.vendor, category: filters.category,
    type: filters.type, occasion: filters.occasion, recipient: filters.recipient, image: filters.image, tax: filters.tax,
    pricing: filters.pricing, min: filters.minText, max: filters.maxText, sort: filters.sort === "updated" ? "" : filters.sort,
    page: filters.page === 1 ? "" : filters.page, ...overrides,
  };
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== "") search.set(key, String(value));
  const query = search.toString();
  return `/admin/products${query ? `?${query}` : ""}`;
}
