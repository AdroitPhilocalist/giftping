import { MetricInfo } from "@/components/ui/MetricInfo";
import Link from "next/link";
import { ProductImage } from "@/components/shop/ProductImage";
import { ProductRowActions } from "@/components/vendor/ProductRowActions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getVendorProducts, requireApprovedVendor } from "@/lib/db/vendor-portal";
import { formatCurrency } from "@/lib/utils/format";

const STATUS_LABEL: Record<string, { label: string; variant: "neutral" | "gold" | "primary"; className?: string }> = {
  pending: { label: "In review", variant: "gold" },
  approved: { label: "Live", variant: "primary" },
  active: { label: "Live", variant: "primary" },
  inactive: { label: "Hidden", variant: "neutral" },
  rejected: { label: "Needs changes", variant: "neutral", className: "bg-red-50 text-red-700" },
};

export default async function VendorProductsPage() {
  const { vendor } = await requireApprovedVendor();
  const products = await getVendorProducts(vendor.id);
  // The migration adds this field to established boutiques; render the policy default while a
  // deployment is between application code and database migration.
  const productLimit = vendor.product_limit ?? 100;
  const activeSlots = products.filter((product) => !product.legacy_pricing).length;
  const atLimit = activeSlots >= productLimit;

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-3xl text-brand-dark">Products</h1>
        <div className="flex gap-2">
          {atLimit ? <Button variant="secondary" disabled>Import from CSV</Button> : <Button asChild variant="secondary"><Link href="/vendor/products/import">Import from CSV</Link></Button>}
          {atLimit ? <Button disabled>Add product</Button> : <Button asChild><Link href="/vendor/products/new">Add product</Link></Button>}
        </div>
      </div>
      <p className="mt-2 text-xs text-brand-muted">{activeSlots} of {productLimit} product slots used.{atLimit ? " Your catalogue is at its limit; contact GiftPing if you need more." : ""}</p>

      {products.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-brand-dark/15 p-12 text-center text-brand-muted">
          You haven&apos;t added any products yet.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-brand-dark/10 rounded-2xl border border-brand-dark/10 bg-brand-surface">
          {products.map((product) => {
            const status = STATUS_LABEL[product.status] ?? STATUS_LABEL.pending;
            const category = Array.isArray(product.category) ? product.category[0] : product.category;
            return (
              <li key={product.id} className="flex items-center gap-4 p-4">
                <ProductImage src={product.thumbnail_url} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl" sizes="64px" />
                <div className="min-w-0 flex-1">
                  <Link href={`/vendor/products/${product.id}`} className="truncate font-medium text-brand-dark hover:text-brand-primary">
                    {product.name}
                  </Link>
                  <p className="text-xs text-brand-muted">
                    {category?.name ?? "Uncategorised"} · {product.vendor_price ? `Your price ${formatCurrency(product.vendor_price.unit_amount)}` : "Set your price"} <MetricInfo term="Vendor price including GST" /> ·{" "}
                    {product.stock_quantity} in stock
                  </p>
                  {product.status === "inactive" && !product.thumbnail_url ? (
                    <p className="mt-1 text-xs text-brand-muted">Draft — add a photo, then choose Resubmit to send it for review.</p>
                  ) : null}
                  {product.status === "rejected" && product.rejection_reason ? (
                    <p className="mt-1 text-xs text-red-700">Reviewer note: {product.rejection_reason}</p>
                  ) : null}
                </div>
                <Badge variant={status.variant} className={status.className}>
                  {status.label}
                </Badge>
                <Link href={`/vendor/products/${product.id}#stock`} className="text-sm font-medium text-brand-primary underline underline-offset-4">Update stock</Link>
                <ProductRowActions productId={product.id} status={product.status} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
