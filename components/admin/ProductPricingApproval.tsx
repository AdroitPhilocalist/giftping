"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveProductAction } from "@/lib/admin/actions";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { formatCurrency } from "@/lib/utils/format";

export function ProductPricingApproval({ id, cost, variants, currentMrp, currentSelling, live }: {
  id: string; cost: number | null; currentMrp: number; currentSelling: number; live: boolean;
  variants: { id: string; name: string; value: string; vendorAdjustment: number | null; retailAdjustment: number }[];
}) {
  const router = useRouter();
  const [mrp, setMrp] = useState(currentMrp > 0 ? String(currentMrp) : "");
  const [selling, setSelling] = useState(currentSelling > 0 ? String(currentSelling) : "");
  const [adjustments, setAdjustments] = useState<Record<string, string>>(() => Object.fromEntries(variants.map((v) => [v.id, String(v.retailAdjustment)])));
  const [pending, start] = useTransition();
  return <form className="mt-4 space-y-3 rounded-xl border border-brand-dark/10 p-4" onSubmit={(event) => {
    event.preventDefault();
    start(async () => {
      const result = await approveProductAction(id, { mrp: Number(mrp), selling: Number(selling), expectedCost: cost ?? 0, variants: variants.map((v) => ({ id: v.id, adjustment: Number(adjustments[v.id]), vendor_adjustment: v.vendorAdjustment ?? 0 })) });
      if (result.error) toast(result.error); else { toast(live ? "Customer prices saved" : "Product approved"); router.refresh(); }
    });
  }}>
    <p className="text-sm font-medium">Vendor amount: {cost === null ? "Not provided" : formatCurrency(cost)}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <div><Label htmlFor={`mrp-${id}`}>MRP (₹)</Label><Input id={`mrp-${id}`} required type="number" min="0.01" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} /></div>
      <div><Label htmlFor={`selling-${id}`}>Selling price (₹)</Label><Input id={`selling-${id}`} required type="number" min="0.01" step="0.01" value={selling} onChange={(e) => setSelling(e.target.value)} /></div>
    </div>
    {variants.map((v) => <div key={v.id} className="grid items-end gap-2 sm:grid-cols-2">
      <p className="text-sm">{v.name}: {v.value} · vendor adjustment {v.vendorAdjustment === null ? "not provided" : formatCurrency(v.vendorAdjustment)}</p>
      <div><Label htmlFor={`retail-${v.id}`}>Customer price adjustment (₹)</Label><Input id={`retail-${v.id}`} required type="number" step="0.01" value={adjustments[v.id]} onChange={(e) => setAdjustments({ ...adjustments, [v.id]: e.target.value })} /></div>
    </div>)}
    <Button size="sm" disabled={pending || cost === null || variants.some((v) => v.vendorAdjustment === null)} type="submit">{live ? "Save customer prices" : "Set prices and approve"}</Button>
  </form>;
}
