"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelMembershipAction } from "@/lib/membership/actions";

export function MembershipCancel({ active = true }: { active?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return <div className="mt-5">{!confirming ? <button type="button" onClick={() => setConfirming(true)} className="text-sm text-brand-primary underline">{active ? "Cancel automatic renewal" : "Cancel this membership request"}</button> : <div className="rounded-xl border border-brand-dark/10 p-4 text-sm"><p>{active ? "Your membership remains available until the paid period ends. Future automatic renewals will stop." : "This cancels your membership request or stops future renewal. If a payment has already been captured, contact GiftPing if your membership does not appear."}</p><div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={pending} onClick={() => startTransition(async () => { const result = await cancelMembershipAction(); setMessage(result.error ?? "The subscription cancellation has been recorded."); if (!result.error) { setConfirming(false); router.refresh(); } })} className="rounded-full bg-brand-primary px-4 py-2 text-xs font-semibold text-brand-on-primary">{pending ? "Cancelling…" : "Confirm cancellation"}</button><button type="button" onClick={() => setConfirming(false)} className="text-xs text-brand-primary underline">Go back</button></div></div>}{message && <p role="status" className="mt-2 text-xs text-brand-muted">{message}</p>}</div>;
}
