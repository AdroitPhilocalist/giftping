"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Truck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { acceptOrderAction, bookShipmentAction, getCourierQuoteAction, reportFulfilmentIssueAction } from "@/lib/vendor/fulfilment-actions";
import { Modal } from "@/components/ui/Modal";
import { SHIPMENT_STATUS_LABEL } from "@/lib/integrations/shiprocket-status";
import type { VendorOrder } from "@/lib/db/vendor-portal";
import { dispatchOptions } from "@/lib/integrations/courier-ranking";

/** Accept -> book courier -> read-only tracking summary. All authority is server-side; this only drives the forms. */
export function OrderFulfilment({
  order,
  defaultWeightGrams,
  courierEnabled,
  issue,
  quotePreviewEnabled,
}: {
  order: VendorOrder;
  defaultWeightGrams: number;
  courierEnabled: boolean;
  issue: { reason: string } | null;
  quotePreviewEnabled: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isQuotePending, startQuoteTransition] = useTransition();
  const savedPackage = order.deliveryPlan?.package;
  const [pkg, setPkg] = useState({ weightGrams: String(savedPackage?.weightGrams ?? defaultWeightGrams), lengthCm: String(savedPackage?.lengthCm ?? 20), breadthCm: String(savedPackage?.breadthCm ?? 15), heightCm: String(savedPackage?.heightCm ?? 10) });
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [quoteResult, setQuoteResult] = useState<{ packageKey: string; quote: unknown; request: Record<string, string | number> } | null>(null);
  const [courierChoice, setCourierChoice] = useState<{ packageKey: string; courierId: number } | null>(null);
  const packageKey = JSON.stringify(pkg);
  const currentQuote = quoteResult?.packageKey === packageKey ? quoteResult : null;
  const currentCouriers = currentQuote ? courierOptions(currentQuote.quote) : [];
  const dispatch = currentQuote && order.deliveryPlan ? dispatchOptions(currentQuote.quote, order.deliveryPlan) : null;
  const selectedCourier = courierChoice?.packageKey === packageKey && dispatch?.options.some((option) => option.courierId === courierChoice.courierId) ? courierChoice.courierId : null;

  const shipment = order.shipment;
  const pending = order.items.some((i) => i.fulfilment_status === "pending");
  const cancelled = ["cancelled", "refunded"].includes(order.orderStatus);

  function accept() {
    setError(null);
    startTransition(async () => {
      const result = await acceptOrderAction(order.orderId);
      if (result.error) setError(result.error);
      else {
        toast.success("Order accepted — pack it, then book the courier.");
        router.refresh();
      }
    });
  }

  function book() {
    setError(null);
    startTransition(async () => {
      const result = await bookShipmentAction({ orderId: order.orderId, ...pkg, ...(selectedCourier ? { courierId: selectedCourier } : {}) });
      if (result.error) {
        setError(result.error);
        router.refresh();
        return;
      }
      toast.success(`Courier booked — AWB ${result.awb}.`);
      if (result.warning) toast(result.warning);
      router.refresh();
    });
  }

  function showQuotes() {
    setError(null);
    const requestedKey = packageKey;
    startQuoteTransition(async () => {
      const result = await getCourierQuoteAction({ orderId: order.orderId, ...pkg });
      if (result.error || !result.request || !result.quote) { setQuoteResult(null); setError(result.error ?? "No response from Shiprocket."); return; }
      setQuoteResult({ packageKey: requestedKey, quote: result.quote, request: result.request });
    });
  }

  if (cancelled) return <p className="text-sm text-brand-muted">This order was cancelled.</p>;
  if (issue) return <div role="status" className="rounded-xl border border-brand-secondary/30 bg-brand-accent/40 p-3 text-sm text-brand-dark"><p className="font-semibold">Unable to fulfil · reported to GiftPing</p><p className="mt-1 whitespace-pre-wrap">{issue.reason}</p><p className="mt-1">GiftPing is reviewing this. Contact the admin if anything changes.</p></div>;

  if (shipment?.awb_number) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-primary/5 p-3 text-sm">
        <div>
          <p className="flex items-center gap-2 font-medium text-brand-primary">
            <Truck className="h-4 w-4" />
            {SHIPMENT_STATUS_LABEL[shipment.status] ?? shipment.status}
          </p>
          <p className="text-brand-dark/70">
            {shipment.courier_name ?? "Courier"} · AWB {shipment.awb_number}
            {shipment.estimated_delivery ? ` · ETA ${shipment.estimated_delivery}` : ""}
          </p>
        </div>
        {shipment.tracking_url ? (
          <a href={shipment.tracking_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-brand-primary underline">
            Track <ExternalLink className="h-3 w-3" />
          </a>
        ) : null}
      </div>
    );
  }

  if (pending) {
    return (
      <div>
        <Button size="sm" onClick={accept} disabled={isPending}>
          {isPending ? "Accepting…" : "Accept order"}
        </Button>
        <Button type="button" size="sm" variant="secondary" className="ml-2" onClick={() => { setError(null); setReportOpen(true); }}>Unable to fulfil</Button>
        <Modal open={reportOpen} onOpenChange={setReportOpen} title="Unable to fulfil this order?" description="Explain the issue clearly. Your reason will be shared with GiftPing and the customer. This does not cancel or refund the order.">
          <label htmlFor={`issue-${order.orderId}`} className="block text-sm font-medium text-brand-dark">Reason (at least 20 characters)</label>
          <textarea id={`issue-${order.orderId}`} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={4} className="mt-2 w-full rounded-xl border border-brand-dark/20 bg-brand-surface p-3 text-sm" placeholder="For example, the item was damaged and a replacement is unavailable." />
          <p className="mt-1 text-xs text-brand-muted">Please avoid private information. {reason.length}/500</p>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          <div className="mt-4 flex gap-2"><Button type="button" disabled={isPending} onClick={() => { setError(null); startTransition(async () => { const result = await reportFulfilmentIssueAction(order.orderId, reason); if (result.error) setError(result.error); else { setReportOpen(false); toast.success("GiftPing and the customer have been notified."); router.refresh(); } }); }}>{isPending ? "Sending…" : "Send report"}</Button><Button type="button" variant="secondary" onClick={() => setReportOpen(false)}>Go back</Button></div>
        </Modal>
        {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
      </div>
    );
  }

  if (!order.items.every((item) => item.fulfilment_status === "confirmed")) {
    return <p className="text-sm text-brand-muted">See order details for each item’s status.</p>;
  }

  return (
    <div className="space-y-3 rounded-xl border border-brand-dark/10 p-3">
      <p className="text-sm font-medium text-brand-dark">Book courier pickup</p>
      <p className="text-xs leading-relaxed text-brand-muted">Weigh the complete parcel, including all products, gift wrapping, cushioning and outer packaging. Measure its outside length, breadth and height after packing. Correct the values below before checking courier options; different measurements can change the available couriers and rates.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["weightGrams", "Weight (g)"],
            ["lengthCm", "Length (cm)"],
            ["breadthCm", "Breadth (cm)"],
            ["heightCm", "Height (cm)"],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <Label htmlFor={`${key}-${order.orderId}`}>{label}</Label>
            <Input
              id={`${key}-${order.orderId}`}
              inputMode="decimal"
              value={pkg[key]}
              onChange={(e) => setPkg((p) => ({ ...p, [key]: e.target.value }))}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        {(quotePreviewEnabled || order.deliveryPlan) && <Button type="button" size="sm" variant="secondary" onClick={showQuotes} disabled={isPending || isQuotePending || !courierEnabled}>{isQuotePending ? "Checking options…" : "View courier options"}</Button>}
        <Button size="sm" onClick={book} disabled={isPending || isQuotePending || !courierEnabled || (order.deliveryPlan ? !selectedCourier : quotePreviewEnabled && (!currentQuote || currentCouriers.length === 0))}>
          {isPending ? "Booking…" : "Book courier"}
        </Button>
        {!courierEnabled ? <span className="text-xs text-brand-muted">Courier booking isn&apos;t switched on yet.</span> : null}
      </div>
      {order.deliveryPlan ? <p className="text-xs text-brand-muted">Check the actual packed parcel measurements and select an eligible courier. Viewing options does not book a courier.</p> : quotePreviewEnabled && <p className="text-xs text-brand-muted">Check the packed parcel measurements and view options before booking. Viewing options does not book a courier; Book courier still uses the current automatic selection.</p>}
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
      {dispatch && <fieldset className="space-y-2 rounded-xl border border-brand-dark/10 p-3"><legend className="px-1 text-sm font-semibold">Eligible couriers <MetricInfo term="Estimated courier rate" /></legend>{dispatch.fallback && <p className="text-xs text-brand-secondary-dark">The original delivery estimate or cost is no longer available. These are the current cheapest options; the delivery estimate or GiftPing’s cost may change. Contact GiftPing if this needs attention.</p>}{dispatch.options.length === 0 && <p className="text-sm text-red-700">No eligible couriers are currently available. Contact GiftPing.</p>}{dispatch.options.map((option) => <label key={option.courierId} className="flex items-center gap-2 text-sm"><input type="radio" name={`courier-${order.orderId}`} checked={selectedCourier === option.courierId} onChange={() => setCourierChoice({ packageKey, courierId: option.courierId })} /><span>{option.name} · ₹{(option.ratePaise / 100).toFixed(2)} · about {option.deliveryDays} days</span></label>)}</fieldset>}
      {currentQuote && quotePreviewEnabled && !order.deliveryPlan && <CourierQuotePreview quote={currentQuote.quote} request={currentQuote.request} />}
    </div>
  );
}

function courierOptions(quote: unknown): Record<string, unknown>[] {
  const body = quote && typeof quote === "object" && !Array.isArray(quote) ? quote as Record<string, unknown> : {};
  const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data as Record<string, unknown> : {};
  return Array.isArray(data.available_courier_companies) ? data.available_courier_companies.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item)) : [];
}

function CourierQuotePreview({ quote, request }: { quote: unknown; request: Record<string, string | number> }) {
  const couriers = courierOptions(quote);
  const show = (value: unknown) => value === null || value === undefined || value === "" ? "Not provided" : String(value);
  return <section aria-label="Courier quote preview" className="space-y-4 rounded-xl border border-brand-secondary/30 bg-brand-light p-4">
    <div><h3 className="font-heading text-lg text-brand-dark">Available courier options</h3><p className="mt-1 text-xs text-brand-muted">{couriers.length} options returned by Shiprocket. These are estimates and may change. Viewing a quote does not choose a courier or schedule pickup.</p></div>
    <p className="text-xs text-brand-muted">Pickup {show(request.pickupPincode)} → delivery {show(request.deliveryPincode)} · {show(request.weightKg)} kg · {show(request.lengthCm)} × {show(request.breadthCm)} × {show(request.heightCm)} cm · declared value ₹{show(request.declaredValue)} <MetricInfo term="Declared shipment value" /> · prepaid</p>
    {couriers.length === 0 ? <p className="text-sm text-brand-muted">Shiprocket did not return any courier options. See the response below for details.</p> : <ul className="grid gap-3 sm:grid-cols-2">{couriers.map((courier, index) => <li key={`${show(courier.courier_company_id)}-${index}`} className="rounded-xl border border-brand-dark/10 bg-brand-surface p-3"><p className="font-medium text-brand-dark">{show(courier.courier_name)}</p><dl className="mt-2 grid grid-cols-2 gap-2 text-xs"><div><dt className="text-brand-muted">Estimated rate <MetricInfo term="Estimated courier rate" /></dt><dd className="font-medium text-brand-dark">{courier.rate === null || courier.rate === undefined || courier.rate === "" ? "Not provided" : `₹${show(courier.rate)}`}</dd></div><div><dt className="text-brand-muted">Estimated delivery</dt><dd className="font-medium text-brand-dark">{courier.estimated_delivery_days === null || courier.estimated_delivery_days === undefined || courier.estimated_delivery_days === "" ? "Not provided" : `${show(courier.estimated_delivery_days)} days`}</dd></div><div><dt className="text-brand-muted">Courier ID</dt><dd>{show(courier.courier_company_id)}</dd></div><div><dt className="text-brand-muted">Chargeable weight</dt><dd>{courier.charge_weight === null || courier.charge_weight === undefined || courier.charge_weight === "" ? "Not provided" : `${show(courier.charge_weight)} kg`}</dd></div></dl><details className="mt-3 text-xs"><summary className="cursor-pointer text-brand-primary">All courier details</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-brand-light p-2">{JSON.stringify(courier, null, 2)}</pre></details></li>)}</ul>}
    <details className="text-xs"><summary className="cursor-pointer font-medium text-brand-primary">Full Shiprocket response</summary><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-brand-surface p-3">{JSON.stringify(quote, null, 2)}</pre></details>
  </section>;
}
