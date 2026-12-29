import Link from "next/link";
import { BellRing, BookHeart, Heart, MapPin, PackageSearch, Sparkles, Star, User, type LucideIcon } from "lucide-react";
import { Robin } from "@/components/art/Robin";
import { DataExportSection } from "@/components/shop/DataExportSection";
import { DeleteAccountSection } from "@/components/shop/DeleteAccountSection";
import { Jaali } from "@/components/ornaments/Jaali";
import { requireRole } from "@/lib/auth/session";
import { getGiftPingScore } from "@/lib/gifting-score/service";

export const metadata = { title: "My Account — GiftPing" };

const TILES: { href: string; icon: LucideIcon; title: string; text: string }[] = [
  { href: "/account/profile", icon: User, title: "Profile", text: "Your name, contact number, and photo." },
  { href: "/account/membership", icon: Sparkles, title: "Membership", text: "Your membership and renewal details." },
  { href: "/account/giftping-score", icon: Sparkles, title: "How GiftPing Score works", text: "See exactly what contributes to your score and rewards." },
  { href: "/orders", icon: PackageSearch, title: "My orders", text: "Track parcels, ask for a return, see your history." },
  { href: "/diary", icon: BookHeart, title: "Gifting diary", text: "The people and dates you never want to miss." },
  { href: "/wishlist", icon: Heart, title: "Wishlist", text: "Things you've loved along the way." },
  { href: "/account/reviews", icon: Star, title: "My reviews", text: "See and edit what you've written." },
  { href: "/account/addresses", icon: MapPin, title: "Saved addresses", text: "Where your gifts should go." },
  { href: "/account/notifications", icon: BellRing, title: "Notifications", text: "Choose which emails and alerts you get." },
];

export default async function AccountPage() {
  const user = await requireRole("customer", "vendor", "admin");
  const score = await getGiftPingScore(user.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="account-cover relative overflow-hidden rounded-card border border-brand-secondary/20 bg-gradient-to-br from-brand-accent via-brand-surface to-brand-accent">
        <Jaali className="opacity-[0.07]" />
        <div className="relative flex items-center justify-between gap-6 px-6 py-8 sm:px-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-brand-secondary-dark">My account</p>
            <h1 className="mt-2 font-heading text-4xl text-brand-dark">Hello, <span className="accent-word">{user.fullName.split(" ")[0]}</span></h1>
            <p className="mt-2 text-sm text-brand-muted">{user.email}{user.role !== "customer" ? ` · ${user.role}` : ""}</p>
          </div>
          <Robin className="float-slow hidden w-24 sm:block" />
        </div>
      </section>

      <section className="account-score mt-6 overflow-hidden rounded-card border border-brand-secondary/20 bg-brand-dark p-6 text-brand-on-primary shadow-lift sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.22em] text-brand-secondary"><Sparkles className="h-4 w-4" /> GiftPing Score</p>
            <p className="mt-2 font-heading text-4xl"><span className="text-brand-secondary">{score.score}</span><span className="text-lg text-brand-on-primary/60"> / 100</span></p>
            <p className="mt-1 text-sm text-brand-on-primary/75">{score.label} · {score.nextBestAction}</p>
          </div>
          <div className="rounded-button border border-brand-on-primary/15 bg-brand-on-primary/10 px-4 py-3 text-sm">
            {score.tier ? <><p className="font-medium">{score.tier.discountPercent}% checkout reward</p><p className="mt-0.5 text-xs text-brand-on-primary/70">Automatically applied up to ₹{score.tier.maxDiscountAmount}</p></> : <><p className="font-medium">Your first reward is at 25</p><p className="mt-0.5 text-xs text-brand-on-primary/70">Build your score through real gifting and preparation.</p></>}
          </div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-5">
          {score.breakdown.map((item) => <div key={item.key} className="rounded-button bg-brand-on-primary/[0.07] px-3 py-2"><p className="text-lg font-semibold">{item.points}<span className="text-xs text-brand-on-primary/55">/{item.max}</span></p><p className="text-[11px] leading-tight text-brand-on-primary/70">{item.label}</p></div>)}
        </div>
      </section>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {TILES.map(({ href, icon: Icon, title, text }) => (
          <li key={href}>
            <Link href={href} className="account-entry group flex h-full items-start gap-4 rounded-card border border-brand-dark/[0.06] bg-brand-surface p-5 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-accent text-brand-secondary-dark"><Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" /></span>
              <span>
                <span className="block font-heading text-lg text-brand-dark">{title}</span>
                <span className="mt-0.5 block text-sm text-brand-muted">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <DataExportSection />
      {user.role === "admin" ? null : <DeleteAccountSection />}
    </div>
  );
}
