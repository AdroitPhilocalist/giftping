import { MetricInfo } from "@/components/ui/MetricInfo";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { createAdminClient } from "@/lib/db/admin";
import { createClient } from "@/lib/db/server";
import { requireApprovedVendor } from "@/lib/db/vendor-portal";
import { formatCurrency } from "@/lib/utils/format";
import { getPayoutBreakdown } from "@/lib/vendor/payout-breakdown";

export const metadata = { title: "Payouts — GiftPing Vendor" };

async function fetchPages<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 500) {
    const result = await fetchPage(offset, offset + 499);
    if (result.error) throw new Error("Unable to load payout data. Please try again.");
    rows.push(...(result.data ?? []));
    if ((result.data?.length ?? 0) < 500) return rows;
  }
}

export default async function VendorPayoutsPage() {
  const { vendor } = await requireApprovedVendor();
  const d = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;

  // The vendor id comes from the signed-in session (never the request). The payout functions are service-role only, so this read uses the admin client scoped to that id.
  const client = await createClient();
  const [lines, settlements, { data: hold }, openDebits, earnings] = await Promise.all([
    fetchPages((from, to) => createAdminClient().rpc("settlement_items_all", { p_vendor_id: vendor.id }).order("order_item_id").range(from, to)),
    fetchPages((from, to) => client.from("vendor_settlements").select("id, amount, status, item_count, created_at, settled_at, payment_reference").eq("vendor_id", vendor.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to)),
    createAdminClient().from("platform_settings").select("value").eq("key", "payout_hold_days").maybeSingle(),
    fetchPages((from, to) => client.from("vendor_adjustments").select("id, amount, reason, created_at").eq("vendor_id", vendor.id).is("settlement_id", null).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to)),
    getPayoutBreakdown(vendor.id),
  ]);
  const all = lines ?? [];
  const dueLines = all.filter((l) => l.is_due).reduce((s, l) => s + Number(l.payout), 0);
  const debits = (openDebits ?? []).reduce((s, a) => s + Number(a.amount), 0); // negative
  const payable = Math.max(0, dueLines + debits);
  const upcoming = all.filter((l) => !l.is_due).sort((a, b) => +new Date(a.due_at) - +new Date(b.due_at));
  const inHold = upcoming.reduce((s, l) => s + Number(l.payout), 0);
  const paid = (settlements ?? []).filter((s) => s.status === "settled").reduce((s, x) => s + Number(x.amount), 0);
  const inPayment = (settlements ?? []).filter((s) => s.status === "pending" || s.status === "processing").reduce((s, x) => s + Number(x.amount), 0);
  const lineById = new Map(all.map((line) => [line.order_item_id, line]));
  const breakdown = earnings.map((row) => {
    const financial = Array.isArray(row.financials) ? row.financials[0] : row.financials;
    const order = Array.isArray(row.order) ? row.order[0] : row.order;
    const settlement = Array.isArray(financial?.settlement) ? financial.settlement[0] : financial?.settlement;
    const gross = row.fulfilment_status === "cancelled" ? 0 : Number(financial?.vendor_payout ?? 0);
    const refunded = row.fulfilment_status === "cancelled" ? 0 : Number(financial?.refunded_payout ?? 0);
    const net = Math.max(0, gross - refunded);
    const heldReturn = row.returns.some((r) => r.status === "requested" || r.status === "approved");
    const line = lineById.get(row.id);
    let status = "Awaiting delivery";
    if (!financial) status = "Earnings unavailable";
    else if (financial.settlement_id) status = settlement?.status === "settled" ? "Paid in settlement" : "In settlement";
    else if (row.fulfilment_status === "cancelled") status = "Cancelled";
    else if (net <= 0 || row.fulfilment_status === "returned") status = "Refunded";
    else if (heldReturn) status = "Return on hold";
    else if (line) status = line.is_due ? "Payable" : "In hold period";
    else if (row.fulfilment_status === "delivered") status = "Under review";
    return { ...row, order, financial, gross, refunded, net, status };
  });
  const grossEarnings = breakdown.reduce((sum, row) => sum + row.gross, 0);
  const refundedEarnings = breakdown.reduce((sum, row) => sum + row.refunded, 0);
  const returnHold = breakdown.filter((row) => row.status === "Return on hold").reduce((sum, row) => sum + row.net, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl text-brand-dark">Payouts</h1>
        <p className="mt-1 text-sm text-brand-muted">Earnings become payable after the {Number(hold?.value ?? 7)}-day delivery hold and the return window have both ended. Items with an open return remain on hold until it is resolved. GiftPing pays them to {d?.bank_account_name ?? "your bank account"} (••••{d?.bank_account_last4 ?? "----"}).</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Gross agreed earnings", grossEarnings], ["Earnings reversed by refunds", refundedEarnings], ["Paid so far", paid], ["Payable now", payable], ["In settlement", inPayment], ["Waiting for hold period", inHold], ["On hold for returns", returnHold], ["Open refund deductions", -debits]].map(([label, value]) => (
          <div key={label as string} className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4"><p className="text-xs uppercase tracking-wide text-brand-muted">{label as string} <MetricInfo term={label as string} /></p><p className="mt-1 font-heading text-2xl text-brand-dark">{formatCurrency(value as number)}</p></div>
        ))}
      </div>
      <p className="text-sm text-brand-muted">Gross agreed earnings are vendor amounts on paid orders before refunds, including orders not yet delivered. They are not customer sale prices. Paid and in-settlement amounts are net settlement totals; refund deductions can affect a later settlement.</p>

      <section>
        <h2 className="font-heading text-xl text-brand-dark">Earnings by order</h2>
        <p className="mt-1 text-sm text-brand-muted">Each line shows your agreed amount, any reversal and its current payout stage. Settlement statements include payment-level adjustments.</p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-brand-dark/10 bg-brand-surface"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-brand-light text-xs uppercase tracking-wide text-brand-muted"><tr>{["Order / product", "Units", "Agreed", "Refund reversal", "Net earning", "Payout stage"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-medium">{heading} <MetricInfo term={heading} /></th>)}</tr></thead><tbody className="divide-y divide-brand-dark/10">{breakdown.map((row) => <tr key={row.id}><td className="px-4 py-3"><span className="block font-medium text-brand-dark">{row.order?.order_number}</span><span className="text-brand-muted">{row.product_name}</span></td><td className="px-4 py-3">{row.quantity}</td><td className="px-4 py-3">{row.financial ? formatCurrency(row.gross) : "—"}</td><td className="px-4 py-3">{row.financial ? formatCurrency(row.refunded) : "—"}</td><td className="px-4 py-3 font-medium">{row.financial ? formatCurrency(row.net) : "—"}</td><td className="px-4 py-3"><Badge>{row.status}</Badge>{row.financial?.settlement_id && <a className="mt-1 block text-xs text-brand-primary underline" href={`/api/settlements/${row.financial.settlement_id}/csv`}>Settlement statement</a>}</td></tr>)}{breakdown.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-brand-muted">No earnings yet.</td></tr>}</tbody></table></div>
      </section>

      {(openDebits ?? []).length > 0 ? (
        <section>
          <h2 className="font-heading text-xl text-brand-dark">Refund deductions <MetricInfo term="Open refund deductions" /></h2>
          <p className="mt-1 text-sm text-brand-muted">Refunds on items that were already paid out. They&apos;re taken off your next payout{dueLines + debits < 0 ? " — right now they exceed what's payable, so they carry forward" : ""}.</p>
          <ul className="mt-3 divide-y divide-brand-dark/10 overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface text-sm">
            {(openDebits ?? []).map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 p-3"><span>{a.reason}</span><strong className="text-red-700">{formatCurrency(Number(a.amount))}</strong></li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="font-heading text-xl text-brand-dark">Settlements <MetricInfo term="Settlement amount" /></h2>
        {(settlements ?? []).length === 0 ? <p className="mt-3 text-sm text-brand-muted">No payouts yet.</p> : (
          <ul className="mt-3 divide-y divide-brand-dark/10 overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface">
            {(settlements ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div><p className="font-medium text-brand-dark">{formatCurrency(Number(s.amount))} <span className="font-normal text-brand-muted">· {s.item_count} lines</span></p>
                  <p className="text-xs text-brand-muted">{new Date(s.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}{s.payment_reference ? ` · bank ref ${s.payment_reference}` : ""}</p></div>
                <div className="flex items-center gap-3">
                  <Badge variant={s.status === "settled" ? "primary" : s.status === "failed" ? "neutral" : "gold"}>{s.status === "settled" ? "paid" : s.status === "failed" ? "voided" : "being paid"}</Badge>
                  {s.status !== "failed" ? <a href={`/api/settlements/${s.id}/csv`} className="inline-flex items-center gap-1 text-xs text-brand-primary underline"><Download className="h-3 w-3" /> Statement</a> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {upcoming.length > 0 ? (
        <section>
          <h2 className="font-heading text-xl text-brand-dark">Coming up <MetricInfo term="Waiting for hold period" /></h2>
          <ul className="mt-3 divide-y divide-brand-dark/10 overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface text-sm">
            {upcoming.slice(0, 15).map((l) => (
              <li key={l.order_item_id} className="flex flex-wrap justify-between gap-2 p-3">
                <span>{l.order_number} · {l.product_name} × {l.quantity}</span>
                <span className="text-brand-dark/70">{formatCurrency(Number(l.payout))} · payable {new Date(l.due_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
