import { MetricInfo } from "@/components/ui/MetricInfo";
import Link from "next/link";
import { AlertTriangle, BarChart3, Download, ShieldCheck, Sparkles } from "lucide-react";
import { VendorMark } from "@/components/admin/VendorIdentity";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { requireRole } from "@/lib/auth/session";
import { getAdminDashboard } from "@/lib/db/admin-stats";
import { getCustomerMetrics } from "@/lib/db/customer-stats";
import { formatCurrency } from "@/lib/utils/format";
import { localDateIn } from "@/lib/diary/recurrence";

export const metadata = { title: "Dashboard — GiftPing Admin" };

const RANGES = [7, 30, 90] as const;

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const user = await requireRole("admin");
  const sp = await searchParams;
  const days = (RANGES as readonly number[]).includes(Number(sp.range)) ? (Number(sp.range) as 7 | 30 | 90) : 30;
  const [d, c] = await Promise.all([getAdminDashboard(days), getCustomerMetrics(days)]);
  const { stats } = d;
  const peak = Math.max(1, ...stats.daily.map((x) => x.gmv));
  const signupPeak = Math.max(1, ...c.dailySignups.map((x) => x.count));
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const today = localDateIn("Asia/Kolkata");
  const monthStart = `${today.slice(0, 8)}01`; // the 1st of the current IST month — a sensible default range

  const attention = [
    d.waitingOnSuspended.length > 0 && { tone: "red", text: `${d.waitingOnSuspended.length} paid ${d.waitingOnSuspended.length === 1 ? "order is" : "orders are"} stuck with a suspended boutique — nobody is shipping ${d.waitingOnSuspended.length === 1 ? "it" : "them"}`, href: `/admin/orders/${d.waitingOnSuspended[0].orderId}`, cta: "Look after now" },
    d.stuckRefunds.length > 0 && { tone: "red", text: `${d.stuckRefunds.length} cancelled ${d.stuckRefunds.length === 1 ? "order has" : "orders have"} a payment that was never refunded`, href: `/admin/orders/${d.stuckRefunds[0].id}`, cta: "Fix now" },
    d.unfinishedRefunds > 0 && { tone: "red", text: `${d.unfinishedRefunds} ${d.unfinishedRefunds === 1 ? "refund hasn't" : "refunds haven't"} gone through`, href: "/admin/returns", cta: "Fix now" },
    d.pendingReturns > 0 && { tone: "gold", text: `${d.pendingReturns} return ${d.pendingReturns === 1 ? "request" : "requests"} waiting`, href: "/admin/returns", cta: "Review" },
    d.pendingVendors > 0 && { tone: "gold", text: `${d.pendingVendors} vendor ${d.pendingVendors === 1 ? "application" : "applications"} waiting`, href: "/admin/vendors", cta: "Review" },
    d.pendingProducts > 0 && { tone: "gold", text: `${d.pendingProducts} ${d.pendingProducts === 1 ? "product" : "products"} awaiting approval`, href: "/admin/products?status=pending", cta: "Review" },
    d.staleUnpaid > 0 && { tone: "gold", text: `${d.staleUnpaid} unpaid ${d.staleUnpaid === 1 ? "order is" : "orders are"} over 48 hours old (the daily job cancels them)`, href: "/admin/orders?status=created", cta: "View" },
  ].filter(Boolean) as { tone: string; text: string; href: string; cta: string }[];

  const tile = (label: string, value: string, sub?: string) => (
    <div className="group relative overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 shadow-card transition-transform duration-300 hover:-translate-y-1">
      <div className="pointer-events-none absolute right-0 top-0 h-14 w-14 rounded-bl-full bg-brand-accent/55" aria-hidden="true" />
      <p className="text-xs uppercase tracking-wide text-brand-muted">{label} <MetricInfo term={label} /></p>
      <p className="mt-2 font-heading text-3xl text-brand-dark">{value}</p>
      {sub ? <p className="text-xs text-brand-muted">{sub}</p> : null}
    </div>
  );

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[1.75rem] bg-brand-primary px-6 py-7 text-brand-on-primary shadow-lift sm:px-8">
        <div className="absolute -right-12 -top-16 h-56 w-56 rounded-full bg-brand-secondary/30" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand-on-primary/70"><Sparkles className="h-3.5 w-3.5" /> GiftPing command centre</p>
            <h1 className="mt-3 font-heading text-3xl sm:text-4xl">Good to see you, {user.fullName.split(" ")[0]}.</h1>
            <p className="mt-2 text-sm text-brand-on-primary/75">Operational signal, sales performance and the work that needs your attention.</p>
          </div>
          <nav aria-label="Period" className="flex gap-1 rounded-full border border-brand-on-primary/15 bg-brand-on-primary/10 p-1 text-sm">
          {RANGES.map((r) => (
            <Link key={r} href={`/admin/dashboard?range=${r}`} aria-current={r === days ? "page" : undefined} className={`rounded-full px-3 py-1 ${r === days ? "bg-brand-on-primary text-brand-primary" : "text-brand-on-primary/75 hover:bg-brand-on-primary/10"}`}>{r}d</Link>
          ))}
          </nav>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-brand-on-primary/15 bg-brand-on-primary/10 p-3"><BarChart3 className="h-4 w-4 text-brand-secondary" /><p className="mt-2 text-xl font-semibold">{formatCurrency(stats.gmv)}</p><p className="text-xs text-brand-on-primary/65">GMV · {days} days <MetricInfo term="GMV" /></p></div>
          <div className="rounded-xl border border-brand-on-primary/15 bg-brand-on-primary/10 p-3"><ShieldCheck className="h-4 w-4 text-brand-secondary" /><p className="mt-2 text-xl font-semibold">{attention.length}</p><p className="text-xs text-brand-on-primary/65">items to review</p></div>
        </div>
      </section>

      {attention.length > 0 ? (
        <ul className="space-y-2" aria-label="Needs attention">
          {attention.map((a) => (
            <li key={a.text} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm ${a.tone === "red" ? "bg-red-50 text-red-900" : "bg-brand-accent/70 text-brand-dark"}`}>
              <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{a.text}</span>
              <Link href={a.href} className="font-medium underline">{a.cta}</Link>
            </li>
          ))}
        </ul>
      ) : null}

      {d.waitingOnSuspended.length > 0 ? (
        <section aria-labelledby="waiting-heading" className="rounded-2xl border border-red-200 bg-brand-surface p-4">
          <h2 id="waiting-heading" className="font-heading text-lg text-brand-dark">Paid orders waiting on a suspended boutique</h2>
          <p className="mt-1 text-sm text-brand-muted">The customer has paid, but the boutique was suspended before it shipped, so nobody will dispatch these. Either reinstate the boutique, or open the order and cancel &amp; refund it.</p>
          <ul className="mt-3 divide-y divide-brand-dark/10 text-sm">
            {d.waitingOnSuspended.slice(0, 10).map((w) => (
              <li key={`${w.orderId}:${w.vendorId}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <strong className="text-brand-dark">{w.orderNumber}</strong>
                  <span aria-hidden="true" className="text-brand-muted">·</span>
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <VendorMark url={d.vendorLogos[w.vendorId]} name={w.vendorName} size="xs" />
                    <span className="truncate">{w.vendorName}</span>
                  </span>
                  <span>· {w.itemCount} {w.itemCount === 1 ? "item" : "items"}{w.placedAt ? ` · paid ${new Date(w.placedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}</span>
                </span>
                <span className="flex gap-4"><Link href={`/admin/orders/${w.orderId}`} className="text-brand-primary underline">Open order</Link><Link href="/admin/vendors" className="text-brand-muted underline">Vendors</Link></span>
              </li>
            ))}
            {d.waitingOnSuspended.length > 10 ? <li className="py-2 text-brand-muted">…and {d.waitingOnSuspended.length - 10} more</li> : null}
          </ul>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tile("Sales (GMV)", formatCurrency(stats.gmv), `${stats.orders} ${stats.orders === 1 ? "order" : "orders"} · ${stats.unitsSold} units`)}
        {tile("Avg order value", formatCurrency(stats.aov))}
        {tile("Platform margin", formatCurrency(stats.commission), "product margin and historical commission")}
        {tile("Refunded", formatCurrency(d.refundedAmount), `${d.refundedCount} ${d.refundedCount === 1 ? "refund" : "refunds"}`)}
      </div>
      {d.truncated ? <p className="text-xs text-brand-muted">Showing the latest 2,000 orders in this period — totals are a lower bound.</p> : null}

      <section aria-labelledby="daily-heading" className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
        <h2 id="daily-heading" className="font-heading text-lg text-brand-dark">Sales by day</h2>
        <div className="mt-3 flex h-32 items-end gap-px" role="img" aria-label={`Daily sales for the last ${days} days`}>
          {stats.daily.map((x) => (
            <div key={x.date} title={`${x.date}: ${formatCurrency(x.gmv)} (${x.orders} orders)`} className="flex-1 rounded-t bg-brand-secondary/70 transition-colors hover:bg-brand-secondary-dark" style={{ height: `${Math.max(x.gmv > 0 ? 4 : 1, (x.gmv / peak) * 100)}%` }} />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-brand-muted"><span>{stats.daily[0]?.date}</span><span>{stats.daily.at(-1)?.date}</span></div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {([["Top products", stats.topProducts], ["Top boutiques", stats.topVendors]] as const).map(([title, list]) => (
          <section key={title} className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
            <h2 className="font-heading text-lg text-brand-dark">{title} <MetricInfo term="Ranked product sales" /></h2>
            {list.length === 0 ? <p className="mt-2 text-sm text-brand-muted">No sales in this period.</p> : (
              <ol className="mt-2 space-y-1.5 text-sm">
                {list.map((x, i) => (
                  <li key={x.id} className="flex justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="min-w-4 shrink-0 text-right tabular-nums text-brand-muted">{i + 1}.</span>
                      {title === "Top boutiques" ? <VendorMark url={d.vendorLogos[x.id]} name={x.name} size="xs" /> : null}
                      <span className="truncate">{x.name}</span>
                    </span>
                    <span className="shrink-0 text-brand-dark/70">{formatCurrency(x.revenue)} · {x.units}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
        <h2 className="font-heading text-lg text-brand-dark">Low stock</h2>
        {d.lowStock.length === 0 ? <p className="mt-2 text-sm text-brand-muted">Everything live has healthy stock.</p> : (
          <ul className="mt-2 space-y-1.5 text-sm">
            {d.lowStock.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                  <Link href={`/admin/products/${p.id}`} className="truncate font-medium text-brand-primary hover:underline">{p.name}</Link>
                  <span className="flex min-w-0 items-center gap-1.5 text-brand-muted">
                    <span aria-hidden="true">·</span>
                    <VendorMark url={p.vendorLogoUrl} name={p.vendor} size="xs" />
                    <span className="truncate">{p.vendor}</span>
                  </span>
                </span>
                <span className={p.stock === 0 ? "font-medium text-red-700" : "text-brand-secondary-dark"}>{p.stock === 0 ? "Out" : `${p.stock} left`}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/products?status=active&stock=low-stock" className="mt-3 inline-block text-xs font-medium text-brand-primary underline">View all low-stock products</Link><span className="mx-2 text-brand-muted">·</span><Link href="/admin/products?status=active&stock=out-of-stock" className="text-xs font-medium text-brand-primary underline">View all out-of-stock products</Link>
      </section>

      <section aria-labelledby="customers-heading" className="space-y-3 rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
        <div>
          <h2 id="customers-heading" className="font-heading text-lg text-brand-dark">Customers</h2>
          <p className="mt-1 text-sm text-brand-muted">Sign-ups for the last {days} days; buying habits are across all time, so a repeat purchase is spotted even when the first order was months ago. Counts only — no names or emails.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tile("Total customers", c.totalCustomers.toLocaleString("en-IN"), `${c.newCustomers.toLocaleString("en-IN")} new in ${days} days`)}
          {tile("Have bought", c.buyers.toLocaleString("en-IN"), c.totalCustomers > 0 ? `${pct(c.buyers / c.totalCustomers)} of all customers` : undefined)}
          {tile("Repeat buyers", c.repeatBuyers.toLocaleString("en-IN"), c.buyers > 0 ? `${pct(c.repeatRate)} of buyers · ${c.ordersPerBuyer} orders each` : undefined)}
          {tile("Orders from returning customers", c.periodOrders > 0 ? pct(c.returningShare) : "—", c.periodOrders > 0 ? `${c.returningOrders} of ${c.periodOrders} orders in ${days} days` : `no orders in ${days} days`)}
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-brand-muted">New sign-ups by day{c.newCustomers > 0 ? ` · ${c.newCustomersWhoBought} of ${c.newCustomers} have already placed an order` : ""}</p>
          <div className="mt-2 flex h-20 items-end gap-px" role="img" aria-label={`Daily new customers for the last ${days} days`}>
            {c.dailySignups.map((x) => (
              <div key={x.date} title={`${x.date}: ${x.count} new ${x.count === 1 ? "customer" : "customers"}`} className="flex-1 rounded-t bg-brand-primary/60 transition-colors hover:bg-brand-primary" style={{ height: `${Math.max(x.count > 0 ? 6 : 1, (x.count / signupPeak) * 100)}%` }} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-brand-muted"><span>{c.dailySignups[0]?.date}</span><span>{c.dailySignups.at(-1)?.date}</span></div>
        </div>
        {c.truncated ? <p className="text-xs text-brand-muted">This is a very large account base, so some figures are a lower bound.</p> : null}
      </section>

      <section aria-labelledby="report-heading" className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
        <h2 id="report-heading" className="font-heading text-lg text-brand-dark">Financial report</h2>
        <p className="mt-1 text-sm text-brand-muted">Gross merchandise value, product margin, refunds issued and net platform revenue for any date range — downloads as a spreadsheet.</p>
        {/* A plain GET form straight to the download route: no JavaScript needed, and the browser's own "Save file" flow handles the download. */}
        <form action="/api/admin/revenue-report" method="get" className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="report-from">From</Label>
            <Input id="report-from" type="date" name="from" defaultValue={monthStart} max={today} className="w-auto" />
          </div>
          <div>
            <Label htmlFor="report-to">To</Label>
            <Input id="report-to" type="date" name="to" defaultValue={today} max={today} className="w-auto" />
          </div>
          <Button type="submit" size="sm"><Download className="h-4 w-4" /> Download CSV</Button>
        </form>
      </section>
    </div>
  );
}
