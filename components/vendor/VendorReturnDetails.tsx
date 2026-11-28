"use client";

import { ExternalLink, Eye, Truck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function VendorReturnDetails({ productName, quantity, reason, details, decisionNote, submittedAt, pickup }: { productName: string; quantity: number; reason: string; details: string | null; decisionNote: string | null; submittedAt: string; pickup: { awb: string | null; courier: string | null; status: string; url: string | null } | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {details ? <p className="mt-1 line-clamp-2 text-sm text-brand-dark/75">“{details}”</p> : <p className="mt-1 text-xs text-brand-muted">No extra customer note.</p>}
      <Button size="sm" variant="ghost" className="mt-1 h-auto min-h-0 px-0 py-1 text-brand-secondary-dark" onClick={() => setOpen(true)}><Eye className="h-3.5 w-3.5" /> View return details</Button>
      <Modal open={open} onOpenChange={setOpen} title="Return request" description={`${productName} - ${quantity} ${quantity === 1 ? "unit" : "units"}`} className="max-h-[calc(100vh-2rem)] max-w-xl overflow-y-auto">
        <dl className="grid gap-4 text-sm sm:grid-cols-2"><Row label="Reason" value={reason} /><Row label="Submitted" value={submittedAt} /></dl>
        <Block title="Customer's note" value={details || "No additional details were provided."} />
        {decisionNote ? <Block title="GiftPing's decision note" value={decisionNote} /> : null}
        {pickup ? <div className="mt-5 rounded-xl border border-brand-primary/15 bg-brand-primary/5 p-3 text-sm"><p className="flex items-center gap-1 font-medium text-brand-primary"><Truck className="h-4 w-4" /> Return pickup {pickup.status}</p><p className="mt-1 text-brand-dark/75">{pickup.courier ?? "Courier"}{pickup.awb ? ` - AWB ${pickup.awb}` : ""}</p>{pickup.url ? <a href={pickup.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-brand-primary underline">Track return <ExternalLink className="h-3 w-3" /></a> : null}</div> : null}
      </Modal>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) { return <div><dt className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{label}</dt><dd className="mt-1 text-brand-dark/80">{value}</dd></div>; }
function Block({ title, value }: { title: string; value: string }) { return <div className="mt-5"><p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{title}</p><p className="mt-1 whitespace-pre-wrap rounded-xl border border-brand-dark/10 bg-brand-surface p-3 text-sm leading-relaxed text-brand-dark/80">{value}</p></div>; }
