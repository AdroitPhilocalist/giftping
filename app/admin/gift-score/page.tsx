import { GiftScoreTierControls } from "@/components/admin/GiftScoreTierControls";
import { createAdminClient } from "@/lib/db/admin";

export const metadata = { title: "GiftPing Score — Admin" };

export default async function GiftScoreAdminPage() {
  const { data } = await createAdminClient().from("gift_score_tiers").select("id, min_score, discount_percent, max_discount_amount, is_active").order("min_score");
  const tiers = (data ?? []).map((tier) => ({ id: tier.id, minScore: tier.min_score, discountPercent: Number(tier.discount_percent), maxDiscountAmount: Number(tier.max_discount_amount), isActive: tier.is_active }));
  return <div>
    <p className="text-xs font-medium uppercase tracking-[0.28em] text-brand-secondary-dark">Loyalty design</p>
    <h1 className="mt-2 font-heading text-3xl text-brand-dark">GiftPing Score rewards</h1>
    <p className="mt-2 max-w-2xl text-sm text-brand-muted">Checkout rewards are platform-funded, automatic and never stack with a coupon. Scores use verified, meaningful records over the last year—never visits or repeated clicks.</p>
    <div className="mt-7"><GiftScoreTierControls tiers={tiers} /></div>
    <section className="mt-7 rounded-card border border-brand-dark/10 bg-brand-accent/30 p-5 text-sm text-brand-dark/80"><h2 className="font-heading text-xl text-brand-dark">Score manual</h2><div className="mt-3 grid gap-3 sm:grid-cols-2"><p><strong>Account readiness — 15</strong><br />Name, verified phone and a saved address.</p><p><strong>People remembered — 20</strong><br />Diary contacts with interests and active occasions.</p><p><strong>Diary readiness — 15</strong><br />The user&apos;s diary readiness score, including upcoming moments that have been handled.</p><p><strong>Gifts followed through — 25</strong><br />Eligible fulfilled orders and gifts logged in the last 12 months.</p><p><strong>Helpful participation — 10</strong><br />Verified reviews and a deliberately small, capped wishlist contribution.</p><p><strong>Care over time — 15</strong><br />Meaningful activity spread across distinct months in the last year.</p></div><p className="mt-4">Each category is capped, the rolling window is 12 months, and browsing or repeated edits earn nothing. Discounts are platform-funded, automatic at checkout, and do not combine with coupons. Editing a tier takes effect for the next checkout.</p></section>
  </div>;
}
