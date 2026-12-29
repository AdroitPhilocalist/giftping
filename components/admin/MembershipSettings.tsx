"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { saveMembershipSettings } from "@/lib/admin/membership-actions";
import type { MembershipSettings as Settings } from "@/lib/membership/settings";

export function MembershipSettings({ initial, members, checkoutConfigured }: { initial: Settings; members: number | null; checkoutConfigured: boolean }) {
  const [price, setPrice] = useState(String(initial.annualPricePaise / 100));
  const [visible, setVisible] = useState(initial.visible);
  const [purchasesEnabled, setPurchasesEnabled] = useState(initial.purchasesEnabled);
  const [benefits, setBenefits] = useState(initial.benefitDescriptions.join("\n"));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const router = useRouter();
  function save() {
    if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(price.trim())) { setMessage("Enter a valid yearly price with up to two decimal places."); return; }
    const annualPricePaise = Math.round(Number(price) * 100);
    const benefitDescriptions = benefits.split("\n").map((b) => b.trim()).filter(Boolean);
    startTransition(async () => {
      const result = await saveMembershipSettings({ annualPricePaise, visible, purchasesEnabled, benefitDescriptions });
      setMessage(result.error ?? "Membership settings saved.");
      if (!result.error) router.refresh();
    });
  }
  return <div className="space-y-6"><div className="rounded-3xl border border-brand-secondary/20 bg-brand-primary p-7 text-brand-on-primary sm:p-9"><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-brand-secondary"><Sparkles className="h-4 w-4" /> Programme management</p><h1 className="mt-3 font-heading text-4xl">GiftPing Membership</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-brand-on-primary/75">Configure the annual membership programme and its storefront presentation.</p><div className="mt-6 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-brand-on-primary/15 bg-brand-on-primary/5 p-4"><p className="text-xs text-brand-on-primary/65">Active subscriptions</p><p className="mt-1 text-lg font-semibold">{members === null ? "Database setup required" : members}</p></div><div className="rounded-xl border border-brand-on-primary/15 bg-brand-on-primary/5 p-4"><p className="text-xs text-brand-on-primary/65">Membership checkout</p><p className="mt-1 text-lg font-semibold">{checkoutConfigured && initial.purchasesEnabled && members !== null ? "Enabled" : "Not enabled"}</p></div></div><p className="mt-3 text-xs text-brand-on-primary/65">Enabled indicates configuration is present; it does not verify gateway credentials or webhook delivery.</p></div>
    <section className="space-y-5 rounded-3xl border border-brand-dark/10 bg-brand-surface p-6 shadow-card sm:p-8"><div><h2 className="font-heading text-2xl text-brand-dark">Programme details</h2><p className="mt-2 text-sm text-brand-muted">Price changes apply to new subscriptions. Existing members retain their original recurring price.</p></div><div><div className="flex flex-wrap items-center gap-1 [&>label]:mb-0"><label htmlFor="membership-price" className="block text-sm font-semibold text-brand-dark">Annual price (₹)</label><MetricInfo term="Annual membership price" /></div><input id="membership-price" type="number" min="1" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-2 w-full max-w-xs rounded-xl border border-brand-dark/15 bg-brand-light px-3 py-2.5 text-sm" /></div><label className="flex items-start gap-3 text-sm text-brand-dark"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="mt-1" /><span><strong>Show homepage membership invitation</strong><span className="mt-1 block text-xs text-brand-muted">The membership page and account link remain accessible.</span></span></label><label className="flex items-start gap-3 text-sm text-brand-dark"><input type="checkbox" checked={purchasesEnabled} onChange={(e) => setPurchasesEnabled(e.target.checked)} className="mt-1" /><span><strong>Allow new membership purchases</strong><span className="mt-1 block text-xs text-brand-muted">Requires subscription checkout and webhooks to be enabled for this deployment. Turning this off does not cancel existing memberships.</span></span></label><div><label htmlFor="membership-benefits" className="block text-sm font-semibold text-brand-dark">Benefit descriptions</label><p className="mt-1 text-xs text-brand-muted">Optional, one per line. Descriptions are public text only; saving them does not implement or grant a benefit. Add descriptions only once the benefits are available.</p><textarea id="membership-benefits" rows={5} maxLength={1440} value={benefits} onChange={(e) => setBenefits(e.target.value)} className="mt-2 w-full rounded-xl border border-brand-dark/15 bg-brand-light p-3 text-sm" /></div><div className="flex flex-wrap items-center gap-4"><button type="button" onClick={save} disabled={pending} className="rounded-full bg-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-on-primary disabled:opacity-50">{pending ? "Saving…" : "Save settings"}</button><p role="status" className="text-sm text-brand-dark">{message}</p></div></section></div>;
}
