import { MetricInfo } from "@/components/ui/MetricInfo";
import Link from "next/link";
import { AlertCircle, ArrowDownUp, ArrowRight, Boxes, CheckCircle2, ClipboardList, Download, Package, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { ProductImage } from "@/components/shop/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { ProductFilterSelect } from "@/components/admin/ProductFilterSelect";
import { PRODUCT_PAGE_SIZE, type getAdminProductCatalogue } from "@/lib/db/admin-products";
import { productListUrl, type ProductFilters } from "@/lib/admin/product-filters";
import { OCCASION_TAGS, RECIPIENT_TAGS, labelForTag } from "@/lib/catalog/tags";
import { flattenProductTypeTree } from "@/lib/catalog/product-types";
import { formatCurrency } from "@/lib/utils/format";

const field = "min-h-11 w-full rounded-xl border border-brand-dark/15 bg-brand-surface px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand-secondary focus:ring-2 focus:ring-brand-secondary/25";
const one = <T,>(value: T | T[] | null | undefined): T | null => Array.isArray(value) ? value[0] ?? null : value ?? null;
const displayStatus: Record<string, string> = { active: "Live", pending: "In review", approved: "Approved", inactive: "Hidden", rejected: "Rejected" };

export function ProductCatalogue({ filters, data }: { filters: ProductFilters; data: Awaited<ReturnType<typeof getAdminProductCatalogue>> }) {
  const { products, count, metrics, vendors, categories, types, optionsTruncated } = data;
  const back = productListUrl(filters);
  const pages = Math.max(1, Math.ceil(count / PRODUCT_PAGE_SIZE));
  const advancedOpen = Boolean(filters.type || filters.occasion || filters.recipient || filters.image || filters.tax || filters.pricing || filters.minText || filters.maxText);
  const filtering = Boolean(filters.q || filters.status || filters.stock || filters.vendor || filters.category || advancedOpen);
  const cards = [
    { label: "All products", value: metrics.total, icon: Boxes, href: "/admin/products", hint: "Across the catalogue" },
    { label: "Live", value: metrics.active, icon: CheckCircle2, href: "/admin/products?status=active", hint: "Available listings" },
    { label: "Awaiting review", value: metrics.pending, icon: ClipboardList, href: "/admin/products?status=pending", hint: "Need a decision" },
    { label: "Low stock", value: metrics.low, icon: Package, href: "/admin/products?status=active&stock=low-stock", hint: "Live · 1–10 units" },
    { label: "Out of stock", value: metrics.out, icon: AlertCircle, href: "/admin/products?status=active&stock=out-of-stock", hint: "Live · 0 units" },
  ];
  return <div className="space-y-6">
    <div className="relative overflow-hidden rounded-[1.5rem] bg-brand-primary px-6 py-7 text-brand-on-primary shadow-card sm:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full border border-brand-on-primary/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-10 h-36 w-36 rounded-full border border-brand-on-primary/10" />
      <div className="relative flex flex-wrap items-end justify-between gap-4"><div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.2em] text-brand-on-primary/70"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Your catalogue at a glance</p><h1 className="mt-2 font-heading text-3xl sm:text-4xl">Product dashboard</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-brand-on-primary/75">Find every listing, keep an eye on stock and pick up reviews right where they need you.</p></div><Link href="/admin/products?status=pending" className="inline-flex items-center gap-2 rounded-full border border-brand-on-primary/25 bg-brand-on-primary/10 px-4 py-2 text-sm font-medium hover:bg-brand-on-primary/20">Review submissions <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></div>
    </div>

    <section aria-label="Catalogue overview" className="grid grid-cols-2 gap-3 xl:grid-cols-5">{cards.map(({ label, value, icon: Icon, href, hint }) => <Link key={label} href={href} className="group rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 shadow-sm transition-colors hover:border-brand-primary/35 hover:bg-brand-accent/20"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-brand-muted">{label}</span><Icon className="h-4 w-4 text-brand-secondary-dark" aria-hidden="true" /></div><p className="mt-2 font-heading text-2xl tabular-nums text-brand-dark">{value.toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-brand-muted">{hint}</p></Link>)}</section>

    <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 shadow-sm sm:p-5" aria-labelledby="filter-heading">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="filter-heading" className="font-heading text-lg text-brand-dark">Find the right product</h2><p className="mt-1 text-xs text-brand-muted">Search by product name or SKU, then narrow the results with filters.</p></div>{filtering ? <Link href="/admin/products" className="text-xs font-medium text-brand-secondary-dark underline underline-offset-2">Clear all filters</Link> : null}</div>
      <form action="/admin/products" method="get" className="mt-4 space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="md:col-span-2 xl:col-span-2"><label htmlFor="product-search" className="mb-1.5 block text-xs font-medium text-brand-dark/80">Search</label><div className="relative"><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-brand-muted" aria-hidden="true" /><input id="product-search" name="q" defaultValue={filters.q} placeholder="Product name or SKU" maxLength={80} className={`${field} pl-10`} /></div></div>
          <ProductFilterSelect id="product-status" name="status" label="Status" icon="status" value={filters.status} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Live" }, { value: "pending", label: "In review" }, { value: "approved", label: "Approved" }, { value: "inactive", label: "Hidden" }, { value: "rejected", label: "Rejected" }]} />
          <ProductFilterSelect id="product-stock" name="stock" label="Stock" icon="stock" value={filters.stock} options={[{ value: "", label: "All stock levels" }, { value: "out-of-stock", label: "Out of stock · 0" }, { value: "low-stock", label: "Low stock · 1–10" }, { value: "stock-11-50", label: "11–50 units" }, { value: "stock-51-100", label: "51–100 units" }, { value: "stock-over-100", label: "More than 100 units" }, { value: "in-stock", label: "All in-stock products · 1+" }]} />
          <ProductFilterSelect id="product-vendor" name="vendor" label="Vendor" icon="vendor" value={filters.vendor} options={[{ value: "", label: "All vendors" }, ...vendors.map((v) => ({ value: v.id, label: v.business_name }))]} />
          <ProductFilterSelect id="product-category" name="category" label="Occasion category" icon="category" value={filters.category} options={[{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
          <ProductFilterSelect id="product-sort" name="sort" label="Sort by" icon="sort" value={filters.sort} options={[{ value: "updated", label: "Recently updated" }, { value: "newest", label: "Recently added" }, { value: "name", label: "Name · A to Z" }, { value: "stock-low", label: "Stock · low to high" }, { value: "stock-high", label: "Stock · high to low" }, { value: "best-selling", label: "Most units sold" }]} />
          <div className="flex items-end"><button type="submit" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-sm font-medium text-brand-on-primary hover:bg-brand-primary-dark"><Search className="h-4 w-4" aria-hidden="true" /> Apply filters</button></div>
        </div>
        <details open={advancedOpen || undefined} className="group border-t border-brand-dark/10 pt-3"><summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-brand-primary"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> More filters <span className="text-xs font-normal text-brand-muted">· type, tags, price and listing quality</span></summary><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <ProductFilterSelect id="product-type" name="type" label="Product type" icon="type" value={filters.type} options={[{ value: "", label: "All types" }, ...flattenProductTypeTree(types).map((t) => ({ value: t.id, label: `${"— ".repeat(t.depth)}${t.name}` }))]} />
          <ProductFilterSelect id="product-occasion" name="occasion" label="Occasion tag" icon="occasion" value={filters.occasion} options={[{ value: "", label: "All occasions" }, ...OCCASION_TAGS.map((t) => ({ value: t, label: labelForTag(t) }))]} />
          <ProductFilterSelect id="product-recipient" name="recipient" label="Recipient tag" icon="recipient" value={filters.recipient} options={[{ value: "", label: "All recipients" }, ...RECIPIENT_TAGS.map((t) => ({ value: t, label: labelForTag(t) }))]} />
          <ProductFilterSelect id="product-pricing" name="pricing" label="Pricing model" icon="pricing" value={filters.pricing} options={[{ value: "", label: "All pricing models" }, { value: "fixed", label: "Fixed vendor price" }, { value: "legacy", label: "Legacy pricing" }]} />
          <ProductFilterSelect id="product-image" name="image" label="Main photo" icon="image" value={filters.image} options={[{ value: "", label: "Any photo status" }, { value: "missing", label: "Missing photo" }, { value: "present", label: "Has photo" }]} />
          <ProductFilterSelect id="product-tax" name="tax" label="HSN code" icon="tax" value={filters.tax} options={[{ value: "", label: "Any HSN status" }, { value: "missing-hsn", label: "Missing HSN" }, { value: "has-hsn", label: "HSN provided" }]} />
          <div><label htmlFor="product-min" className="mb-1.5 block text-xs font-medium">Min. customer price (₹)</label><input id="product-min" name="min" type="number" min="0" step="0.01" defaultValue={filters.minText} className={field} /></div>
          <div><label htmlFor="product-max" className="mb-1.5 block text-xs font-medium">Max. customer price (₹)</label><input id="product-max" name="max" type="number" min="0" step="0.01" defaultValue={filters.maxText} className={field} /></div>
        </div><p className="mt-3 text-xs text-brand-muted">Price filters use the saved customer selling price and exclude listings without one. Type matches the selected type exactly.</p><button type="submit" className="mt-3 rounded-full bg-brand-primary px-4 py-2 text-xs font-medium text-brand-on-primary hover:bg-brand-primary-dark">Apply all filters</button></details>
      </form>
      {optionsTruncated ? <p role="alert" className="mt-3 text-xs text-red-700">Some filter options could not be listed because there are too many. Refine by search or contact support.</p> : null}
    </section>

    <section aria-labelledby="catalogue-heading" className="@container overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-dark/10 px-5 py-4"><div><h2 id="catalogue-heading" className="font-heading text-xl">Catalogue</h2><p className="mt-1 text-xs text-brand-muted">{filters.error ? "Check your filters below." : `${count.toLocaleString("en-IN")} ${count === 1 ? "product" : "products"}${filtering ? " matching your filters" : " in total"}`}</p></div><div className="flex flex-wrap items-center gap-4"><p className="flex items-center gap-1.5 text-xs text-brand-muted"><ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" /> {filters.sort === "updated" ? "Recently updated" : filters.sort.replaceAll("-", " ")}</p>{!filters.error && count > 0 ? <a href={productListUrl(filters, { page: undefined }).replace("/admin/products", "/api/admin/products")} className="inline-flex items-center gap-1.5 rounded-full border border-brand-dark/15 px-3 py-1.5 text-xs font-medium text-brand-dark hover:bg-brand-accent/30"><Download className="h-3.5 w-3.5" aria-hidden="true" /> Export filtered CSV</a> : null}</div></div>
      {filters.error ? <p role="alert" className="p-6 text-sm text-red-700">{filters.error}</p> : products.length === 0 ? <div className="px-5 py-14 text-center"><Package className="mx-auto h-8 w-8 text-brand-secondary-dark" aria-hidden="true" /><p className="mt-3 font-medium">{filters.page > 1 ? "No products on this page" : "No products found"}</p><p className="mt-1 text-sm text-brand-muted">{filters.page > 1 ? "The catalogue may have changed. Go back to the first page." : "Try another search or change your filters."}</p><Link href={filters.page > 1 ? productListUrl(filters, { page: undefined }) : "/admin/products"} className="mt-3 inline-block text-sm text-brand-primary underline">{filters.page > 1 ? "Go to first page" : "Clear filters"}</Link></div> : <>
        <div className="hidden overflow-x-auto @[850px]:block">
          <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Products matching your filters</caption>
            <thead className="border-b border-brand-dark/10 bg-brand-accent/20 text-[11px] font-semibold uppercase tracking-[.06em] text-brand-muted">
              <tr>
                <th scope="col" className="w-[23%] px-4 py-3">Product</th>
                <th scope="col" className="w-[15%] px-3 py-3">Vendor</th>
                <th scope="col" className="hidden px-3 py-3 @[1050px]:table-cell">SKU</th>
                <th scope="col" className="hidden px-3 py-3 @[1050px]:table-cell">Category</th>
                <th scope="col" className="px-3 py-3">Status</th>
                <th scope="col" className="px-3 py-3">Stock</th>
                <th scope="col" className="px-3 py-3">Customer price <MetricInfo term="Customer price" /></th>
                <th scope="col" className="px-3 py-3">Vendor price <MetricInfo term="Vendor price" /></th>
                <th scope="col" className="hidden px-3 py-3 @[1050px]:table-cell">Sold</th>
                <th scope="col" className="w-[66px] px-3 py-3"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-dark/10">{products.map((p) => {
              const vendor = one(p.vendor); const category = one(p.category); const cost = one(p.vendor_price); const price = p.sale_price ?? p.base_price;
              const href = `/admin/products/${p.id}?${new URLSearchParams({ back })}`;
              return <tr key={p.id} className="transition-colors hover:bg-brand-accent/15">
                <td className="px-4 py-4"><Link href={href} className="group flex min-w-0 items-center gap-3"><ProductImage src={p.thumbnail_url} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-brand-dark/10" sizes="48px" /><span className="min-w-0 break-words font-medium text-brand-dark group-hover:text-brand-primary">{p.name}</span></Link></td>
                <td className="break-words px-3 py-4 text-brand-dark/80">{vendor?.business_name ?? "Unknown vendor"}</td>
                <td className="hidden break-words px-3 py-4 text-xs text-brand-muted @[1050px]:table-cell">{p.sku || "—"}</td>
                <td className="hidden break-words px-3 py-4 text-xs text-brand-muted @[1050px]:table-cell">{category?.name ?? "—"}</td>
                <td className="px-3 py-4"><Badge variant={p.status === "active" ? "primary" : p.status === "pending" ? "gold" : "neutral"}>{displayStatus[p.status] ?? p.status}</Badge></td>
                <td className="px-3 py-4"><span className={`font-medium tabular-nums ${p.stock_quantity <= 10 ? "text-brand-secondary-dark" : "text-brand-dark"}`}>{p.stock_quantity}</span>{p.stock_quantity <= 10 ? <span className="block text-xs text-brand-muted">{p.stock_quantity === 0 ? "Out of stock" : "Low stock"}</span> : null}</td>
                <td className="px-3 py-4 font-medium tabular-nums">{p.base_price > 0 ? formatCurrency(Number(price)) : "Not priced"}</td>
                <td className="px-3 py-4 tabular-nums text-brand-dark/80">{cost ? formatCurrency(Number(cost.unit_amount)) : "—"}</td>
                <td className="hidden px-3 py-4 tabular-nums text-brand-muted @[1050px]:table-cell">{p.total_sold ?? 0}</td>
                <td className="px-3 py-4"><Link href={href} aria-label={`View ${p.name}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline">View <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <ul className="divide-y divide-brand-dark/10 @[850px]:hidden">{products.map((p) => {
          const vendor = one(p.vendor); const cost = one(p.vendor_price); const price = p.sale_price ?? p.base_price;
          const href = `/admin/products/${p.id}?${new URLSearchParams({ back })}`;
          return <li key={p.id} className="px-4 py-4">
            <div className="flex items-center gap-3"><ProductImage src={p.thumbnail_url} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-brand-dark/10" sizes="56px" /><div className="min-w-0 flex-1"><Link href={href} className="font-medium text-brand-dark hover:text-brand-primary">{p.name}</Link><p className="mt-1 text-xs text-brand-muted">Vendor: {vendor?.business_name ?? "Unknown vendor"}</p></div><Link href={href} aria-label={`View ${p.name}`} className="text-xs font-semibold text-brand-primary">View →</Link></div>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-brand-accent/15 p-3 text-sm sm:grid-cols-4"><div><dt className="text-xs text-brand-muted">Status</dt><dd className="mt-1"><Badge variant={p.status === "active" ? "primary" : p.status === "pending" ? "gold" : "neutral"}>{displayStatus[p.status] ?? p.status}</Badge></dd></div><div><dt className="text-xs text-brand-muted">Stock</dt><dd className="mt-1 tabular-nums">{p.stock_quantity}{p.stock_quantity <= 10 ? <span className="text-xs text-brand-muted"> · {p.stock_quantity === 0 ? "Out of stock" : "Low stock"}</span> : null}</dd></div><div><dt className="text-xs text-brand-muted">Customer price <MetricInfo term="Customer price" /></dt><dd className="mt-1 tabular-nums">{p.base_price > 0 ? formatCurrency(Number(price)) : "Not priced"}</dd></div><div><dt className="text-xs text-brand-muted">Vendor price <MetricInfo term="Vendor price" /></dt><dd className="mt-1 tabular-nums">{cost ? formatCurrency(Number(cost.unit_amount)) : "—"}</dd></div></dl>
          </li>;
        })}</ul>
      </>}
      {count > PRODUCT_PAGE_SIZE ? <nav aria-label="Product pages" className="flex items-center justify-between gap-3 border-t border-brand-dark/10 px-5 py-4 text-sm"><span>{filters.page > 1 ? <Link href={productListUrl(filters, { page: filters.page - 1 })} className="text-brand-primary underline">← Previous</Link> : null}</span><span className="text-xs text-brand-muted">Page {filters.page} of {pages}</span><span>{filters.page < pages ? <Link href={productListUrl(filters, { page: filters.page + 1 })} className="text-brand-primary underline">Next →</Link> : null}</span></nav> : null}
    </section>
    <p className="text-xs leading-relaxed text-brand-muted">Stock shown is the product’s base stock. Check the product’s options for their individual stock and price adjustments. Customer prices on listings that are not live are saved prices. Overview numbers include the entire catalogue and do not change with filters.</p>
  </div>;
}
