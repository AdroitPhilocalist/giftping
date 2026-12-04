"use client";

import { Download, Eye, FileText } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function VendorApplicationDetails({
  vendorId, businessName, description, gstin, certificateAvailable, pan, licenceStatus, licenceDetails, bankName, bankLast4, bankIfsc, address,
}: {
  vendorId: string;
  businessName: string;
  description: string | null;
  gstin: string | null | undefined;
  certificateAvailable: boolean;
  pan: string | null | undefined;
  licenceStatus: string | null | undefined;
  licenceDetails: string | null | undefined;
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
      <a href={`/api/admin/vendors/${vendorId}/application`} className="ml-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand-primary underline underline-offset-2"><Download className="h-4 w-4" aria-hidden="true" /> Download application PDF</a>
      <Modal open={open} onOpenChange={setOpen} title={`${businessName} application`} description="All application details supplied by the prospective boutique." className="max-h-[calc(100vh-2rem)] max-w-2xl overflow-y-auto">
        <section className="space-y-5 text-sm">
          <Detail title="Business description"><p className="whitespace-pre-wrap leading-relaxed text-brand-dark/80">{description || "Not provided"}</p></Detail>
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail title="GSTIN"><p>{gstin || "Not provided"}</p></Detail>
            <Detail title="PAN"><p>{pan || "Not provided"}</p></Detail>
          </div>
          <Detail title="GST certificate">{certificateAvailable ? <a href={`/api/admin/vendors/${vendorId}/gst-certificate`} className="inline-flex items-center gap-1.5 font-medium text-brand-primary underline"><FileText className="h-4 w-4" aria-hidden="true" /> Download certificate</a> : <p>{gstin ? "Not on file — follow up with the applicant." : "Not applicable — no GSTIN provided."}</p>}</Detail>
          <Detail title="Product licences — self-declared"><p>{licenceStatus === "yes" ? "Vendor says licences or registrations are required" : licenceStatus === "no" ? "Vendor says none are required" : licenceStatus === "unsure" ? "Vendor is not sure" : "Not collected"}</p>{licenceDetails ? <p className="mt-2 whitespace-pre-wrap">{licenceDetails}</p> : null}<p className="mt-2 text-xs text-brand-muted">Review the products and follow up where needed. This is not licence verification.</p></Detail>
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
