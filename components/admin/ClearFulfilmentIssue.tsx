"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clearFulfilmentIssueAction } from "@/lib/admin/fulfilment-issue-actions";

export function ClearFulfilmentIssue({ id, orderId }: { id: string; orderId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  return <div className="mt-3"><button type="button" disabled={pending} onClick={() => { if (!window.confirm("Clear this flag? This allows the vendor to accept again. It does not cancel or refund the order. Contact the customer and vendor about the outcome first.")) return; start(async () => { const result = await clearFulfilmentIssueAction(id, orderId); if (result.error) setError(result.error); else router.refresh(); }); }} className="rounded-lg border border-brand-secondary-dark px-3 py-1.5 text-sm font-medium text-brand-dark disabled:opacity-50">{pending ? "Clearing…" : "Clear flag"}</button>{error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}</div>;
}
