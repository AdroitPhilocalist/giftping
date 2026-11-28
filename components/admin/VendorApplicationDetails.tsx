"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function VendorApplicationDetails({
  businessName, description, gstin, pan, bankName, bankLast4, bankIfsc, address,
}: {
  businessName: string;
  description: string | null;
  gstin: string | null | undefined;
  pan: string | null | undefined;
  bankName: string | null | undefined;
  bankLast4: string | null | undefined;
  bankIfsc: string | null | undefined;
  address: { line1?: string; city?: string; state?: string; pincode?: string } | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="mt-3 line-clamp-2 text-sm text-brand-dark/70">{description || "No business description was provided."}</p>
      <Button size="sm" variant="secondary" className="mt-3" onClick={() => setOpen(true)}>
        <Eye className="h-4 w-4" aria-hidden="true" /> View full application
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={`${businessName} application`} description="All application details supplied by the prospective boutique." className="max-h-[calc(100vh-2rem)] max-w-2xl overflow-y-auto">
        <section className="space-y-5 text-sm">
          <Detail title="Business description"><p className="whitespace-pre-wrap leading-relaxed text-brand-dark/80">{description || "Not provided"}</p></Detail>
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail title="GSTIN"><p>{gstin || "Not provided"}</p></Detail>
            <Detail title="PAN"><p>{pan || "Not provided"}</p></Detail>
          </div>
          <Detail title="Bank account"><p>{bankName || "Not provided"}{bankLast4 ? ` - ending ${bankLast4}` : ""}{bankIfsc ? ` - IFSC ${bankIfsc}` : ""}</p></Detail>
          <Detail title="Pickup address"><p className="leading-relaxed">{address ? [address.line1, address.city, address.state, address.pincode].filter(Boolean).join(", ") : "Not provided"}</p></Detail>
        </section>
      </Modal>
    </>
  );
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{title}</p><div className="mt-1 rounded-xl border border-brand-dark/10 bg-brand-surface p-3 text-brand-dark/80">{children}</div></div>;
}
