import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";

export function MembershipInvitation({ pricePaise }: { pricePaise: number }) {
  return <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" aria-labelledby="membership-invitation-title">
    <div className="relative overflow-hidden rounded-[2rem] border border-brand-secondary/30 bg-brand-primary px-6 py-8 text-brand-on-primary shadow-lift sm:px-10 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-brand-secondary/25 sm:h-80 sm:w-80" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-14 h-48 w-48 rounded-full border border-brand-secondary/20 sm:h-64 sm:w-64" />
      <div className="relative flex flex-wrap items-end justify-between gap-6"><div className="max-w-2xl"><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-brand-secondary"><Sparkles className="h-4 w-4" aria-hidden="true" /> GiftPing membership</p><h2 id="membership-invitation-title" className="mt-3 font-heading text-3xl sm:text-4xl">A little more to love, all year.</h2><p className="mt-3 max-w-lg text-sm leading-relaxed text-brand-on-primary/75">An annual membership for people who love thoughtful gifting. Keep your special people and dates in your personal gifting diary. More benefits are being prepared.</p><p className="mt-4 text-sm font-medium">{formatCurrency(pricePaise / 100)} / year <span className="font-normal text-brand-on-primary/65">· renews automatically</span></p></div><Link href="/membership" className="inline-flex items-center gap-2 rounded-full bg-brand-secondary px-5 py-3 text-sm font-semibold text-brand-on-secondary transition-transform hover:-translate-y-0.5">Explore membership <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link></div>
    </div>
  </section>;
}
