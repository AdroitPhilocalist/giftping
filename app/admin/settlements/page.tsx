import { MetricInfo } from "@/components/ui/MetricInfo";
import Link from "next/link";
import { CreateSettlementButton } from "@/components/admin/SettlementControls";
import { VendorIdentity, VendorMark } from "@/components/admin/VendorIdentity";
import { Badge } from "@/components/ui/Badge";
import { requireRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/db/admin";
import { createClient } from "@/lib/db/server";
import { formatCurrency } from "@/lib/utils/format";
import { fetchAllRows } from "@/lib/db/paginate";
import { summarisePayoutTotals } from "@/lib/admin/payout-totals";

export const metadata = { title: "Payouts — GiftPing Admin" };
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
async function emptyPastEnd<T>(page: PromiseLike<{ data: T[] | null; error: { code?: string } | null }>) {
  const result = await page;
  return result.error?.code === "PGRST103" ? { data: [] as T[], error: null } : result;
}

export default async function AdminSettlementsPage() {
  await requireRole("admin"); // the payout functions are service-role only, called here AFTER the admin check
  const supabase = await createClient();
  const [overview, { data: settlements }, { data: hold }, earningData, settlementData] = await Promise.all([
    fetchAllRows((a, b) => emptyPastEnd(createAdminClient().rpc("payout_overview").order("business_name").order("vendor_id").range(a, b)), { maxRows: 50000 }),
    supabase.from("vendor_settlements").select("id, amount, status, item_count, created_at, settled_at, payment_reference, vendor:vendors ( business_name, logo_url )").order("created_at", { ascending: false }).limit(30),
    createAdminClient().from("platform_settings").select("value").eq("key", "payout_hold_days").maybeSingle(),
    fetchAllRows((a, b) => emptyPastEnd(supabase.from("order_items").select("id,vendor_id,fulfilment_status,order:orders!inner(status,placed_at),financials:order_item_financials(vendor_payout,refunded_payout)").not("order.placed_at", "is", null).not("order.status", "in", "(created,payment_initiated,cancelled)").order("id").range(a, b)), { maxRows: 50000 }),
    fetchAllRows((a, b) => emptyPastEnd(supabase.from("vendor_settlements").select("id,vendor_id,amount,status").order("id").range(a, b)), { maxRows: 50000 }),
  ]);
  const holdDays = Number(hold?.value ?? 7);
  const rows = overview.rows;
  const vendorIds = new Set(rows.map((r) => r.vendor_id));
  const totals = summarisePayoutTotals(earningData.rows.filter((item) => vendorIds.has(item.vendor_id) && item.fulfilment_status !== "cancelled").map((item) => {
    const financial = one(item.financials);
    return { vendorId: item.vendor_id, gross: Number(financial?.vendor_payout ?? 0), refunded: Number(financial?.refunded_payout ?? 0), available: !!financial };
  }), settlementData.rows.filter((s) => vendorIds.has(s.vendor_id)).map((s) => ({ vendorId: s.vendor_id, amount: Number(s.amount), status: s.status })));
  const incomplete = overview.truncated || earningData.truncated || settlementData.truncated || totals.missing > 0;
  // payout_overview returns money only, so the logos for its rows come from one small lookup rather than a second RPC.
  const { data: logos } = rows.length
    ? await supabase.from("vendors").select("id, logo_url").in("id", rows.map((r) => r.vendor_id))
    : { data: [] };
  const logoById = new Map((logos ?? []).map((v) => [v.id, v.logo_url]));
  // what a settlement would actually pay = payable lines minus refund deductions still waiting to be netted off
const netFor = (r: { payable: number; open_adjustments: number }) => Number(r.payable) + Number(r.open_adjustments);
  const totalPayable = rows.reduce((s, r) => s + Math.max(0, netFor(r)), 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl text-brand-dark">Vendor payouts</h1>
        <p className="mt-1 text-sm text-brand-muted">
          A delivered line becomes payable after the {holdDays}-day payout hold and the return window have both ended. An open return keeps that line out of settlements until resolved. Create a settlement, pay it by bank transfer, then record the reference —
          each line can be settled exactly once. <span className="text-brand-dark/80">Total payable now: <strong>{formatCurrency(totalPayable)}</strong> <MetricInfo term="Payable now" /></span>
        </p>
      </div>

      <section aria-labelledby="payout-summary-heading">
        <h2 id="payout-summary-heading" className="font-heading text-xl text-brand-dark">Payout overview</h2>
        <p className="mt-1 text-sm text-brand-muted">All-time amounts for the partner vendors listed below. Expected payout is the agreed vendor amount less recorded payout reversals; open returns remain included until resolved.</p>
        {incomplete ? <p role="alert" className="mt-3 rounded-xl bg-brand-accent/40 p-3 text-sm text-brand-dark">Overall earnings and remaining balance are unavailable because some financial records are missing or the data limit was reached.</p> : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { label: "Gross vendor earnings", value: incomplete ? null : totals.gross, hint: "Before refund reversals" },
            { label: "Expected after refunds", value: incomplete ? null : totals.expected, hint: "Gross earnings less recorded reversals" },
            { label: "Paid to vendors", value: overview.truncated || settlementData.truncated ? null : totals.paid, hint: "Settlements marked paid" },
            { label: "Estimated remaining", value: incomplete ? null : totals.remaining, hint: "Includes holds and settlements in progress" },
            { label: "Payable now", value: overview.truncated ? null : totalPayable, hint: "Eligible lines after open deductions" },
            { label: "In settlement", value: overview.truncated || settlementData.truncated ? null : totals.inProgress, hint: "Created but not marked paid" },
          ].map((card) => <div key={card.label} className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{card.label} <MetricInfo term={card.label} /></p><p className="mt-2 font-heading text-2xl text-brand-dark">{card.value === null ? "Unavailable" : formatCurrency(card.value)}</p><p className="mt-1 text-xs text-brand-muted">{card.hint}</p></div>)}
        </div>
        {totals.overpaid > 0 && !incomplete ? <p className="mt-3 text-sm text-brand-muted">{formatCurrency(totals.overpaid)} has been paid above current net earnings for some vendors, such as after refunds. It is shown separately and does not offset other vendors’ balances.</p> : null}
        <p className="mt-3 text-xs text-brand-muted">Remaining is an estimate across paid orders, including undelivered items. It is not the amount ready to transfer; returns, cancellations and refund adjustments can change it. Payouts are marked paid manually and do not confirm a bank transfer.</p>
      </section>

      <section aria-labelledby="ov-heading">
        <h2 id="ov-heading" className="sr-only">Per vendor</h2>
        {rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-brand-dark/15 p-10 text-center text-sm text-brand-muted">No partner vendors yet.</p>
        ) : (
          <ul className="divide-y divide-brand-dark/10 overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface">
            {rows.map((r) => (
              <li key={r.vendor_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <VendorMark url={logoById.get(r.vendor_id)} name={r.business_name} size="sm" />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-brand-dark">{r.business_name} {r.status === "suspended" ? <Badge variant="gold">suspended</Badge> : null}</p>
                    <p className="text-xs text-brand-muted">In hold {formatCurrency(Number(r.in_hold))} <MetricInfo term="Delivered, still on hold" /> · paid so far {formatCurrency(Number(r.settled))} <MetricInfo term="Paid to vendors" />{r.open_settlements > 0 ? ` · ${r.open_settlements} awaiting payment` : ""}{Number(r.open_adjustments) < 0 ? ` · ${formatCurrency(-Number(r.open_adjustments))} of refunds to deduct` : ""}{Number(r.open_adjustments) < 0 ? <MetricInfo term="Open refund deductions" /> : null}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right"><p className="font-heading text-lg text-brand-dark">{formatCurrency(Math.max(0, netFor(r)))}</p><p className="text-xs text-brand-muted">payable <MetricInfo term="Payable now" /> · {r.payable_items} {r.payable_items === 1 ? "line" : "lines"}</p></div>
                  <CreateSettlementButton vendorId={r.vendor_id} name={r.business_name} amountLabel={formatCurrency(Math.max(0, netFor(r)))} disabled={netFor(r) <= 0} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="hist-heading">
        <h2 id="hist-heading" className="font-heading text-xl text-brand-dark">Settlements <MetricInfo term="Settlement amount" /></h2>
        {(settlements ?? []).length === 0 ? <p className="mt-3 text-sm text-brand-muted">None yet.</p> : (
          <ul className="mt-3 divide-y divide-brand-dark/10 overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface">
            {(settlements ?? []).map((s) => (
              <li key={s.id}>
                <Link href={`/admin/settlements/${s.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-brand-accent/40">
                  <div className="min-w-0">
                    <VendorIdentity
                      name={one(s.vendor)?.business_name ?? "Boutique"}
                      logoUrl={one(s.vendor)?.logo_url}
                      size="sm"
                      subtitle={`${new Date(s.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })} · ${s.item_count} lines${s.payment_reference ? ` · ref ${s.payment_reference}` : ""}`}
                    />
                  </div>
                  <div className="flex items-center gap-3 text-sm"><span>{formatCurrency(Number(s.amount))}</span><Badge variant={s.status === "settled" ? "primary" : s.status === "failed" ? "neutral" : "gold"}>{s.status === "failed" ? "voided" : s.status}</Badge></div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
