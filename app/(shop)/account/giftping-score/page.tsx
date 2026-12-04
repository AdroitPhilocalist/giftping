import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronRight, ShieldCheck, Sparkles } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { getGiftPingScore } from "@/lib/gifting-score/service";

export const metadata = { title: "How GiftPing Score works — GiftPing" };

export default async function GiftPingScorePage() {
  const user = await requireRole("customer", "vendor", "admin");
  const score = await getGiftPingScore(user.id);
  return <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <Link href="/account" className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Back to account</Link>
    <section className="account-score mt-5 rounded-card bg-brand-dark px-6 py-8 text-brand-on-primary shadow-lift sm:px-9">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-brand-secondary"><Sparkles className="h-4 w-4" /> GiftPing Score</p>
      <h1 className="mt-3 font-heading text-4xl">Thoughtful gifting, made visible.</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-brand-on-primary/75">Your current score is <strong className="text-brand-secondary">{score.score}/100</strong>. It reflects real preparation and follow-through, not how often you open the app.</p>
    </section>

    <section className="mt-8">
      <h2 className="font-heading text-2xl text-brand-dark">Your score, explained</h2>
      <p className="mt-2 text-sm leading-6 text-brand-muted">Every point is shown below. Open no calculator: the numbers explain exactly what counted for you, the maximum available, and your clearest next step.</p>
      <div className="mt-5 space-y-3">
        {score.breakdown.map((item) => <article key={item.key} className="overflow-hidden rounded-card border border-brand-dark/10 bg-brand-surface">
          <div className="flex items-start justify-between gap-4 bg-brand-accent/25 px-5 py-4">
            <div><h3 className="font-heading text-xl text-brand-dark">{item.label}</h3><p className="mt-1 text-sm leading-5 text-brand-muted">{item.summary}</p></div>
            <p className="shrink-0 font-heading text-2xl text-brand-primary">{item.points}<span className="text-sm text-brand-muted">/{item.max}</span></p>
          </div>
          <div className="divide-y divide-brand-dark/10 px-5">
            {item.rules.map((rule) => <div key={rule.label} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:gap-x-6"><div><p className="font-medium text-brand-dark">{rule.label}</p><p className="mt-0.5 text-sm leading-5 text-brand-muted">{rule.detail}</p></div><p className="self-start font-semibold text-brand-primary">+{rule.earned}/{rule.max}</p></div>)}
          </div>
          <div className="flex gap-2 border-t border-brand-dark/10 bg-brand-surface px-5 py-3 text-sm text-brand-dark"><ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-brand-secondary-dark" /><span><strong>Next step:</strong> {item.improve}</span></div>
        </article>)}
      </div>
    </section>

    <section className="mt-8 rounded-card border border-brand-secondary/25 bg-brand-accent/45 p-6">
      <h2 className="font-heading text-2xl text-brand-dark">The rules in one place</h2>
      <ul className="mt-4 space-y-3 text-sm leading-6 text-brand-dark/80">
        <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand-secondary-dark" /> Orders, logged gifts and verified reviews count only from the last 12 months.</li>
        <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand-secondary-dark" /> Every section has a cap, so one activity cannot earn the whole score.</li>
        <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand-secondary-dark" /> Diary readiness is converted from its own 100-point planning score into up to 15 GiftPing Score points.</li>
        <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand-secondary-dark" /> Your score is recalculated when you return, so it reflects your current, meaningful activity.</li>
      </ul>
    </section>

    <section className="mt-6 rounded-card border border-brand-dark/10 p-6 text-sm text-brand-muted"><h2 className="flex items-center gap-2 font-heading text-xl text-brand-dark"><ShieldCheck className="h-5 w-5 text-brand-secondary-dark" /> What does not affect it</h2><p className="mt-2 leading-6">Browsing, refreshing pages, repeated edits, and empty clicks earn no points. There are caps on every category, so no single action—including spending—can carry a score to the top.</p></section>
  </main>;
}
