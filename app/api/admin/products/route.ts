import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/session";
import { parseProductFilters } from "@/lib/admin/product-filters";
import { getAdminProductsForExport } from "@/lib/db/admin-products";
import { productCsvCell } from "@/lib/admin/product-export";

export const dynamic = "force-dynamic";
const one = <T,>(value: T | T[] | null | undefined): T | null => Array.isArray(value) ? value[0] ?? null : value ?? null;

/** Same filters as the catalogue, with no service-role access or silent truncation. */
export async function GET(request: Request) {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const filters = parseProductFilters(Object.fromEntries(new URL(request.url).searchParams));
  if (filters.error) return NextResponse.json({ error: filters.error }, { status: 400 });
  try {
    const result = await getAdminProductsForExport(filters);
    if (result.truncated) return NextResponse.json({ error: "More than 10,000 products match. Narrow the filters and try again." }, { status: 413 });
    const header = ["Product", "SKU", "Vendor", "Category", "Product type", "Status", "Stock", "MRP (INR)", "Customer price (INR)", "Vendor amount (INR)", "Customer GST rate (%)", "HSN", "Pricing model", "Updated"];
    const rows = result.rows.map((p) => [p.name, p.sku ?? "", one(p.vendor)?.business_name ?? "", one(p.category)?.name ?? "", one(p.product_type)?.name ?? "", p.status, p.stock_quantity, p.base_price > 0 ? Number(p.base_price) : "", p.base_price > 0 ? Number(p.sale_price ?? p.base_price) : "", one(p.vendor_price)?.unit_amount != null ? Number(one(p.vendor_price)!.unit_amount) : "", Number(p.gst_rate), p.hsn_code ?? "", p.legacy_pricing ? "legacy" : "fixed", p.updated_at]);
    const body = "\uFEFF" + [header, ...rows].map((row) => row.map(productCsvCell).join(",")).join("\r\n") + "\r\n";
    return new NextResponse(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="giftping-products.csv"', "cache-control": "no-store" } });
  } catch (error) {
    console.error("Product export failed", error);
    return NextResponse.json({ error: "Couldn't export products. Please try again." }, { status: 500 });
  }
}
