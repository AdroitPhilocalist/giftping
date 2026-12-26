"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Truck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { acceptOrderAction, bookShipmentAction, reportFulfilmentIssueAction } from "@/lib/vendor/fulfilment-actions";
import { Modal } from "@/components/ui/Modal";
import { SHIPMENT_STATUS_LABEL } from "@/lib/integrations/shiprocket-status";
import type { VendorOrder } from "@/lib/db/vendor-portal";

/** Accept -> book courier -> read-only tracking summary. All authority is server-side; this only drives the forms. */
export function OrderFulfilment({
  order,
  defaultWeightGrams,
  courierEnabled,
  issue,
}: {
  order: VendorOrder;
  defaultWeightGrams: number;
  courierEnabled: boolean;
  issue: { reason: string } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pkg, setPkg] = useState({ weightGrams: String(defaultWeightGrams), lengthCm: "20", breadthCm: "15", heightCm: "10" });
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("");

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
      const result = await bookShipmentAction({ orderId: order.orderId, ...pkg });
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
        <Button size="sm" onClick={book} disabled={isPending || !courierEnabled}>
          {isPending ? "Booking…" : "Book courier"}
        </Button>
        {!courierEnabled ? <span className="text-xs text-brand-muted">Courier booking isn&apos;t switched on yet.</span> : null}
      </div>
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
