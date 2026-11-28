"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The shop frame around every page: header, main and footer.
 *
 * This has to be a client component because the App Router caches the root layout
 * across client-side navigations: a layout that read a per-request header to decide
 * whether to show the header/footer would keep the first page's answer, so a
 * <Link> from the shop to /diary kept the navbar (and a <Link> back from a diary
 * loaded directly left the shop without one). Deciding from the pathname keeps the
 * frame correct in both directions.
 *
 * The server still renders the header and footer on a direct diary load, but they
 * are not mounted here, so the diary's HTML contains no shop chrome and there is no
 * flash before hydration.
 */
export function SiteChrome({ navbar, footer, children }: { navbar: ReactNode; footer: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const diary = pathname === "/diary" || pathname.startsWith("/diary/");

  return (
    <>
      {diary ? null : navbar}
      {/* Matches .gp-header's own height exactly (globals.css) — the header is `fixed`, so it no longer reserves this space itself; every
          page needs it back as padding, except the homepage hero, which cancels it again with a negative margin to bleed under the header.
          The diary has no header at all, so it starts at the very top of the viewport. */}
      <main className={diary ? "flex-1" : "flex-1 pt-[5.5rem] lg:pt-[6.5rem]"}>{children}</main>
      {diary ? null : footer}
    </>
  );
}
