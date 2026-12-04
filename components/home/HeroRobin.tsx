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
 *   loading → flying → perched → leaving → (unmounted)
 *
 * - hydration-safe: the server and first client render both show nothing; the artwork loads invisibly
 *   before the flight starts, so an image decode cannot interrupt the crossing or landing
 * - once per session: `gp:hero_robin:arrived`
 * - prefers-reduced-motion: it never appears at all (no motion, no transient object)
 * - decorative: alt="" and aria-hidden, so it never adds noise to the page for a screen reader
 * - one mount point in components/home/HomeHero.tsx
 */

const ARRIVED_KEY = "gp:hero_robin:arrived";
const PERCH_MS = 1500; // how long it rests on the branch
const OUT_MS = 650; // the final fade

type Phase = "loading" | "flying" | "perched" | "leaving";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface HeroRobinProps {
  perched: SiteImage | null;
  flying: SiteImage | null;
}

export function HeroRobin({ perched, flying }: HeroRobinProps) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const readyRef = useRef({ flying: false, perched: false });
  const perchedSrc = perched?.src;
  const flyingSrc = flying?.src;

  useIsoLayoutEffect(() => {
    if (!perchedSrc || !flyingSrc) return;

    let arrived = false;
    try {
      arrived = window.sessionStorage.getItem(ARRIVED_KEY) === "1";
    } catch {
      /* private mode — let it fly */
    }

    const motion = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    // It has already made its journey this session, or motion is unwelcome: show nothing at all.
    if (arrived || motion?.matches) return;

    readyRef.current = { flying: false, perched: false };
    setPhase("loading");
    const stopForReducedMotion = (event: MediaQueryListEvent) => {
      if (event.matches) setPhase(null);
    };
    motion?.addEventListener?.("change", stopForReducedMotion);
    return () => motion?.removeEventListener?.("change", stopForReducedMotion);
  }, [perchedSrc, flyingSrc]);

  useEffect(() => {
    if (phase !== "perched" && phase !== "leaving") return;
    const timer = window.setTimeout(() => {
      if (phase === "perched") {
        setPhase("leaving");
      } else {
        setPhase(null);
        try {
          window.sessionStorage.setItem(ARRIVED_KEY, "1");
        } catch {
          /* ignore */
        }
      }
    }, phase === "perched" ? PERCH_MS : OUT_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  function imageReady(pose: "flying" | "perched") {
    readyRef.current[pose] = true;
    if (readyRef.current.flying && readyRef.current.perched) {
      setPhase((current) => (current === "loading" ? "flying" : current));
    }
  }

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
          loading="eager"
          onLoad={() => imageReady("perched")}
          onError={() => setPhase(null)}
        />
      </div>

      <div className="gp-hero-robin-flying">
        <div className="gp-hero-robin-flypath" onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === "gp-hero-robin-fly") {
            setPhase((current) => (current === "flying" ? "perched" : current));
          }
        }}>
          <div className="gp-hero-robin-glide">
            <div className="gp-hero-robin-flutter">
              <Image
                src={flying.src}
                alt=""
                width={flying.width}
                height={flying.height}
                sizes="(max-width: 640px) 30vw, 230px"
                loading="eager"
                onLoad={() => imageReady("flying")}
                onError={() => setPhase(null)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
