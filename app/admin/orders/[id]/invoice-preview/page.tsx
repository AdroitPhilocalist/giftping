import { MetricInfo } from "@/components/ui/MetricInfo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getAdminOrder } from "@/lib/db/admin-orders";
import { requireRole } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/utils/format";

export const metadata = { title: "Invoice draft preview — GiftPing Admin" };

/** Internal, non-issued template. Values are read from the order, never current product prices. */
export default async function InvoicePreview({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const order = await getAdminOrder(id);
  if (!order) notFound();
  const addr = (order.delivery_address ?? {}) as Record<string, string | null>;
  return <main className="space-y-5">
    <Link href={`/admin/orders/${id}`} className="text-sm text-brand-secondary-dark underline underline-offset-2">← Back to order</Link>
    <div role="status" className="rounded-xl border border-brand-secondary/30 bg-brand-accent/50 p-4 text-sm text-brand-dark">
      <strong>Internal test preview — not a tax invoice.</strong> Business details are placeholders. Invoice numbering, place of supply, tax treatment for delivery and wrapping, and refunds still need confirmation before invoices can be issued.
    </div>
    <article className="space-y-6 rounded-card border border-brand-dark/10 bg-brand-surface p-5 shadow-card sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-brand-secondary-dark">GiftPing · test template</p><h1 className="mt-2 font-heading text-3xl">Customer invoice draft</h1></div><p className="text-sm text-brand-muted">Order {order.order_number}<br />Order date {new Date(order.placed_at ?? order.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p></div>
      <div className="grid gap-4 text-sm sm:grid-cols-2"><section><h2 className="font-medium">Seller details — placeholders</h2><p className="mt-1 text-brand-muted">Legal name: [TO BE PROVIDED]<br />GSTIN: [TO BE PROVIDED]<br />Registration status: [TO BE CONFIRMED]<br />Address: [TO BE PROVIDED]</p></section><section><h2 className="font-medium">Delivery recipient</h2><p className="mt-1 text-brand-muted">{addr.recipient_name || "Not recorded"}<br />{[addr.address_line1, addr.address_line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ") || "Address not recorded"}</p><p className="mt-1 text-xs text-brand-muted">Billing details and place of supply are not yet confirmed.</p></section></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead><tr className="border-b border-brand-dark/15 text-xs text-brand-muted"><th className="py-2">Product / HSN</th><th className="py-2">Qty</th><th className="py-2">GST % <MetricInfo term="Customer sale GST rate" /></th><th className="py-2">Included GST <MetricInfo term="Includes GST" /></th><th className="py-2 text-right">Paid <MetricInfo term="Order item amount" /></th></tr></thead><tbody>{order.items.map((item) => <tr key={item.id} className="border-b border-brand-dark/10"><td className="py-3">{item.product_name}{item.variant_label ? ` · ${item.variant_label}` : ""}<div className="text-xs text-brand-muted">HSN: {item.hsn_code || "not provided"}</div></td><td>{item.quantity}</td><td>{Number(item.gst_rate)}%</td><td>{formatCurrency(Number(item.gst_amount))}</td><td className="text-right">{formatCurrency(Number(item.total_price) - Number(item.discount_amount))}</td></tr>)}</tbody></table></div>
      <dl className="ml-auto max-w-sm space-y-1 text-sm">{[["Product subtotal", Number(order.subtotal)], ["Discount", -Number(order.discount_amount)], ["Delivery", Number(order.delivery_charge)], ["Gift wrap", Number(order.gift_wrap_charge)], ["Order total", Number(order.total_amount)], ["Product GST included", Number(order.gst_amount)]].map(([label, amount]) => <div key={String(label)} className="flex justify-between gap-4"><dt>{label} <MetricInfo term={label === "Product subtotal" ? "Subtotal" : label === "Product GST included" ? "Includes GST" : String(label)} /></dt><dd>{formatCurrency(Number(amount))}</dd></div>)}</dl>
      <p className="text-xs text-brand-muted">Product GST is the amount recorded with the order. This preview does not determine GST on delivery or wrapping, split IGST/CGST/SGST, assign an invoice number, or issue a customer document.</p>
    </article>
  </main>;
}
