import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Briefcase, Cake, Gem, Heart, LayoutGrid, Play } from "lucide-react";
import { AtriumScene } from "@/components/art/AtriumScene";
import { HeroHeaderFlag } from "@/components/layout/HeroHeaderFlag";
import { HeroRobin } from "@/components/home/HeroRobin";
import { HeroBrand, HeroCenterEntrance } from "@/components/home/HeroBrand";
import { GiftUnfoldEntrance } from "@/components/home/GiftUnfoldEntrance";
import type { HomeAnimations } from "@/lib/home/animations";
import { ValentineHero } from "@/components/home/ValentineHero";
import { HeroSound } from "@/components/home/HeroSound";
import { Ambience } from "@/components/shop/Ambience";
import { OrnamentDivider } from "@/components/ornaments/Divider";
import { SearchBar } from "@/components/shop/SearchBar";
import { Button } from "@/components/ui/Button";
import { siteImage } from "@/lib/content/imagery";
import { getActiveTheme } from "@/lib/theme/active";

const OCCASIONS = [
  { label: "Birthday", href: "/categories/birthday", icon: Cake },
  { label: "Anniversary", href: "/categories/anniversary", icon: Heart },
  { label: "Wedding", href: "/categories/wedding", icon: Gem },
  { label: "Corporate", href: "/corporate-gifting", icon: Briefcase },
  { label: "More", href: "/categories", icon: LayoutGrid },
] as const;

/** The mall's front door: the atrium photo runs the full width of the page (the client's own approved mockup), the headline sitting directly on it behind a
 * scrim, and a search card floating over the seam where the photo ends. */
export async function HomeHero({ animations }: { animations: HomeAnimations }) {
  const theme = await getActiveTheme();
  return (
    <>
      <HeroHeaderFlag />
      {theme.id === "valentines" ? <ValentineHero /> : <AtriumHero animations={animations} themeId={theme.id} />}
      <HomeSearch />
    </>
  );
}

function AtriumHero({ animations, themeId }: { animations: HomeAnimations; themeId: string }) {
  const hero = siteImage("hero-atrium", themeId);
  const heroMobile = siteImage("hero-atrium-mobile", themeId);
  // The robin lives in the scene: once a session it crosses the hero, lands on its branch, then leaves.
  const perchedRobin = siteImage("robin-perched", themeId);
  const flyingRobin = siteImage("robin-flying-gift", themeId);

  return (
    /* Cancels app/layout.tsx's <main> padding-top (added for the fixed header) and puts it straight back as the section's own padding — the photo,
          being absolute inset-0, fills the section including that padding and so bleeds all the way up behind the header; the actual headline content
          below is a normal in-flow child, so the section's padding still pushes it down to exactly the same visual position as before. */
      <section className="relative isolate -mt-[5.5rem] overflow-hidden pt-[5.5rem] lg:-mt-[6.5rem] lg:pt-[6.5rem]">
        {animations.giftUnfold ? <GiftUnfoldEntrance /> : animations.centerPop ? <HeroCenterEntrance /> : null}
        <div className="absolute inset-0" aria-hidden={hero ? undefined : true}>
          {hero ? (
            <picture className="absolute inset-0 block">
              {heroMobile ? <source media="(max-width: 1023px)" srcSet={heroMobile.src} /> : null}
              <Image src={hero.src} alt="A warmly lit gifting mall atrium with hanging gift boxes" fill priority sizes="100vw" className="object-cover object-center" />
            </picture>
          ) : (
            <>
              {/* only the phone picture exists so far: show it on phones, and the drawn atrium on wide screens */}
              {heroMobile ? (
                <Image src={heroMobile.src} alt="A warmly lit gifting mall atrium with hanging gift boxes" fill priority sizes="100vw" className="object-cover object-center lg:hidden" />
              ) : null}
              <AtriumScene className={`absolute inset-0 h-full w-full ${heroMobile ? "hidden lg:block" : ""}`} />
            </>
          )}
          <div className="gp-hero-scrim absolute inset-0" aria-hidden="true" />
          {/* The robin is part of the scene, not a layer over it: it sits above the scrim but behind the
              drifting motes, so the air still passes in front of it. */}
          {animations.robin ? <HeroRobin perched={perchedRobin} flying={flyingRobin} /> : null}
          {/* sunlight through the atrium's skylight, catching the dust — the same drifting mechanism occasion pages already use for petals/confetti/
              sparks, just a new, calmer "kind" for the one place in the app that's meant to feel like real, lit, indoor air rather than a themed moment. */}
          <Ambience kind="motes" count={14} />
        </div>

        <div className={`relative flex min-h-[30rem] flex-col justify-end px-4 pb-24 pt-28 sm:min-h-[34rem] sm:px-6 sm:pb-28 lg:min-h-[640px] lg:justify-center lg:pb-32 lg:pt-24 ${animations.centerPop && !animations.giftUnfold ? "gp-hero-center-content" : ""}`}>
          <div className="w-full max-w-7xl lg:px-2">
            <div className="max-w-2xl text-left">
              <div className="rise">
                <p className="gp-hero-eyebrow">{animations.fairyLights || animations.ribbon || animations.centerPop ? "Welcome to" : "Welcome to GiftPing Mall"}</p>
                {animations.fairyLights ? <HeroBrand variant="lights" /> : null}
                {animations.ribbon ? <HeroBrand variant="ribbon" /> : null}
                {animations.centerPop ? <HeroBrand variant="center" /> : null}
                <h1 className="gp-hero-title mt-5 font-heading text-[2.4rem] leading-[1.04] sm:text-5xl lg:text-[3.75rem]">
                  A World of Gifts.
                  <br />A World of <span className="gp-hero-gold">Emotions.</span>
                </h1>
                <span className="gp-hero-rule" aria-hidden="true" />
                <p className="gp-hero-lede mt-6 max-w-md text-base leading-relaxed sm:text-lg">
                  Step into a premium gifting destination where every gift tells a story.
                </p>
              </div>
              <div className="rise mt-8 flex flex-wrap gap-3" style={{ "--rise-delay": "140ms" } as React.CSSProperties}>
                <Button size="lg" asChild>
                  <Link href="/mall">Explore the Mall <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button size="lg" variant="outline" className="border-transparent bg-brand-surface text-brand-dark hover:bg-brand-accent" asChild>
                  <Link href="/about">Watch Our Story <Play className="h-4 w-4" /></Link>
                </Button>
              </div>
              {/* A quiet, opt-in ambience control that belongs to the copy — not a chip floating
                  over the photograph. Browsers require a real click before audio can start. */}
              <div className="rise mt-5" style={{ "--rise-delay": "200ms" } as React.CSSProperties}>
                <HeroSound />
              </div>
            </div>
          </div>
        </div>
      </section>
  );
}

function HomeSearch() {
  return (
      <div className="relative z-10 mx-auto -mt-16 max-w-5xl px-4 sm:px-6 lg:-mt-20">
        <div className="rise" style={{ "--rise-delay": "260ms" } as React.CSSProperties}>
          <div className="grid items-center gap-4 rounded-card border border-brand-dark/[0.06] bg-brand-surface p-3 shadow-lift lg:grid-cols-[minmax(0,1fr)_auto] lg:p-4">
            <SearchBar className="w-full" />
            <ul className="grid grid-cols-5 gap-1 lg:divide-x lg:divide-brand-dark/[0.07]">
              {OCCASIONS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <Link href={href} className="group flex flex-col items-center gap-1.5 rounded-button px-2 py-2 text-center text-xs text-brand-dark/80 transition-colors duration-300 hover:bg-brand-accent sm:px-4 sm:text-xs">
                    <Icon className="h-5 w-5 text-brand-secondary transition-transform duration-300 group-hover:-translate-y-0.5" strokeWidth={1.5} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <OrnamentDivider className="mt-10 hidden sm:flex" />
      </div>
  );
}
