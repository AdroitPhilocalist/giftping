"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function ReturnRequestDetails({ productName, quantity, reason, details, customer, boutique, submittedAt }: { productName: string; quantity: number; reason: string; details: string | null; customer: string | null; boutique: string; submittedAt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {details ? <p className="mt-1 line-clamp-2 text-sm text-brand-dark/75">“{details}”</p> : <p className="mt-1 text-xs text-brand-muted">No extra note was included.</p>}
      <Button size="sm" variant="ghost" className="mt-1 h-auto min-h-0 px-0 py-1 text-brand-secondary-dark" onClick={() => setOpen(true)}>
        <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View request details
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Return request" description={`${productName} - ${quantity} ${quantity === 1 ? "unit" : "units"}`} className="max-h-[calc(100vh-2rem)] max-w-xl overflow-y-auto">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <Row label="Customer" value={customer || "Unknown"} />
          <Row label="Boutique" value={boutique} />
          <Row label="Reason" value={reason} />
          <Row label="Submitted" value={submittedAt} />
        </dl>
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Customer&apos;s note</p>
          <p className="mt-1 whitespace-pre-wrap rounded-xl border border-brand-dark/10 bg-brand-surface p-3 text-sm leading-relaxed text-brand-dark/80">{details || "No additional details were provided."}</p>
        </div>
      </Modal>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{label}</dt><dd className="mt-1 text-brand-dark/80">{value}</dd></div>;
}
