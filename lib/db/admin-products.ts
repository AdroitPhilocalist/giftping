import "server-only";
import { createClient } from "@/lib/db/server";
import { fetchAllRows } from "@/lib/db/paginate";
import { STOCK_RANGES, type ProductFilters } from "@/lib/admin/product-filters";

export const PRODUCT_PAGE_SIZE = 24;

/** PostgREST can return 416 when a probe lands exactly after the final row. */
async function emptyPastEnd<T>(page: PromiseLike<{ data: T[] | null; error: { code?: string } | null }>) {
  const result = await page;
  return result.error?.code === "PGRST103" ? { data: [] as T[], error: null } : result;
}

/** Use the administrator's session and RLS for all catalogue and vendor-price reads. */
export async function getAdminProductCatalogue(filters: ProductFilters) {
  const db = await createClient();
  const count = (kind: "all" | "active" | "pending" | "low" | "out") => {
    let query = db.from("products").select("id", { count: "exact", head: true });
    if (kind === "active") query = query.eq("status", "active");
    if (kind === "pending") query = query.eq("status", "pending");
    if (kind === "low") query = query.eq("status", "active").gte("stock_quantity", STOCK_RANGES["low-stock"].min).lte("stock_quantity", STOCK_RANGES["low-stock"].max);
    if (kind === "out") query = query.eq("status", "active").eq("stock_quantity", 0);
    return query;
  };
  const [total, active, pending, low, out, vendors, categories, types] = await Promise.all([
    count("all"), count("active"), count("pending"), count("low"), count("out"),
    fetchAllRows((a, b) => emptyPastEnd(db.from("vendors").select("id, business_name").order("business_name").order("id").range(a, b)), { maxRows: 50000 }),
    fetchAllRows((a, b) => emptyPastEnd(db.from("categories").select("id, name").order("name").order("id").range(a, b)), { maxRows: 50000 }),
    fetchAllRows((a, b) => emptyPastEnd(db.from("product_types").select("id, name, parent_id, slug, sort_order, is_active").order("name").order("id").range(a, b)), { maxRows: 50000 }),
  ]);
  for (const result of [total, active, pending, low, out]) if (result.error) throw result.error;
  const metrics = { total: total.count ?? 0, active: active.count ?? 0, pending: pending.count ?? 0, low: low.count ?? 0, out: out.count ?? 0 };
  const optionsTruncated = vendors.truncated || categories.truncated || types.truncated;
  const query = buildProductQuery(db, filters);
  const start = (filters.page - 1) * PRODUCT_PAGE_SIZE;
  const result = filters.error ? { data: [], count: 0, error: null } : await query.range(start, start + PRODUCT_PAGE_SIZE - 1);
  const outOfRange = filters.page > 1 && result.error?.code === "PGRST103";
  if (result.error && !outOfRange) throw result.error;
  return { outOfRange, products: result.data ?? [], count: result.count ?? 0, metrics, vendors: vendors.rows, categories: categories.rows, types: types.rows, optionsTruncated };
}

/** Shared by the dashboard and CSV export so they always apply identical filters. */
function buildProductQuery(db: Awaited<ReturnType<typeof createClient>>, filters: ProductFilters) {
  let query = db.from("products").select("id, name, sku, slug, status, legacy_pricing, stock_quantity, base_price, sale_price, thumbnail_url, gst_rate, hsn_code, updated_at, total_sold, vendor:vendors(id,business_name,logo_url), category:categories(id,name), product_type:product_types(id,name), vendor_price:product_vendor_prices(unit_amount)", { count: "exact" });
  if (filters.q) {
    // Escape LIKE's own wildcard characters after removing PostgREST grammar in the parser.
    const term = filters.q.replace(/[_%\\]/g, "\\$&");
    query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%`);
  }
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.vendor) query = query.eq("vendor_id", filters.vendor);
  if (filters.category) query = query.eq("category_id", filters.category);
  if (filters.type) query = query.eq("product_type_id", filters.type);
  if (filters.occasion) query = query.contains("occasion_tags", [filters.occasion]);
  if (filters.recipient) query = query.contains("recipient_tags", [filters.recipient]);
  if (filters.stock) {
    const range = STOCK_RANGES[filters.stock];
    query = query.gte("stock_quantity", range.min);
    if (range.max !== null) query = query.lte("stock_quantity", range.max);
  }
  if (filters.image === "missing") query = query.is("thumbnail_url", null);
  if (filters.image === "present") query = query.not("thumbnail_url", "is", null);
  if (filters.tax === "missing-hsn") query = query.or("hsn_code.is.null,hsn_code.eq.");
  if (filters.tax === "has-hsn") query = query.not("hsn_code", "is", null).neq("hsn_code", "");
  if (filters.pricing) query = query.eq("legacy_pricing", filters.pricing === "legacy");
  // Use the effective customer price: sale_price when present, otherwise base_price.
  if (filters.min !== null) query = query.or(`sale_price.gte.${filters.min},and(sale_price.is.null,base_price.gte.${filters.min})`);
  if (filters.max !== null) query = query.or(`sale_price.lte.${filters.max},and(sale_price.is.null,base_price.lte.${filters.max})`);
  if (filters.min !== null || filters.max !== null) query = query.gt("base_price", 0);
  const order = filters.sort === "name" ? { col: "name" as const, asc: true }
    : filters.sort === "newest" ? { col: "created_at" as const, asc: false }
    : filters.sort === "stock-low" ? { col: "stock_quantity" as const, asc: true }
    : filters.sort === "stock-high" ? { col: "stock_quantity" as const, asc: false }
    : filters.sort === "best-selling" ? { col: "total_sold" as const, asc: false }
    : { col: "updated_at" as const, asc: false };
  return query.order(order.col, { ascending: order.asc }).order("id", { ascending: true });
}


export async function getAdminProductsForExport(filters: ProductFilters) {
  const db = await createClient();
  return fetchAllRows(async (from, to) => {
    const result = await buildProductQuery(db, filters).range(from, to);
    if (result.error?.code === "PGRST103") return { data: [], error: null };
    return result;
  }, { maxRows: 10000, pageSize: 500 });
}
