"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, MessageSquareText } from "lucide-react";
import { moderateProductAction } from "@/lib/admin/product-moderation-actions";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";

export function ProductModerationControls({ productId, openOrders }: { productId: string; openOrders: number }) {
  const router = useRouter();
  const [mode, setMode] = useState<"hide" | "changes" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const hide = mode === "hide";
  const show = (next: "hide" | "changes") => { setReason(""); setError(""); setMode(next); };
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    start(async () => {
      const result = await moderateProductAction({ productId, reason, hide });
      if (result.error) { setError(result.error); return; }
      toast(hide ? "Product hidden and vendor notified." : "Change request sent to vendor.");
      setMode(null); router.refresh();
    });
  }
  return <>
    <Button size="sm" variant="secondary" onClick={() => show("changes")}><MessageSquareText className="mr-1.5 h-4 w-4" aria-hidden="true" /> Request changes</Button>
    <Button size="sm" variant="secondary" onClick={() => show("hide")}><EyeOff className="mr-1.5 h-4 w-4" aria-hidden="true" /> Hide product</Button>
    <Modal open={mode !== null} onOpenChange={(open) => { if (!open && !pending) setMode(null); }} title={hide ? "Hide this product?" : "Request changes"} description={hide ? "This product will no longer be available to new customers. The vendor will receive your reason and can resubmit it for review." : "The product stays live until the vendor edits it. Editing sends it back for review and temporarily removes it from the storefront."}>
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-xl bg-brand-accent/35 p-3 text-xs leading-relaxed text-brand-dark/80">{openOrders} {openOrders === 1 ? "paid order item is" : "paid order items are"} currently awaiting fulfilment or delivery. Hiding does not cancel or refund orders. Check affected orders and contact customers if fulfilment is at risk. Payments already in progress may complete after this count.</p>
        <div><label htmlFor="moderation-reason" className="mb-1.5 block text-sm font-medium">Reason for the vendor</label><Textarea id="moderation-reason" value={reason} onChange={(event) => setReason(event.target.value)} required minLength={5} maxLength={1000} rows={4} placeholder={hide ? "Explain why this product is being hidden and what the vendor should do." : "Explain exactly what the vendor needs to change."} /><p className="mt-1 text-xs text-brand-muted">Visible to the vendor · 5–1,000 characters</p></div>
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={pending} onClick={() => setMode(null)}>Cancel</Button><Button type="submit" disabled={pending || reason.trim().length < 5}>{pending ? "Saving…" : hide ? "Hide and notify vendor" : "Send request"}</Button></div>
      </form>
    </Modal>
  </>;
}
