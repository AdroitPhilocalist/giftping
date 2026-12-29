import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DiaryBand } from "@/components/home/DiaryBand";
import { GiftFinderBand } from "@/components/home/GiftFinderBand";
import { DiscoverCards } from "@/components/home/DiscoverCards";
import { HomeHero } from "@/components/home/HomeHero";
import { RelationshipCards } from "@/components/home/RelationshipCards";
import { SectionHeading } from "@/components/home/SectionHeading";
import { Reveal } from "@/components/motion/Reveal";
import { RobinWelcome } from "@/components/motion/RobinWelcome";
import { SpotlightSection } from "@/components/motion/SpotlightSection";
import { Button } from "@/components/ui/Button";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { VendorCard } from "@/components/shop/VendorCard";
import { FestivalCountdown } from "@/components/festival/FestivalCountdown";
import { getActiveTheme } from "@/lib/theme/active";
import { HeroBanners } from "@/components/shop/HeroBanners";
import { getFeaturedVendors } from "@/lib/db/vendors";
import { getTrendingProducts } from "@/lib/db/products";
import { getServerUser } from "@/lib/auth/session";
import { getWishlistProductIds } from "@/lib/db/wishlists";
import { getHomeBanners } from "@/lib/db/banners";
import { siteImage } from "@/lib/content/imagery";
import { pageMetadata } from "@/lib/seo/site-seo";
import { jsonLdScript, organizationJsonLd, websiteJsonLd } from "@/lib/seo/structured-data";
import { getHomeAnimations } from "@/lib/home/animation-settings";
import { getMembershipSettings, getMembershipStatus } from "@/lib/membership/server";
import { MembershipInvitation } from "@/components/shop/MembershipInvitation";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("home");

export default async function Home({ searchParams }: { searchParams: Promise<{ account?: string; welcome?: string; brand?: string }> }) {
  const user = await getServerUser();
  const params = await searchParams;
  const accountDeleted = params.account === "deleted";
  // The cinematic full-screen intro is no longer the default homepage. It remains available as an
  // explicit campaign/demo mode at /?welcome=1; the everyday welcome is the robin inside the hero.
  const welcomeOverlay = params.welcome === "1";
  const [vendors, trending, wishlistIds, banners, theme, homeAnimationSettings, membershipSettings, membershipStatus] = await Promise.all([
    getFeaturedVendors(),
    getTrendingProducts(),
    user ? getWishlistProductIds(user.id) : Promise.resolve(new Set<string>()),
    getHomeBanners(user ? (user.role === "vendor" || user.role === "admin" ? user.role : "customer") : "guest"),
    getActiveTheme(),
    getHomeAnimations(),
    getMembershipSettings(),
    user ? getMembershipStatus(user.id) : null,
  ]);
  // The welcome's robin follows the active theme when that theme has its own art.
  const welcomeRobin = siteImage("robin-waving", theme.id);

  return (
    <>
      {/* Who GiftPing IS (said once, homepage only) — the standard lever for Google to show the real logo/name for this domain, not a guess. */}
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: jsonLdScript(organizationJsonLd()) }} />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: jsonLdScript(websiteJsonLd()) }} />

      {welcomeOverlay ? (
        <RobinWelcome
          robinSrc={welcomeRobin?.src ?? null}
          robinWidth={welcomeRobin?.width}
          robinHeight={welcomeRobin?.height}
        />
      ) : null}

      {accountDeleted ? (
        <p role="status" className="bg-brand-accent px-4 py-3 text-center text-sm text-brand-dark">
          Your account has been deleted and your personal data erased. We&apos;re sorry to see you go — you&apos;re always welcome back.
        </p>
      ) : null}

      <HomeHero animations={process.env.NODE_ENV === "development" && params.brand === "center" ? { ...homeAnimationSettings.animations, fairyLights: false, ribbon: false, centerPop: true, giftUnfold: false } : process.env.NODE_ENV === "development" && params.brand === "gift" ? { ...homeAnimationSettings.animations, fairyLights: false, ribbon: false, centerPop: false, giftUnfold: true } : homeAnimationSettings.animations} />
      <FestivalCountdown themeId={theme.id} />
      <HeroBanners banners={banners} />
      <GiftFinderBand />
      <DiscoverCards />
      <RelationshipCards />
      {membershipSettings.visible && (!user || membershipStatus?.kind === "none" || (membershipStatus?.kind === "inactive" && ["cancelled", "completed", "expired", "failed"].includes(membershipStatus.subscription.status))) && <MembershipInvitation pricePaise={membershipSettings.annualPricePaise} />}

      {trending.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Reveal className="flex items-end justify-between gap-4">
            <SectionHeading align="left" eyebrow="Curated for you" title="Trending in the Mall" subtitle="What people are gifting right now." />
            <Link href="/categories" className="hidden shrink-0 text-sm font-medium text-brand-secondary-dark hover:underline sm:block">View all →</Link>
          </Reveal>
          <SpotlightSection>
            <ProductGrid className="mt-6 lg:grid-cols-4">
              {trending.map((product, i) => (
                <Reveal key={product.id} delay={i * 70}>
                  <ProductCard product={product} isWishlisted={wishlistIds.has(product.id)} />
                </Reveal>
              ))}
            </ProductGrid>
          </SpotlightSection>
        </section>
      ) : null}

      {vendors.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeading eyebrow="Boutique Avenue" title="Step into a boutique" subtitle="Every boutique is a shop of its own — its own story, its own shelves." />
          </Reveal>
          {/* Phones: one swipeable row (the next boutique peeks in at the edge to say "more this way") instead of a tall stack; from `sm` up it is the normal grid. */}
          <div
            role="region"
            aria-label="Featured boutiques"
            tabIndex={0}
            className={`-mx-4 mt-10 flex scroll-px-4 snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-6 pt-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-0 sm:grid-cols-2 [&::-webkit-scrollbar]:hidden ${
              vendors.length === 1 ? "sm:mx-auto sm:max-w-sm sm:grid-cols-1" : vendors.length === 2 ? "sm:mx-auto sm:max-w-3xl" : vendors.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
            }`}
          >
            {vendors.map((vendor, i) => (
              <div key={vendor.id} className={`shrink-0 snap-start sm:w-auto ${vendors.length === 1 ? "w-full" : "w-[78%]"}`}>
                <Reveal delay={i * 90} className="h-full">
                  <VendorCard vendor={vendor} />
                </Reveal>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center">
            <Button variant="outline" asChild><Link href="/vendors">View all boutiques <ArrowRight className="h-4 w-4" /></Link></Button>
          </p>
        </section>
      ) : null}

      <DiaryBand />
    </>
  );
}
