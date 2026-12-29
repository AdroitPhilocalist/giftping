import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { getMembershipSettings, getMembershipStatus } from "@/lib/membership/server";
import { formatCurrency } from "@/lib/utils/format";
import { MembershipCancel } from "@/components/shop/MembershipCancel";
import { MembershipPendingRefresh } from "@/components/shop/MembershipPendingRefresh";

export const metadata = { title: "My Membership — GiftPing" };

export default async function MyMembershipPage() {
  const user = await requireRole("customer", "vendor", "admin");
  const [status, settings] = await Promise.all([getMembershipStatus(user.id), getMembershipSettings()]);
  const pending = status.kind === "inactive" && ["creating", "created", "authenticated", "pending", "halted"].includes(status.subscription.status);
  return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
    <Link href="/account" className="inline-flex items-center gap-2 text-sm text-brand-primary hover:underline"><ArrowLeft className="h-4 w-4" /> My account</Link>
    <section className="mt-5 overflow-hidden rounded-3xl border border-brand-secondary/20 bg-brand-surface shadow-card">
      <div className="bg-brand-primary p-7 text-brand-on-primary sm:p-9"><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-brand-secondary"><Sparkles className="h-4 w-4" /> GiftPing membership</p><h1 className="mt-3 font-heading text-4xl">Your membership</h1></div>
      <div className="p-7 sm:p-9">
        {status.kind === "unavailable" ? <p className="text-sm text-brand-muted">Membership details are temporarily unavailable. Please try again later.</p> : status.kind === "active" ? <div>
          <p className="text-sm font-semibold text-brand-primary">Active membership</p>
          {status.subscription.provider_mode === "test" && status.subscription.provider_plan_id.startsWith("demo_") && <p className="mt-2 text-sm text-brand-muted">This is a simulated test membership. No payment was taken and there is no Razorpay subscription.</p>}
          <p className="mt-2 text-sm text-brand-muted">Current access ends {new Date(status.subscription.current_period_end!).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}. {status.subscription.cancel_at_period_end ? "No further automatic renewal is scheduled." : ["pending", "halted"].includes(status.subscription.status) ? "There is a problem with your renewal payment. Contact GiftPing for help." : `Your subscription renews automatically at ${formatCurrency(status.subscription.price_paise / 100)} per year unless cancelled.`}</p>
          {!status.subscription.cancel_at_period_end && <MembershipCancel />}
        </div> : <div>
          <h2 className="font-heading text-2xl text-brand-dark">{pending ? "Membership payment pending" : "Not a member yet"}</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-muted">{pending ? "If you recently paid, confirmation can take a little time. Contact GiftPing if your membership does not appear." : `Explore the annual membership for ${formatCurrency(settings.annualPricePaise / 100)}. Includes your personal gifting diary; more benefits are being prepared.`}</p>
          {pending && <MembershipPendingRefresh />}
          <Link href="/membership" className="mt-5 inline-flex rounded-full bg-brand-primary px-5 py-3 text-sm font-semibold text-brand-on-primary">Explore membership</Link>
          {pending && status.kind === "inactive" && status.subscription.status !== "creating" && <MembershipCancel active={false} />}
        </div>}
      </div>
    </section>
  </div>;
}
