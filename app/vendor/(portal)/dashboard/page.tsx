import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Clock, PackageCheck, PackagePlus, PackageX, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getVendorProductCounts, requireApprovedVendor } from "@/lib/db/vendor-portal";

export default async function VendorDashboardPage() {
  const { user, vendor } = await requireApprovedVendor();
  const counts = await getVendorProductCounts(vendor.id);
  // Existing live databases receive this field with the migration. Until then, preserve the
  // product-policy default in the UI instead of rendering an empty denominator.
  const productLimit = vendor.product_limit ?? 100;
  const capacity = productLimit === 0 ? 100 : Math.min(100, Math.round((counts.total / productLimit) * 100));

  const stats = [
    { label: "Live products", value: counts.active, icon: PackageCheck },
    { label: "Awaiting review", value: counts.pending, icon: Clock },
    { label: "Needs changes", value: counts.rejected, icon: PackageX },
    { label: "Low stock (≤5)", value: counts.lowStock, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-brand-primary px-6 py-7 text-brand-on-primary shadow-lift sm:px-8">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-secondary/25" aria-hidden="true" />
        <div className="absolute bottom-0 right-20 h-28 w-28 rounded-full border border-brand-on-primary/15" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand-on-primary/70"><Sparkles className="h-3.5 w-3.5" /> Boutique control room</p>
          <h1 className="mt-3 font-heading text-3xl sm:text-4xl">Welcome back, {user.fullName.split(" ")[0]}.</h1>
          <p className="mt-2 text-sm leading-relaxed text-brand-on-primary/75">A clear view of <span className="font-medium text-brand-on-primary">{vendor.business_name}</span> — listings, stock and the actions that keep your storefront moving.</p>
          <div className="mt-6 max-w-md rounded-2xl border border-brand-on-primary/15 bg-brand-on-primary/10 p-3">
            <div className="flex items-center justify-between text-xs"><span className="text-brand-on-primary/75">Catalogue capacity</span><span className="font-medium">{counts.total} / {productLimit} products</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-on-primary/20"><div className="h-full rounded-full bg-brand-secondary" style={{ width: `${capacity}%` }} /></div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }, index) => (
          <Card key={label} className={`group relative overflow-hidden p-4 transition-transform duration-300 hover:-translate-y-1 ${index === 0 ? "bg-brand-accent/60" : ""}`}>
            <div className="flex items-center justify-between"><Icon className="h-5 w-5 text-brand-secondary-dark" /><span className="text-[10px] font-semibold uppercase tracking-wide text-brand-muted">Live</span></div>
            <p className="mt-5 font-heading text-3xl text-brand-dark">{value}</p>
            <p className="mt-1 text-xs text-brand-muted">{label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <Card className="relative overflow-hidden p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-secondary-dark">Next best move</p>
          <h2 className="mt-2 font-heading text-2xl text-brand-dark">Keep your boutique fresh.</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-brand-muted">New and edited products go through review before they are live. Clear imagery, accurate stock and specific descriptions make approval smoother.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {counts.total >= productLimit ? <Button disabled><PackagePlus className="h-4 w-4" /> Catalogue full</Button> : <Button asChild><Link href="/vendor/products/new"><PackagePlus className="h-4 w-4" /> Add product</Link></Button>}
            <Button variant="secondary" asChild><Link href={`/vendors/${vendor.slug}`}>View storefront <ArrowUpRight className="h-4 w-4" /></Link></Button>
          </div>
        </Card>
        <Card className="bg-brand-accent/45 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-secondary-dark">Catalogue health</p>
          <p className="mt-3 font-heading text-3xl text-brand-dark">{counts.total}</p>
          <p className="text-sm text-brand-muted">products in your boutique</p>
          <div className="mt-5 space-y-2 text-sm">
            <p className="flex justify-between"><span className="text-brand-muted">In review</span><span className="font-medium text-brand-dark">{counts.pending}</span></p>
            <p className="flex justify-between"><span className="text-brand-muted">Low stock</span><span className="font-medium text-brand-dark">{counts.lowStock}</span></p>
          </div>
        </Card>
      </div>
    </div>
  );
}
