import { DecisionButtons } from "@/components/admin/DecisionButtons";
import { ProductReviewDetails } from "@/components/admin/ProductReviewDetails";
import { ProductPricingApproval } from "@/components/admin/ProductPricingApproval";
import { VendorIdentity } from "@/components/admin/VendorIdentity";
import { ProductImage } from "@/components/shop/ProductImage";
import { Card } from "@/components/ui/Card";
import { createClient } from "@/lib/db/server";
import { requireRole } from "@/lib/auth/session";
import { captureProductSnapshots } from "@/lib/vendor/product-snapshot";
import {
  PRODUCT_APPROVED_ACTION,
  PRODUCT_VENDOR_CHANGE_ACTION,
  type ProductReviewAuditRow,
} from "@/lib/catalog/product-review";
import { formatCurrency } from "@/lib/utils/format";

type ReviewLogRow = ProductReviewAuditRow & { entity_id: string | null };

export default async function AdminProductsPage() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, status, short_description, description, base_price, sale_price, stock_quantity, thumbnail_url, occasion_tags, recipient_tags, approved_at, vendor:vendors(business_name, logo_url), category:categories(name)")
    .in("status", ["pending", "active"])
    .order("updated_at", { ascending: true });

  const products = data ?? [];
  const productIds = products.map((product) => product.id);
  const [{ data: costs }, { data: variants }] = productIds.length ? await Promise.all([
    supabase.from("product_vendor_prices").select("product_id, unit_amount").in("product_id", productIds),
    supabase.from("product_variants").select("id, product_id, name, value, price_adjustment, vendor_price:variant_vendor_prices(adjustment)").in("product_id", productIds).eq("is_active", true),
  ]) : [{ data: [] }, { data: [] }];

  // One query for the current full state, one for the before/after trail. The trail also needs the
  // approval marker so the diff is measured from the last approved version, not from an edit that
  // an earlier reviewer already approved.
  const snapshots = await captureProductSnapshots(supabase, productIds);
  let reviewLogs: ReviewLogRow[] = [];
  if (productIds.length > 0) {
    const { data: logs } = await supabase
      .from("audit_logs")
      .select("id, action, entity_id, before_data, after_data, created_at")
      .eq("entity_type", "product")
      .in("entity_id", productIds)
      .in("action", [PRODUCT_VENDOR_CHANGE_ACTION, PRODUCT_APPROVED_ACTION])
      .order("created_at", { ascending: false })
      .limit(2000);
    reviewLogs = (logs ?? []) as ReviewLogRow[];
  }

  const historyByProduct = new Map<string, ProductReviewAuditRow[]>();
  for (const row of reviewLogs) {
    if (!row.entity_id) continue;
    const history = historyByProduct.get(row.entity_id) ?? [];
    history.push({
      id: row.id,
      action: row.action,
      created_at: row.created_at,
      before_data: row.before_data,
      after_data: row.after_data,
    });
    historyByProduct.set(row.entity_id, history);
  }

  return (
    <div>
      <h1 className="font-heading text-3xl text-brand-dark">Product review and pricing ({products.length})</h1>
      {products.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-brand-dark/15 p-8 text-center text-sm text-brand-muted">Queue is empty.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {products.map((product) => {
            const vendor = Array.isArray(product.vendor) ? product.vendor[0] : product.vendor;
            const category = Array.isArray(product.category) ? product.category[0] : product.category;
            return (
              <Card key={product.id} className="flex gap-4">
                <ProductImage src={product.thumbnail_url} alt={product.name} className="h-24 w-24 shrink-0 rounded-xl" sizes="96px" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-heading text-lg text-brand-dark">{product.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-brand-muted">
                        <VendorIdentity
                          name={vendor?.business_name ?? "Unknown boutique"}
                          logoUrl={vendor?.logo_url}
                          size="xs"
                          nameClassName="text-xs font-medium text-brand-dark"
                        />
                        <span aria-hidden="true">·</span>
                        <span>{category?.name ?? "No category"} · {formatCurrency(product.sale_price ?? product.base_price)} · {product.stock_quantity} in stock</span>
                      </div>
                    </div>
                    {product.status === "pending" ? <DecisionButtons kind="product" id={product.id} /> : <span className="text-xs text-brand-muted">Live</span>}
                  </div>
                  {product.short_description ? <p className="mt-2 text-sm text-brand-dark/70">{product.short_description}</p> : null}
                  <p className="mt-1 line-clamp-3 text-xs text-brand-muted">{product.description}</p>
                  <p className="mt-2 text-xs text-brand-muted">
                    {[...product.occasion_tags, ...product.recipient_tags].join(" · ") || "No occasion/recipient tags"}
                  </p>
                  <ProductReviewDetails
                    history={historyByProduct.get(product.id) ?? []}
                    current={snapshots.get(product.id) ?? null}
                    everApproved={Boolean(product.approved_at)}
                  />
                  <ProductPricingApproval id={product.id} cost={costs?.find((c) => c.product_id === product.id)?.unit_amount ?? null} live={product.status === "active"} currentMrp={Number(product.base_price)} currentSelling={Number(product.sale_price ?? product.base_price)}
                    variants={(variants ?? []).filter((v) => v.product_id === product.id).map((v) => ({ id: v.id, name: v.name, value: v.value, retailAdjustment: v.price_adjustment, vendorAdjustment: v.vendor_price?.adjustment ?? null }))} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
