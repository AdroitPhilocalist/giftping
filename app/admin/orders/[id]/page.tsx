import { MetricInfo } from "@/components/ui/MetricInfo";
import { wrapStyleLabel } from "@/lib/commerce/wrap-styles";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { CancelOrderButton } from "@/components/admin/CancelOrderButton";
import { DecideReturnButtons, RefundLineButton, RetryRefundButton } from "@/components/admin/ReturnRefundControls";
import { VendorIdentity } from "@/components/admin/VendorIdentity";
import { Badge } from "@/components/ui/Badge";
import { getAdminOrder } from "@/lib/db/admin-orders";
import { RETURN_REASONS, type ReturnReason } from "@/lib/commerce/refunds";
import { formatCurrency } from "@/lib/utils/format";
import { getFulfilmentIssues } from "@/lib/db/fulfilment-issues";
import { createClient } from "@/lib/db/server";
import { ClearFulfilmentIssue } from "@/components/admin/ClearFulfilmentIssue";
import { getOrderGameReward } from "@/lib/db/orders";

export const metadata = { title: "Order — GiftPing Admin" };
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export default async function AdminOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ back?: string }> }) {
  const { id } = await params;
  const { back } = await searchParams;
  const backUrl = back === "/admin/orders" || back?.startsWith("/admin/orders?") ? back : "/admin/orders";
  if (!z.string().uuid().safeParse(id).success) notFound();
  const order = await getAdminOrder(id);
  if (!order) notFound();
  const issues = await getFulfilmentIssues([id]);
  const gameReward = await getOrderGameReward(id);
  const vendorIds = [...new Set(issues.map((issue) => issue.vendor_id))];
  const db = await createClient();
  const vendorResult = vendorIds.length ? await db.from("vendors").select("id,business_name").in("id", vendorIds) : { data: [], error: null };
  if (vendorResult.error) throw vendorResult.error;
  const vendorNames = new Map((vendorResult.data ?? []).map((vendor) => [vendor.id, vendor.business_name]));

  const customer = one(order.customer);
  const addr = (order.delivery_address ?? {}) as Record<string, string | null>;
  const capturedPayment = order.payments.find((p) => p.status === "captured");
  const paid = ["confirmed", "processing"].includes(order.status);
  const cancelled = ["cancelled", "refunded"].includes(order.status);
  const cancellable = ["created", "payment_initiated", "confirmed", "processing"].includes(order.status);
  const commission = order.items.reduce((s, i) => s + Number(one(i.financials)?.commission_amount ?? 0) - Number(one(i.financials)?.refunded_commission ?? 0), 0);
  const paidOrder = ["confirmed", "processing", "partially_shipped", "shipped", "partially_delivered", "delivered"].includes(order.status);
  const itemName = new Map(order.items.map((i) => [i.id, i.product_name]));
  const totalRefunded = order.refunds.filter((r) => r.status === "processed").reduce((s, r) => s + Number(r.amount), 0);

  return (
    <div className="space-y-6">
      <Link href={backUrl} className="inline-flex items-center gap-1 text-sm text-brand-muted hover:underline"><ArrowLeft className="h-4 w-4" /> Orders</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl text-brand-dark">{order.order_number}</h1>
          <p className="text-sm text-brand-muted">{customer?.full_name} · {customer?.email} · {new Date(order.placed_at ?? order.created_at).toLocaleString("en-IN")}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/admin/orders/${order.id}/invoice-preview`} className="text-sm text-brand-secondary-dark underline underline-offset-2">Preview invoice draft</Link>
          <Badge variant={cancelled ? "neutral" : "primary"}>{order.status.replace(/_/g, " ")}</Badge>
          {(cancellable || (cancelled && capturedPayment)) ? (
            <CancelOrderButton orderId={order.id} orderNumber={order.order_number} paid={paid || Boolean(capturedPayment)} alreadyCancelled={cancelled} refundPending={cancelled && Boolean(capturedPayment)} />
          ) : null}
        </div>
      </div>

      {cancelled && capturedPayment ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">This order is cancelled but its payment is still captured — the refund didn&apos;t complete{capturedPayment.failure_reason ? ` (${capturedPayment.failure_reason})` : ""}. Use “Retry refund”.</p>
      ) : null}
      {order.notes ? <p className="text-sm text-brand-dark/70"><span className="text-brand-muted">Note: </span>{order.notes}</p> : null}
      {issues.length > 0 && <section aria-label="Vendor fulfilment reports" className="space-y-3">{issues.map((issue) => <div key={issue.id} className="rounded-xl border border-brand-secondary/30 bg-brand-accent/40 p-4 text-sm text-brand-dark"><p className="font-semibold">{vendorNames.get(issue.vendor_id) ?? "Vendor"} · {issue.resolved_at ? "Report closed" : "Unable to fulfil — needs attention"}</p><p className="mt-2 whitespace-pre-wrap">{issue.reason}</p><p className="mt-2">The customer can see this reason in their order and notifications. Review the affected items and contact the customer and vendor. The order has not been automatically cancelled or refunded.</p>{!issue.resolved_at && <ClearFulfilmentIssue id={issue.id} orderId={order.id} />}</div>)}</section>}

      <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4">
        <h2 className="font-heading text-lg text-brand-dark">Items</h2>
        <ul className="mt-2 divide-y divide-brand-dark/10 text-sm">
          {order.items.map((i) => {
            const fin = one(i.financials);
            return (
              <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
                <div>
                  <p className="font-medium text-brand-dark">{i.product_name} × {i.quantity}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-brand-muted">
                    <VendorIdentity
                      name={one(i.vendor)?.business_name ?? "Boutique"}
                      logoUrl={one(i.vendor)?.logo_url}
                      size="xs"
                      nameClassName="text-xs font-medium text-brand-dark"
                    />
                    {i.variant_label ? <span>· {i.variant_label}</span> : null}
                    <span>· {i.fulfilment_status}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p>{formatCurrency(Number(i.total_price) - Number(i.discount_amount))} <MetricInfo term="Order item amount" /></p>
                  {Number(i.refunded_amount) > 0 ? <p className="text-xs text-red-700">refunded {formatCurrency(Number(i.refunded_amount))}</p> : null}
                  {fin ? <p className="text-xs text-brand-muted">{fin.pricing_model === "fixed" ? "margin" : `commission (${Number(fin.commission_rate)}%)`} {formatCurrency(Number(fin.commission_amount) - Number(fin.refunded_commission))} <MetricInfo term="Platform margin / commission" /> · vendor {formatCurrency(Number(fin.vendor_payout) - Number(fin.refunded_payout))} <MetricInfo term="Net earning" /></p> : null}
                  {paidOrder && i.fulfilment_status === "delivered" && fin ? (
                    <div className="mt-1 flex justify-end">
                      <RefundLineButton
                        line={{
                          orderItemId: i.id, productName: i.product_name, quantity: i.quantity, paid: Number(i.total_price) - Number(i.discount_amount), fixedPricing: fin.pricing_model === "fixed",
                          alreadyRefunded: Number(i.refunded_amount) + order.refunds.filter((r) => r.order_item_id === i.id && r.status === "pending").reduce((s, r) => s + Number(r.amount), 0),
                          returnedQuantity: i.returned_quantity, commission: Number(fin.commission_amount), payout: Number(fin.vendor_payout),
                          approvedReturn: (() => { const rr = order.return_requests.find((x) => x.order_item_id === i.id && x.status === "approved"); return rr ? { id: rr.id, quantity: rr.quantity } : null; })(),
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-brand-dark/10 pt-3 text-sm">
          {[["Subtotal", order.subtotal], [gameReward ? `Member game reward (${gameReward}%)` : "Discount" + (order.coupon_code ? ` (${order.coupon_code})` : ""), -Number(order.discount_amount)], ["Delivery", order.delivery_charge], [`Gift wrap${wrapStyleLabel(order.gift_wrap_style) ? ` (${wrapStyleLabel(order.gift_wrap_style)})` : ""}`, order.gift_wrap_charge]].map(([l, v]) => Number(v) !== 0 ? (
            <div key={String(l)} className="flex justify-between"><dt className="text-brand-muted">{l} <MetricInfo term={String(l).startsWith("Discount") || String(l).startsWith("Member game") ? "Discount" : String(l).startsWith("Gift wrap") ? "Gift wrap" : String(l)} /></dt><dd>{formatCurrency(Number(v))}</dd></div>
          ) : null)}
          <div className="flex justify-between font-medium"><dt>Total <MetricInfo term="Total" /></dt><dd>{formatCurrency(Number(order.total_amount))}</dd></div>
          <div className="flex justify-between text-brand-muted"><dt>Includes GST <MetricInfo term="Includes GST" /></dt><dd>{formatCurrency(Number(order.gst_amount))}</dd></div>
          <div className="flex justify-between text-brand-muted"><dt>Platform margin / commission <MetricInfo term="Platform margin / commission" /></dt><dd>{formatCurrency(commission)}</dd></div>
        </dl>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 text-sm">
          <h2 className="font-heading text-lg text-brand-dark">Delivery</h2>
          <p className="mt-2 font-medium">{addr.recipient_name}</p>
          <p className="text-brand-dark/70">{[addr.address_line1, addr.address_line2, addr.landmark].filter(Boolean).join(", ")}</p>
          <p className="text-brand-dark/70">{addr.city}, {addr.state} — {addr.pincode}</p>
          <p className="text-brand-muted">Mobile: {addr.phone}</p>
          {order.gift_message ? <p className="mt-2 italic text-brand-dark/70">Card: “{order.gift_message}”</p> : null}
        </section>
        <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 text-sm">
          <h2 className="font-heading text-lg text-brand-dark">Payments <MetricInfo term="Payment amount" /></h2>
          {order.payments.length === 0 ? <p className="mt-2 text-brand-muted">No payment attempt.</p> : (
            <ul className="mt-2 space-y-2">
              {order.payments.map((p) => (
                <li key={p.id}>
                  <p><Badge variant={p.status === "captured" ? "primary" : "neutral"}>{p.status}</Badge> <span className="ml-1">{formatCurrency(Number(p.amount))}{p.payment_method ? ` · ${p.payment_method}` : ""}</span></p>
                  <p className="text-xs text-brand-muted">{p.razorpay_payment_id ?? "—"}{p.refund_id ? ` · refund ${p.refund_id}` : ""}</p>
                  {p.failure_reason ? <p className="text-xs text-red-700">{p.failure_reason}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {order.return_requests.length > 0 || order.refunds.length > 0 ? (
        <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-lg text-brand-dark">Returns &amp; refunds</h2>
            {totalRefunded > 0 ? <p className="text-brand-muted">Refunded so far: <strong className="text-brand-dark">{formatCurrency(totalRefunded)}</strong> <MetricInfo term="Refund amount" /></p> : null}
          </div>
          {order.return_requests.length > 0 ? (
            <ul className="mt-3 space-y-3">
              {order.return_requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-brand-accent/40 p-3">
                  <div>
                    <p className="font-medium text-brand-dark">{itemName.get(r.order_item_id)} × {r.quantity} <Badge variant={r.status === "requested" ? "gold" : r.status === "approved" || r.status === "refunded" ? "primary" : "neutral"}>{r.status}</Badge></p>
                    <p className="text-xs text-brand-dark/70">{RETURN_REASONS[r.reason as ReturnReason] ?? r.reason} · {new Date(r.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p>
                    {r.details ? <p className="mt-1 text-brand-dark/80">“{r.details}”</p> : null}
                    {r.decision_note ? <p className="mt-1 text-xs text-brand-muted">Our note: {r.decision_note}</p> : null}
                  </div>
                  {r.status === "requested" ? <DecideReturnButtons returnId={r.id} productName={itemName.get(r.order_item_id) ?? "this item"} /> : null}
                  {r.status === "approved" ? <p className="text-xs text-brand-muted">Approved — issue the refund from the item above.</p> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {order.refunds.length > 0 ? (
            <ul className="mt-3 divide-y divide-brand-dark/10">
              {[...order.refunds].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p><Badge variant={r.status === "processed" ? "primary" : r.status === "failed" ? "neutral" : "gold"}>{r.status}</Badge> <span className="ml-1 font-medium">{formatCurrency(Number(r.amount))}</span> · {itemName.get(r.order_item_id)}{r.returned_quantity > 0 ? ` (${r.returned_quantity} back${r.restock ? ", restocked" : ""})` : ""}</p>
                    <p className="text-xs text-brand-muted">{r.reason} · {new Date(r.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{r.gateway_refund_id ? ` · ${r.gateway_refund_id}` : ""}</p>
                    {r.failure_reason ? <p className="text-xs text-red-700">{r.failure_reason}</p> : null}
                  </div>
                  {r.status !== "processed" ? <RetryRefundButton refundId={r.id} /> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {order.shipments.filter((s) => !s.is_return).length > 0 ? (
        <section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4 text-sm">
          <h2 className="font-heading text-lg text-brand-dark">Shipments</h2>
          <ul className="mt-2 space-y-3">
            {order.shipments.filter((s) => !s.is_return).map((s) => (
              <li key={s.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <VendorIdentity
                    name={one(s.vendor)?.business_name ?? "Boutique"}
                    logoUrl={one(s.vendor)?.logo_url}
                    size="xs"
                    nameClassName="text-sm font-medium text-brand-dark"
                  />
                  <span className="text-brand-muted">·</span>
                  <Badge>{s.status.replace(/_/g, " ")}</Badge>
                  <span className="text-brand-dark/70">{s.courier_name ?? ""} {s.awb_number ? `· AWB ${s.awb_number}` : ""}</span>
                </div>
                {[...(s.events ?? [])].sort((a, b) => +new Date(b.occurred_at) - +new Date(a.occurred_at)).slice(0, 4).map((e) => (
                  <p key={e.id} className="ml-3 text-xs text-brand-muted">{new Date(e.occurred_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} — {e.activity ?? e.raw_status}{e.location ? `, ${e.location}` : ""}</p>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
