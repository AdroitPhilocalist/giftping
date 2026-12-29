"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleDollarSign, PackageCheck, Settings2, Truck } from "lucide-react";
import { saveDeliverySettings } from "@/lib/admin/delivery-settings-actions";
import type { DeliverySettingsInput } from "@/lib/admin/delivery-settings-schema";
import { formatCurrency } from "@/lib/utils/format";

type Values = { freeDeliveryThreshold: number; deliveryQuoteBuffer: number; deliveryCharge: number; expressSurcharge: number; liveCourierCheckout: boolean };

export function DeliverySettings({ initial, liveQuotes, liveQuotesAvailable, shiprocketConfigured }: { initial: Values; liveQuotes: boolean; liveQuotesAvailable: boolean; shiprocketConfigured: boolean }) {
  const [values, setValues] = useState<DeliverySettingsInput>({ freeDeliveryThreshold: String(initial.freeDeliveryThreshold), deliveryQuoteBuffer: String(initial.deliveryQuoteBuffer), deliveryCharge: String(initial.deliveryCharge), expressSurcharge: String(initial.expressSurcharge), liveCourierCheckout: initial.liveCourierCheckout });
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const fields: { key: Exclude<keyof DeliverySettingsInput, "liveCourierCheckout">; label: string; help: string }[] = [
    { key: "freeDeliveryThreshold", label: "Free-delivery threshold", help: "Free delivery applies when one vendor’s products total more than this amount after discounts. Purchases from different vendors are not combined." },
    { key: "deliveryQuoteBuffer", label: "Live quote buffer", help: "Added to the courier quote per paid vendor shipment. GiftPing covers the delivery charge for shipments that qualify for free delivery." },
    { key: "deliveryCharge", label: "Standard delivery charge", help: "A flat charge per vendor shipment used only when fixed-price checkout is active." },
    { key: "expressSurcharge", label: "Express surcharge", help: "Added per vendor shipment for express delivery in fixed-price checkout. It is not used for live courier quotes." },
  ];
  const save = () => startTransition(async () => {
    const result = await saveDeliverySettings(values);
    setMessage({ text: result.error ?? "Delivery settings saved. New checkout quotes will use these values.", error: Boolean(result.error) });
    if (!result.error) router.refresh();
  });

  return <div className="space-y-6">
    <div className="rounded-3xl border border-brand-primary/10 bg-gradient-to-br from-brand-accent/45 via-brand-surface to-brand-surface p-6 shadow-card sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brand-secondary-dark">Operations / delivery</p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-heading text-3xl text-brand-dark">Delivery settings</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-muted">Manage what customers pay for delivery, and see how your storefront is currently configured.</p></div><span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-primary text-brand-on-primary"><Truck className="h-6 w-6" aria-hidden="true" /></span></div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4"><p className="text-xs text-brand-muted">Checkout mode</p><p className="mt-1 font-semibold text-brand-dark">{liveQuotes ? "Live courier quotes" : "Fixed delivery charges"}</p></div>
        <div className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4"><p className="text-xs text-brand-muted">Shiprocket credentials</p><p className="mt-1 font-semibold text-brand-dark">{shiprocketConfigured ? "Configured" : "Not configured"}</p></div>
        <div className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-4"><p className="text-xs text-brand-muted">Current free delivery above</p><p className="mt-1 font-semibold text-brand-dark">{formatCurrency(initial.freeDeliveryThreshold)} per vendor</p></div>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-brand-muted">“Configured” means credentials are present; it does not confirm KYC or connectivity. Shiprocket credentials and the deployment safeguard are configured by the developer.</p>
    </div>

    <section className="rounded-3xl border border-brand-dark/10 bg-brand-surface p-6 shadow-card sm:p-8">
      <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-accent text-brand-primary"><CircleDollarSign className="h-5 w-5" aria-hidden="true" /></span><div><h2 className="font-heading text-2xl text-brand-dark">Customer delivery charges</h2><p className="mt-1 text-sm text-brand-muted">Amounts are in rupees. Changes apply to new checkout quotes, not previously placed orders.</p></div></div>
      <label className="mt-6 flex items-start gap-3 rounded-2xl border border-brand-dark/10 bg-brand-light/50 p-4"><input type="checkbox" checked={values.liveCourierCheckout} onChange={(event) => { setMessage(null); setValues((old) => ({ ...old, liveCourierCheckout: event.target.checked })); }} className="mt-1" /><span><span className="block text-sm font-semibold text-brand-dark">Enable live courier rates at checkout</span><span className="mt-1 block text-xs leading-relaxed text-brand-muted">When off, customers see the fixed charges below. When on, Shiprocket rates are used if this deployment permits them. Live checkout requires valid packed measurements for every product and an available Shiprocket quote.</span>{!liveQuotesAvailable && <span className="mt-2 block text-xs font-medium text-brand-secondary-dark">Live quotes are not enabled for this deployment. Contact the developer before switching them on.</span>}</span></label>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">{fields.map((field) => <div key={field.key} className="rounded-2xl border border-brand-dark/10 bg-brand-light/50 p-4"><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><label htmlFor={field.key} className="block text-sm font-semibold text-brand-dark">{field.label}</label><MetricInfo term={field.label} /></div><div className="mt-2 flex items-center gap-2 rounded-xl border border-brand-dark/15 bg-brand-surface px-3"><span className="text-brand-muted">₹</span><input id={field.key} type="number" inputMode="decimal" min="0" max="1000000" step="0.01" value={values[field.key]} onChange={(event) => { setMessage(null); setValues((old) => ({ ...old, [field.key]: event.target.value })); }} className="w-full bg-transparent py-2.5 text-sm text-brand-dark outline-none" aria-describedby={`${field.key}-help`} /></div><p id={`${field.key}-help`} className="mt-2 text-xs leading-relaxed text-brand-muted">{field.help}</p></div>)}</div>
      <div className="mt-6 flex flex-wrap items-center gap-4"><button type="button" onClick={save} disabled={pending} className="inline-flex items-center gap-2 rounded-full bg-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-on-primary disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />{pending ? "Saving…" : "Save delivery settings"}</button>{message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-red-700" : "text-sm text-brand-primary"}>{message.text}</p>}</div>
    </section>

    <div className="grid gap-4 lg:grid-cols-2"><section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-5"><h2 className="flex items-center gap-2 font-heading text-lg text-brand-dark"><PackageCheck className="h-5 w-5 text-brand-primary" /> Courier selection</h2><p className="mt-2 text-sm leading-relaxed text-brand-muted">For live quotes, customers can choose the lowest-cost or fastest option. Vendors see eligible couriers for the customer’s choice. If those aren’t available, the current cheapest option is shown with a warning.</p></section><section className="rounded-2xl border border-brand-dark/10 bg-brand-surface p-5"><h2 className="flex items-center gap-2 font-heading text-lg text-brand-dark"><Settings2 className="h-5 w-5 text-brand-primary" /> Managed by Shiprocket</h2><p className="mt-2 text-sm leading-relaxed text-brand-muted">Courier availability, Shiprocket plan, rate cards and final courier charges are managed in Shiprocket. The buffer and free-delivery rules above control GiftPing’s customer charge.</p></section></div>
  </div>;
}
