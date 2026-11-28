import Image from "next/image";
import Link from "next/link";
import { Bird } from "lucide-react";
import { siteImage } from "@/lib/content/imagery";
import { cn } from "@/lib/utils/cn";

/**
 * The GiftPing mark: the client's "Gp" monogram with the robin (logo-gp / logo-gp-light, from lib/content/imagery.ts) and the tracked wordmark.
 * Until that file exists the monogram is drawn in type. Nothing else in the app references the logo.
 *
 * `priority` defaults false and should only ever be passed by the ONE instance that's genuinely above the
 * fold on first paint (Navbar's header logo). The Footer and MobileMenu also render this component on
 * every page — marking every instance priority (as this once did) tells the browser to preload a
 * below-the-fold/hidden logo at high fetch priority on every single page load, competing with the page's
 * real LCP image (the hero) for the one priority preload slot that actually matters.
 */
export function Logo({ className, tone = "dark", priority = false, compact = false }: { className?: string; tone?: "dark" | "light"; priority?: boolean; compact?: boolean }) {
  const ink = tone === "light" ? "text-brand-on-primary" : "text-brand-dark";
  const mark = siteImage(tone === "light" ? "logo-gp-light" : "logo-gp");
  return (
    <Link href="/" aria-label="GiftPing — home" className={cn("group flex flex-col items-center gap-3 sm:flex-row sm:gap-3", compact && "gap-0", className)}>
      {mark ? (
        <Image src={mark.src} alt="" width={mark.width} height={mark.height} priority={priority} sizes={compact ? "24px" : "56px"} className={cn("gp-logo-mark shrink-0 object-contain transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-105", compact ? "h-6 w-6" : "h-14 w-14")} />
      ) : (
        <span className={cn("relative inline-flex items-center justify-center", compact ? "h-6 w-6" : "h-11 w-12")}>
          <Bird className={cn("absolute text-brand-secondary transition-transform duration-500 group-hover:-rotate-12", compact ? "-top-0.5 left-0.5 h-2 w-2" : "-top-0.5 left-1.5 h-3.5 w-3.5")} aria-hidden="true" />
          <span className={cn("font-heading italic leading-none", compact ? "text-base" : "text-[2.15rem]", tone === "light" ? "text-brand-on-primary" : "text-brand-primary")}>
            G<span className="-ml-1 text-brand-secondary">p</span>
          </span>
        </span>
      )}
      {/* The tagline (below) is the widest part of the lockup, so it only appears from 2xl — the header pill cannot spare it below that. The whole
          wordmark+tagline block is additionally dropped in the condensed header bar (`.gp-header[data-condensed] .gp-logo-text` in globals.css), so the
          nav and the Diary/basket buttons always stay inside the pill. This component is shared by the footer and mobile menu, where room is never tight.
          `compact` (the phone tab bar) drops it entirely: there the mark is a 24px chip and the wordmark used to spill out of it and overlap the tabs. */}
      {compact ? null : (
        <span className="gp-logo-text flex-col whitespace-nowrap leading-none sm:flex">
          <span className={cn("gp-logo-word font-heading text-[1rem] uppercase tracking-[0.4em]", ink)}>Giftping</span>
          <span className={cn("gp-logo-tagline mt-1.5 hidden text-[10px] 2xl:block font-medium uppercase tracking-[0.2em]", tone === "light" ? "text-brand-on-primary/80" : "text-brand-muted")}>Your companion for every occasion</span>
        </span>
      )}
    </Link>
  );
}
