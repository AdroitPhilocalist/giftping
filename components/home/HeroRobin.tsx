"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SiteImage } from "@/lib/content/imagery";

/**
 * The robin that lives IN the homepage hero — not a separate screen.
 *
 * On the first homepage visit of a browser session it enters from the left edge, glides the width of
 * the hero in a shallow arc, touches down on its flowering branch at the right edge, perches for a
 * beat, and then fades away completely. After that it is gone for the rest of the session: later
 * visits show an empty branch rather than a permanent mascot.
 *
 *   flying → perched → leaving → (unmounted)
 *
 * - hydration-safe: the server and first client render both show nothing; the layout effect starts
 *   the flight before paint, so there is no flash of a parked bird
 * - once per session: `gp:hero_robin:arrived`
 * - prefers-reduced-motion: it never appears at all (no motion, no transient object)
 * - decorative: alt="" and aria-hidden, so it never adds noise to the page for a screen reader
 * - one mount point in components/home/HomeHero.tsx
 */

const ARRIVED_KEY = "gp:hero_robin:arrived";
/** All three must match the timings in app/robin-welcome.css. */
const FLIGHT_MS = 2600; // the crossing
const PERCH_MS = 1500; // how long it rests on the branch
const OUT_MS = 650; // the final fade

type Phase = "flying" | "perched" | "leaving";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface HeroRobinProps {
  perched: SiteImage | null;
  flying: SiteImage | null;
}

export function HeroRobin({ perched, flying }: HeroRobinProps) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const timersRef = useRef<number[]>([]);

  useIsoLayoutEffect(() => {
    if (!perched || !flying) return;

    let arrived = false;
    try {
      arrived = window.sessionStorage.getItem(ARRIVED_KEY) === "1";
    } catch {
      /* private mode — let it fly */
    }

    const reduced =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // It has already made its journey this session, or motion is unwelcome: show nothing at all.
    if (arrived || reduced) return;

    // Start off-frame, before the browser paints.
    setPhase("flying");

    timersRef.current = [
      window.setTimeout(() => setPhase("perched"), FLIGHT_MS),
      window.setTimeout(() => setPhase("leaving"), FLIGHT_MS + PERCH_MS),
      window.setTimeout(() => {
        setPhase(null);
        try {
          window.sessionStorage.setItem(ARRIVED_KEY, "1");
        } catch {
          /* ignore */
        }
      }, FLIGHT_MS + PERCH_MS + OUT_MS),
    ];

    return () => {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
  }, [perched, flying]);

  if (!perched || !flying || phase === null) return null;

  return (
    <div className="gp-hero-robin" data-phase={phase} aria-hidden="true">
      <div className="gp-hero-robin-perched">
        <Image
          src={perched.src}
          alt=""
          width={perched.width}
          height={perched.height}
          sizes="(max-width: 640px) 30vw, 230px"
          priority
        />
      </div>

      <div className="gp-hero-robin-flying">
        <div className="gp-hero-robin-flypath">
          <Image
            src={flying.src}
            alt=""
            width={flying.width}
            height={flying.height}
            sizes="(max-width: 640px) 30vw, 230px"
            priority
          />
        </div>
      </div>
    </div>
  );
}
