import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** All the stationery is decorative. The heading and shopping links remain ordinary HTML. */
function SealedLetter() {
  return (
    <svg className="valentine-letter" viewBox="0 0 480 360" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="letter-stock" x2="0.7" y2="1">
          <stop stopColor="var(--gp-surface)" />
          <stop offset="1" stopColor="var(--gp-hero-gold)" />
        </linearGradient>
        <linearGradient id="letter-flap" x2=".3" y2="1">
          <stop stopColor="var(--gp-surface)" />
          <stop offset="1" stopColor="var(--gp-peach)" />
        </linearGradient>
        <radialGradient id="letter-wax" cx=".32" cy=".25" r=".85">
          <stop stopColor="var(--gp-copper)" /><stop offset=".7" stopColor="var(--gp-primary)" />
          <stop offset="1" stopColor="var(--gp-primary-dark)" />
        </radialGradient>
      </defs>
      <g transform="rotate(9 253 181)">
        <rect x="84" y="48" width="330" height="218" rx="3" fill="var(--gp-peach)" />
        <rect x="92" y="56" width="314" height="202" rx="2" fill="none" stroke="var(--gp-copper)" opacity=".38" />
        <g transform="rotate(5 357 83)" stroke="var(--gp-copper-dark)" fill="none">
          <circle cx="357" cy="86" r="23" /><circle cx="357" cy="86" r="19" strokeDasharray="2 2" />
          <path d="M284 76q14 -6 24 0t24 0m-48 7q14 -6 24 0t24 0m-48 7q14 -6 24 0t24 0" />
          <text x="357" y="84" textAnchor="middle" fill="currentColor" stroke="none" className="valentine-postmark">14</text>
          <text x="357" y="95" textAnchor="middle" fill="currentColor" stroke="none" className="valentine-postmark-month">FEB</text>
        </g>
      </g>
      <g transform="rotate(-9 230 205)">
        <rect x="39" y="110" width="352" height="208" rx="5" fill="url(#letter-stock)" />
        <path d="m40 314 136-109q36-30 55-7l158 116" fill="url(#letter-flap)" stroke="var(--gp-hero-gold-deep)" />
        <path d="m40 113 158 116q16 11 30 0l162-116" fill="url(#letter-flap)" stroke="var(--gp-hero-gold-deep)" strokeWidth="2" />
        <path d="m50 113 150 109q14 10 26 0l152-109" fill="none" stroke="var(--gp-hero-gold-deep)" strokeDasharray="3 4" />
        <g transform="translate(215 224)">
          <path d="M-3-29q10-3 17 3 13 1 16 14 6 8 1 18 0 12-13 17-8 9-21 5-12 3-18-8-13-5-11-18-4-11 5-18 7-12 24-13z" fill="url(#letter-wax)" />
          <circle r="22" fill="none" stroke="var(--gp-hero-gold-deep)" opacity=".55" />
          <path d="M0 12C-25-3-10-17 0-6c11-11 25 3 0 18Z" fill="none" stroke="var(--gp-hero-gold)" strokeWidth="1.8" />
        </g>
      </g>
    </svg>
  );
}

export function ValentineHero() {
  return (
    <section className="valentine-hero" aria-labelledby="valentine-headline">
      <div className="valentine-letterpress">
        <div className="valentine-message">
          <p className="mb-4 text-xs font-medium uppercase tracking-[.24em] text-brand-gold">Valentine’s Day at GiftPing</p>
          <h1 id="valentine-headline" className="font-heading">For the one<br /><em>you love.</em></h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed">Find a gift that says what you’d write in a love letter.</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button asChild size="lg" className="bg-brand-on-primary text-brand-primary-dark hover:bg-brand-accent">
              <Link href="/gifts-for/partner">Gifts for your partner <ArrowRight aria-hidden="true" /></Link>
            </Button>
            <Link href="/mall" className="text-sm font-medium underline decoration-brand-gold/60 underline-offset-4">Explore the mall</Link>
          </div>
        </div>
        <SealedLetter />
      </div>
    </section>
  );
}
