"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { SkipForward, Volume2 } from "lucide-react";
import { playDawnChorus, type DawnChorus } from "@/lib/audio/dawn-chorus";

/**
 * "A robin at first light" — the homepage's short cinematic welcome.
 *
 * The first warm light of morning rises behind the robin, it glides in and settles beside a two-line
 * hello, then the whole scene dissolves into the page. Total ≈ 2.4s, under the three-second ceiling.
 *
 *   - once per browser session (sessionStorage), so a refresh does not replay it
 *   - `?welcome=1` forces it for a demo or a design check
 *   - click anywhere, press Escape, or use Skip to go straight in
 *   - prefers-reduced-motion: it never mounts at all
 *   - the "Play sound" pill starts a procedural dawn chorus (lib/audio/dawn-chorus.ts) on a real
 *     click, because browsers block autoplay; it fades out with the scene
 *   - hydration-safe: server and first client render both return null, the effect then mounts it
 *
 * One mount point (app/(shop)/page.tsx). Removing that line removes the whole thing.
 */

const SEEN_KEY = "gp:robin_welcome:seen";
const HOLD_MS = 1750; // how long the scene stays before it starts to dissolve
const OUT_MS = 640; // must match gp-welcome-out in app/robin-welcome.css

/** Deterministic motes, so the scene is identical on every visit. */
const MOTES = Array.from({ length: 14 }, (_, i) => ({
  x: 6 + ((i * 37) % 88),
  s: 2 + (i % 3),
  d: 4.2 + (i % 5) * 0.7,
  delay: (i % 7) * 0.22,
  sway: ((i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 7)),
}));

interface RobinWelcomeProps {
  /** The robin artwork resolved on the server (siteImage), so the client bundle stays free of the manifest. */
  robinSrc?: string | null;
  robinWidth?: number;
  robinHeight?: number;
}

export function RobinWelcome({ robinSrc, robinWidth = 1024, robinHeight = 1024 }: RobinWelcomeProps) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const audioRef = useRef<DawnChorus | null>(null);
  const timersRef = useRef<number[]>([]);
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      /* private mode — just play it */
    }

    let force = false;
    try {
      force = new URLSearchParams(window.location.search).get("welcome") === "1";
    } catch {
      /* ignore */
    }

    const reduced =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((seen && !force) || reduced) return;

    // Deliberately client-only: the server cannot know sessionStorage or the motion preference, so the
    // overlay must mount after hydration. Same pattern as ShopEntrance.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(true);

    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = "hidden";

    const finish = () => {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
      try {
        window.sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* ignore */
      }
      audioRef.current?.stop();
      audioRef.current = null;
      setAudioOn(false);
      setOpen(false);
      setLeaving(false);
      html.style.overflow = previousOverflow;
    };

    // Skip, Escape and a click all dissolve the scene rather than cutting it off.
    let leavingNow = false;
    const leave = () => {
      if (leavingNow) return;
      leavingNow = true;
      setLeaving(true);
      timersRef.current.push(window.setTimeout(finish, OUT_MS));
    };
    finishRef.current = leave;

    timersRef.current = [window.setTimeout(leave, HOLD_MS)];

    return () => {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
      html.style.overflow = previousOverflow;
      audioRef.current?.stop();
      audioRef.current = null;
    };
  }, []);

  const dismiss = useCallback(() => finishRef.current(), []);

  // Escape leaves immediately, like Skip.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  const toggleSound = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
      setAudioOn(false);
      return;
    }
    const chorus = playDawnChorus();
    if (!chorus) return;
    audioRef.current = chorus;
    setAudioOn(true);
  }, []);

  if (!open) return null;

  return (
    <div
      className="gp-welcome"
      data-leaving={leaving ? "true" : "false"}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to GiftPing"
      onClick={dismiss}
    >
      <div className="gp-welcome-sky" aria-hidden="true">
        <div className="gp-welcome-sun" />
        <div className="gp-welcome-haze" />
      </div>

      <div className="gp-welcome-motes" aria-hidden="true">
        {MOTES.map((mote, index) => (
          <i
            key={index}
            className="gp-welcome-mote"
            style={
              {
                "--x": `${mote.x}%`,
                "--s": `${mote.s}px`,
                "--d": `${mote.d}s`,
                "--delay": `${mote.delay}s`,
                "--sway": `${mote.sway}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="gp-welcome-scene">
        <div className="gp-welcome-copy">
          <p className="gp-welcome-eyebrow">GiftPing</p>
          <h2 className="gp-welcome-title">Welcome to the gift mall</h2>
          <span className="gp-welcome-rule" aria-hidden="true" />
          <p className="gp-welcome-sub">Thoughtful gifts, beautifully delivered.</p>
        </div>

        {robinSrc ? (
          <div className="gp-welcome-robin">
            <span className="gp-welcome-halo" aria-hidden="true" />
            <Image
              src={robinSrc}
              alt="The GiftPing robin, greeting you at first light"
              width={robinWidth}
              height={robinHeight}
              sizes="(max-width: 640px) 42vw, 248px"
              priority
            />
          </div>
        ) : null}
      </div>

      <button
        type="button"
        className="gp-welcome-skip"
        onClick={(event) => {
          event.stopPropagation();
          dismiss();
        }}
      >
        Skip <SkipForward aria-hidden="true" className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        className="gp-welcome-sound"
        data-on={audioOn ? "true" : "false"}
        aria-pressed={audioOn}
        aria-label={audioOn ? "Turn the dawn chorus off" : "Play the dawn chorus"}
        disabled={leaving}
        onClick={(event) => {
          event.stopPropagation();
          toggleSound();
        }}
      >
        {audioOn ? (
          <>
            <span className="gp-welcome-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Sound on
          </>
        ) : (
          <>
            <Volume2 aria-hidden="true" className="h-4 w-4" />
            Play sound
          </>
        )}
      </button>

      <div className="gp-welcome-progress" aria-hidden="true" />
    </div>
  );
}
