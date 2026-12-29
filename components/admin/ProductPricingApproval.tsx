"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, Calculator, ReceiptText, Sparkles } from "lucide-react";
import { approveProductAction } from "@/lib/admin/actions";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { formatCurrency } from "@/lib/utils/format";
import { pricingTaxEstimate, type InputCreditScenario } from "@/lib/admin/pricing-tax-estimate";
import { priceFromGross } from "@/lib/vendor/vendor-price-tax";

export function ProductPricingApproval({ id, cost, vendorGstRate, vendorHasGstin, customerGstRate, hsn, variants, currentMrp, currentSelling, live }: {
  id: string; cost: number | null; currentMrp: number; currentSelling: number; live: boolean;
  vendorGstRate: number | null; vendorHasGstin: boolean; customerGstRate: number; hsn: string | null;
  variants: { id: string; name: string; value: string; vendorAdjustment: number | null; retailAdjustment: number }[];
}) {
  const router = useRouter();
  const [mrp, setMrp] = useState(currentMrp > 0 ? String(currentMrp) : "");
  const [selling, setSelling] = useState(currentSelling > 0 ? String(currentSelling) : "");
  const [adjustments, setAdjustments] = useState<Record<string, string>>(() => Object.fromEntries(variants.map((v) => [v.id, String(v.retailAdjustment)])));
  // A vendor declaration is a suggestion, not confirmation of the rate on GiftPing's sale.
  const suggestedRate = vendorHasGstin && vendorGstRate !== null && vendorGstRate >= 0 && vendorGstRate <= 28 ? String(vendorGstRate) : "";
  const [customerRate, setCustomerRate] = useState(live ? String(customerGstRate) : suggestedRate);
  const [taxReviewed, setTaxReviewed] = useState(false);
  const [pending, start] = useTransition();
  const [creditScenario, setCreditScenario] = useState<InputCreditScenario>("unknown");
  const effectiveScenario = creditScenario === "full" && (!vendorHasGstin || vendorGstRate === null) ? "unknown" : creditScenario;
  const sale = selling.trim() === "" ? null : Number(selling);
  const outputRate = customerRate.trim() === "" ? null : Number(customerRate);
  const validOutputRate = outputRate !== null && Number.isFinite(outputRate) && outputRate >= 0 && outputRate <= 28 && Math.abs(outputRate * 100 - Math.round(outputRate * 100)) < 1e-7;
  const estimate = cost !== null && sale !== null && Number.isFinite(sale) && sale > 0 && validOutputRate
    ? pricingTaxEstimate(Number(cost), vendorGstRate === null ? null : Number(vendorGstRate), sale, outputRate, effectiveScenario) : null;
  const vendorBreakdown = cost !== null && vendorGstRate !== null ? priceFromGross(Number(cost), Number(vendorGstRate)) : null;
  return <form className="mt-4 overflow-hidden rounded-2xl border border-brand-primary/15 bg-brand-surface shadow-sm" onSubmit={(event) => {
    event.preventDefault();
    start(async () => {
      const result = await approveProductAction(id, { mrp: Number(mrp), selling: Number(selling), expectedCost: cost ?? 0, customerGstRate: outputRate!, variants: variants.map((v) => ({ id: v.id, adjustment: Number(adjustments[v.id]), vendor_adjustment: v.vendorAdjustment ?? 0 })) });
      if (result.error) toast(result.error); else { toast(live ? "Customer prices saved" : "Product approved"); router.refresh(); }
    });
  }}>
    <div className="relative overflow-hidden bg-brand-primary px-5 py-5 text-brand-on-primary sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-16 h-40 w-40 rounded-full border border-brand-on-primary/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-1 -top-9 h-28 w-28 rounded-full border border-brand-on-primary/10" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div><p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-brand-on-primary/75"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> GIFTPING PRICING DESK</p><h3 className="mt-1 font-heading text-xl">Price with clarity.</h3><p className="mt-1 text-xs leading-relaxed text-brand-on-primary/75">Your purchase, customer price and margin in one place.</p></div>
        <span className="rounded-full border border-brand-on-primary/20 bg-brand-on-primary/10 px-3 py-1 text-xs">Base product · per item</span>
      </div>
    </div>
    <div className="space-y-5 p-5 sm:p-6">
      <section className="rounded-xl border border-brand-dark/10 bg-brand-accent/20 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-xs font-medium uppercase tracking-wider text-brand-muted">01 / Vendor purchase</p><p className="mt-1 font-medium text-brand-dark">Amount to vendor <MetricInfo term="Amount to vendor" /></p><p className="mt-1 text-xs leading-relaxed text-brand-muted">{vendorHasGstin ? "GSTIN provided; verify the vendor invoice and credit eligibility." : "No GSTIN provided; registration status needs review."}</p></div>
          <p className="font-heading text-2xl tabular-nums text-brand-primary">{cost === null ? "Not provided" : formatCurrency(cost)}</p>
        </div>
        {vendorBreakdown ? <div className="mt-4 grid grid-cols-3 gap-3 border-t border-brand-dark/10 pt-3 text-xs"><div><p className="text-brand-muted">Before GST <MetricInfo term="Vendor price before GST" description="The vendor amount before the GST declared by the vendor." /></p><p className="mt-1 font-medium tabular-nums">{formatCurrency(vendorBreakdown.net)}</p></div><div><p className="text-brand-muted">Declared GST · {Number(vendorGstRate)}% <MetricInfo term="Vendor GST amount" /></p><p className="mt-1 font-medium tabular-nums">{formatCurrency(vendorBreakdown.tax)}</p></div><div><p className="text-brand-muted">Total <MetricInfo term="Amount to vendor" /></p><p className="mt-1 font-medium tabular-nums">{formatCurrency(Number(cost))}</p></div></div> : <p className="mt-3 text-xs text-brand-muted">Vendor GST breakdown not provided.</p>}
      </section>

      <section className="space-y-4">
        <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent/50 text-brand-primary"><Calculator className="h-5 w-5" aria-hidden="true" /></span><div><p className="text-xs font-medium uppercase tracking-wider text-brand-muted">02 / Customer pricing</p><h4 className="mt-1 font-medium text-brand-dark">Set your listing price</h4><p className="mt-1 text-xs leading-relaxed text-brand-muted">MRP is the reference price; the selling price is what customers pay before any coupons.</p></div></div>
        {currentMrp > 0 && !live ? <p className="rounded-lg bg-brand-accent/25 px-3 py-2 text-xs text-brand-muted">These customer prices are prefilled from the last saved listing. Check them before approving.</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><Label htmlFor={`mrp-${id}`}>MRP (₹)</Label><MetricInfo term="MRP" /></div><Input id={`mrp-${id}`} required type="number" min="0.01" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} /></div>
          <div><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><Label htmlFor={`selling-${id}`}>Selling price (₹)</Label><MetricInfo term="Selling price" /></div><Input id={`selling-${id}`} className="border-brand-primary/40 font-semibold" required type="number" min="0.01" step="0.01" value={selling} onChange={(e) => setSelling(e.target.value)} /></div>
        </div>
        <div className="rounded-xl border border-brand-dark/10 p-4">
          <div className="flex items-start gap-2"><ReceiptText className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" /><div><p className="text-sm font-medium">Customer sale breakdown</p><p className="mt-1 text-xs leading-relaxed text-brand-muted">HSN: {hsn || "not provided"}. Confirm the GST rate for GiftPing’s sale; it is not a margin setting.</p></div></div>
          <div className="mt-4"><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><Label htmlFor={`customer-gst-${id}`}>Customer sale GST rate (%)</Label><MetricInfo term="Customer sale GST rate" /></div><Input id={`customer-gst-${id}`} required type="number" min="0" max="28" step="0.01" value={customerRate} onChange={(event) => { setCustomerRate(event.target.value); setTaxReviewed(false); }} /><p className="mt-1 text-xs leading-relaxed text-brand-muted">{live ? "Current customer-sale rate; review any change before saving." : suggestedRate ? "Suggested from the vendor’s declaration. Verify it for GiftPing’s sale before approval." : "Enter the applicable rate for GiftPing’s sale. The vendor’s rate may be different."}</p></div>
          <label className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-brand-dark/80"><input type="checkbox" className="mt-0.5" checked={taxReviewed} onChange={(event) => setTaxReviewed(event.target.checked)} required /> I have reviewed the customer-sale GST rate and HSN for this product.</label>
          {estimate ? <div className="mt-4 grid grid-cols-3 gap-3 border-t border-brand-dark/10 pt-3 text-xs"><div><p className="text-brand-muted">Before GST <MetricInfo term="Customer price before GST" description="The customer selling price before the GST included in it." /></p><p className="mt-1 font-medium tabular-nums">{formatCurrency(estimate.customer.net)}</p></div><div><p className="text-brand-muted">GST <MetricInfo term="Customer GST amount" description="The GST included in the customer selling price at the rate entered. It is not an extra amount added to that price." /></p><p className="mt-1 font-medium tabular-nums">{formatCurrency(estimate.customer.tax)}</p></div><div><p className="text-brand-muted">Customer price <MetricInfo term="Selling price" /></p><p className="mt-1 font-medium tabular-nums">{formatCurrency(estimate.customer.gross)}</p></div></div> : <p className="mt-3 text-xs text-brand-muted">Enter a selling price and customer GST rate to see the breakdown.</p>}
        </div>
      </section>

      <section className="space-y-3 border-t border-brand-dark/10 pt-5">
        <div><p className="text-xs font-medium uppercase tracking-wider text-brand-muted">03 / Margin estimate</p><h4 className="mt-1 font-medium text-brand-dark">Explore your numbers</h4></div>
        <div><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><Label htmlFor={`credit-${id}`}>Input credit estimate</Label><MetricInfo term="Input credit estimate" /></div><select id={`credit-${id}`} value={effectiveScenario} onChange={(event) => setCreditScenario(event.target.value as InputCreditScenario)} className="w-full rounded-button border border-brand-dark/15 bg-brand-surface px-3 py-2.5 text-sm text-brand-dark focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/30"><option value="unknown">Not confirmed</option><option value="full" disabled={!vendorHasGstin || vendorGstRate === null}>Illustrate full declared vendor GST credit</option><option value="none">No vendor GST credit</option></select></div>
        {estimate ? <div className="rounded-xl bg-brand-accent/30 p-4"><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="text-brand-muted">Price difference before GST adjustment <MetricInfo term="Price difference before GST adjustment" /></span><span className="font-medium tabular-nums">{formatCurrency(estimate.grossDifference)}</span></div>{estimate.gstDifference !== null ? <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-brand-muted"><span>Output GST less assumed input credit <MetricInfo term="Output GST less assumed input credit" /></span><span className="tabular-nums">{formatCurrency(estimate.gstDifference)}</span></div> : null}<div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-brand-dark/10 pt-3"><div><p className="text-sm font-medium">Estimated margin <MetricInfo term="Estimated margin" /></p><p className="mt-0.5 text-xs text-brand-muted">Before other costs</p></div><p className="font-heading text-xl tabular-nums text-brand-primary" aria-live="polite">{estimate.marginBeforeOtherCosts === null ? "Confirm input credit" : formatCurrency(estimate.marginBeforeOtherCosts)}</p></div></div> : <p className="rounded-xl bg-brand-accent/25 px-4 py-3 text-xs text-brand-muted">Add a selling price and customer GST rate to explore the estimated margin.</p>}
        <p className="text-xs leading-relaxed text-brand-muted">Estimates only; credit must be verified against the vendor invoice. Excludes coupons, variants, delivery, fees and other costs. This choice does not record or claim credit.</p>
      </section>
      {variants.length > 0 ? <section className="space-y-3 border-t border-brand-dark/10 pt-5"><div><p className="text-xs font-medium uppercase tracking-wider text-brand-muted">Product options</p><h4 className="mt-1 font-medium">Variant adjustments</h4><p className="mt-1 text-xs leading-relaxed text-brand-muted">A customer price adjustment is added to the selling price when that option is selected. Enter 0 for no change.</p></div>
        {variants.map((v) => <div key={v.id} className="grid items-end gap-2 rounded-xl bg-brand-accent/20 p-3 sm:grid-cols-2"><p className="text-sm">{v.name}: {v.value}<span className="mt-1 block text-xs text-brand-muted">Vendor adjustment: {v.vendorAdjustment === null ? "not provided" : formatCurrency(v.vendorAdjustment)} <MetricInfo term="Vendor price adjustment" /></span></p><div><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><Label htmlFor={`retail-${v.id}`}>Customer price adjustment (₹)</Label><MetricInfo term="Customer price adjustment" /></div><Input id={`retail-${v.id}`} required type="number" step="0.01" value={adjustments[v.id]} onChange={(e) => setAdjustments({ ...adjustments, [v.id]: e.target.value })} /></div></div>)}
      </section> : null}
      <div className="flex items-center justify-between gap-3 border-t border-brand-dark/10 pt-4"><p className="hidden text-xs text-brand-muted sm:block">Review your prices before saving.</p><Button size="sm" disabled={pending || !taxReviewed || !validOutputRate || cost === null || variants.some((v) => v.vendorAdjustment === null)} type="submit">{live ? "Save customer prices" : "Set prices and approve"} <ArrowDown className="ml-1 h-3.5 w-3.5 -rotate-90" aria-hidden="true" /></Button></div>
    </div>
  </form>;
}
