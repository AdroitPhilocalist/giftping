"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { saveGiftScoreTierAction } from "@/lib/admin/gift-score-actions";

type Tier = { id: string; minScore: number; discountPercent: number; maxDiscountAmount: number; isActive: boolean };

export function GiftScoreTierControls({ tiers }: { tiers: Tier[] }) {
  const [rows, setRows] = useState(tiers);
  const [pending, startTransition] = useTransition();
  const change = (id: string, patch: Partial<Tier>) => setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row));
  const save = (tier: Tier) => startTransition(async () => {
    const result = await saveGiftScoreTierAction(tier);
    if (result.error) toast.error(result.error);
    else toast.success("Score reward tier saved.");
  });
  return <div className="overflow-hidden rounded-card border border-brand-dark/10 bg-brand-surface">
    <div className="grid grid-cols-[1fr_1fr_1fr_auto_auto] gap-3 border-b border-brand-dark/10 bg-brand-accent/35 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-brand-muted"><span>Score from</span><span>Reward <MetricInfo term="GiftPing Score reward" /></span><span>Reward cap <MetricInfo term="GiftPing Score reward cap" /></span><span>Live</span><span /></div>
    {rows.map((tier) => <div key={tier.id} className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-center gap-3 border-b border-brand-dark/10 px-4 py-3 last:border-b-0">
      <Input aria-label="Score threshold" inputMode="numeric" value={tier.minScore} onChange={(e) => change(tier.id, { minScore: Number(e.target.value) })} />
      <Input aria-label="Discount percent" inputMode="decimal" value={tier.discountPercent} onChange={(e) => change(tier.id, { discountPercent: Number(e.target.value) })} />
      <Input aria-label="Maximum reward" inputMode="decimal" value={tier.maxDiscountAmount} onChange={(e) => change(tier.id, { maxDiscountAmount: Number(e.target.value) })} />
      <input aria-label="Tier active" type="checkbox" checked={tier.isActive} onChange={(e) => change(tier.id, { isActive: e.target.checked })} className="h-4 w-4 accent-brand-primary" />
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => save(tier)}>Save</Button>
    </div>)}
  </div>;
}
