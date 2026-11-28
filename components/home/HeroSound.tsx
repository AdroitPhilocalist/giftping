"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { playDawnChorus, type DawnChorus } from "@/lib/audio/dawn-chorus";
import { cn } from "@/lib/utils/cn";

/**
 * The hero's small ambience control.
 *
 * The client wanted sound with the robin, but browsers block audio until a real click — so this is
 * an honest, opt-in control rather than an autoplay attempt. It sits quietly with the hero copy
 * (small gold capitals and a hairline underline) instead of floating as a pill over the photograph.
 *
 * One press plays the procedural dawn chorus (lib/audio/dawn-chorus.ts) for about 22 seconds, then it
 * fades out and the control resets. Pressing again stops it early. It stops on unmount, so navigating
 * away never leaves sound running.
 */

const AUTO_STOP_MS = 22_000;

export function HeroSound({ className }: { className?: string }) {
  const [on, setOn] = useState(false);
  const chorusRef = useRef<DawnChorus | null>(null);
  const timerRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    chorusRef.current?.stop();
    chorusRef.current = null;
    setOn(false);
  }, []);

  const toggle = useCallback(() => {
    if (chorusRef.current) {
      stop();
      return;
    }
    const chorus = playDawnChorus();
    if (!chorus) return;
    chorusRef.current = chorus;
    setOn(true);
    timerRef.current = window.setTimeout(stop, AUTO_STOP_MS);
  }, [stop]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      chorusRef.current?.stop();
    };
  }, []);

  return (
    <button
      type="button"
      className={cn("gp-hero-sound", className)}
      data-on={on ? "true" : "false"}
      aria-pressed={on}
      aria-label={on ? "Turn the dawn chorus off" : "Play the dawn chorus"}
      onClick={toggle}
    >
      {on ? (
        <span className="gp-hero-sound-bars" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      ) : (
        <Volume2 aria-hidden="true" className="h-3.5 w-3.5" />
      )}
      <span className="gp-hero-sound-label">{on ? "Sound on" : "Sound"}</span>
    </button>
  );
}
