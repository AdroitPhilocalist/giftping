"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { SkipForward, Store } from "lucide-react";

/**
 * "Shop entrance" — the private entrance of a grand boutique.
 *
 * The product page is the shop's interior. Before it appears the visitor arrives at the house at blue
 * hour: the picture-lights over the gold-leaf sign warm up, the window displays are spotlit, a garnet
 * runner leads up the marble steps, and a personal greeting appears. The doors then part slowly onto a
 * candlelit marble hall, the camera glides in along the carpet and the page appears out of the light.
 *
 * All of the acting is CSS (shop-entrance.css, driven by one `data-stage` attribute). This file decides
 * WHEN to move between stages, so skipping, click-through and reduced motion are all just
 * "jump to a later stage".
 *
 *   idle → approach → open → enter → reveal → done
 *
 * - Plays once per boutique per browser session (a different boutique plays again).
 * - Click / Enter / Space advances one beat. Escape or "Skip" goes straight in.
 * - prefers-reduced-motion: nothing plays, the page simply shows.
 * - Hydration-safe: server and first client render are both "idle" (a dark, empty overlay).
 * - No raw colours here; every colour is a `--gp-store-*` token in shop-entrance.css.
 *
 * Make the visitor feel known: pass `customerName` for "Good evening, Priya". Returning visitors (per
 * boutique, remembered in localStorage) are greeted with "Welcome back". Pass `interiorImage` (e.g. the
 * vendor's own boutique photo) to show a real photograph through the open doors instead of the drawn hall.
 */

const SESSION_PREFIX = "gp:shop_entrance:seen:";
const VISITED_PREFIX = "gp:shop_entrance:visited:";

type Stage = "idle" | "approach" | "open" | "enter" | "reveal" | "done";
const ORDER: Stage[] = ["idle", "approach", "open", "enter", "reveal", "done"];

/** How long each beat lasts before the next begins (ms). Total ≈ 4.9s; unhurried is the point. */
const HOLD_MS: Partial<Record<Stage, number>> = { approach: 1500, open: 1800, enter: 950, reveal: 700 };

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const css = (v: Record<string, string | number>) => v as CSSProperties;
const r2 = (n: number) => Math.round(n * 100) / 100;

interface ShopEntranceProps {
  /** Name painted on the sign in gold leaf. */
  shopName?: string;
  /** Optional vendor logo for the crest above the door. */
  shopLogo?: string | null;
  /** Optional photo of the boutique's interior, shown through the open doors. */
  interiorImage?: string | null;
  /** The visitor's first name, for a personal greeting. */
  customerName?: string | null;
  /** Identifies the boutique for the once-per-session rule. Defaults to `shopName`. */
  shopKey?: string;
  /** The page hidden behind the entrance, revealed when the visitor walks in. */
  children: ReactNode;
  /** Play even if this boutique was already entered this session (testing). */
  force?: boolean;
  /** A soft shop-bell chime as the doors open. Off by default; browsers may block it anyway. */
  sound?: boolean;
}

/* ----------------------------------------------------------------------------------------------
   Static scene data (deterministic, so server and client always agree)
   ---------------------------------------------------------------------------------------------- */

const MOTES = Array.from({ length: 14 }, (_, i) => ({
  x: r2(((i * 37) % 31) - 15), y: r2(((i * 53) % 36) - 10), s: r2(0.3 + (i % 4) * 0.2), d: r2(6 + (i % 5) * 1.4), w: r2((i * 0.5) % 6),
}));

/** Brass stanchions with velvet rope along the runner. `y` is depth down the street; nearer posts are bigger. */
const POSTS = [
  { side: -1, px: -15, py: 5, ps: 0.9 }, { side: -1, px: -20, py: 26, ps: 1.3 },
  { side: 1, px: 15, py: 5, ps: 0.9 }, { side: 1, px: 20, py: 26, ps: 1.3 },
];

/* ---- the hall, in true one-point perspective. The opening is 27 × 61.5; the vanishing point sits at
        (13.5, 28.3); the back wall is the opening scaled to 1/ZB. A point (X, Y) at depth z (1 = doorway,
        ZB = back wall) projects to VX + (X-VX)/z, VY + (Y-VY)/z. ---- */
const IW = 27, IH = 61.5, VX = 13.5, VY = 28.3, ZB = 2;
const sx = (X: number, z: number) => r2(VX + (X - VX) / z);
const sy = (Y: number, z: number) => r2(VY + (Y - VY) / z);
type V3 = [number, number, number];
const Q = (...pts: V3[]) => pts.map(([X, Y, z]) => `${sx(X, z)},${sy(Y, z)}`).join(" ");
const wallX = (side: -1 | 1) => (side < 0 ? 0 : IW);
const wallQ = (side: -1 | 1, za: number, zb: number, Ya: number, Yb: number) => {
  const X = wallX(side);
  return Q([X, Ya, za], [X, Ya, zb], [X, Yb, zb], [X, Yb, za]);
};
const TILE = 4.5;
const zRow = (k: number) => 1 + (k * TILE) / 27;
const TILES = Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => ({
  key: `${r}-${c}`, dark: (r + c) % 2 === 1,
  pts: Q([c * TILE, IH, zRow(r)], [(c + 1) * TILE, IH, zRow(r)], [(c + 1) * TILE, IH, zRow(r + 1)], [c * TILE, IH, zRow(r + 1)]),
})));
const CHAND = [{ r: 2.6, y: 9.6, n: 6 }, { r: 4.3, y: 12, n: 9 }, { r: 5.8, y: 14.6, n: 12 }].flatMap((t, k) =>
  Array.from({ length: t.n }, (_, i) => {
    const a = (i / t.n) * Math.PI * 2 + k * 0.4;
    return { key: `${k}-${i}`, x: r2(VX + t.r * Math.cos(a)), y: r2(t.y + t.r * 0.3 * Math.sin(a)) };
  }),
);
const PILASTERS: [number, number][] = [[1.18, 1.27], [1.5, 1.59], [1.82, 1.91]];
const VITRINES: [number, number][] = [[1.3, 1.46], [1.62, 1.78]];

function Stop({ o, c, a = 1 }: { o: number; c: string; a?: number }) {
  return <stop offset={o} style={{ stopColor: `var(--gp-store-${c})`, stopOpacity: a }} />;
}

function Hall() {
  return (
    <svg className="gp-store-room" viewBox={`0 0 ${IW} ${IH}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <radialGradient id="gps-glow"><Stop o={0} c="candle-hot" a={0.95} /><Stop o={0.35} c="candle" a={0.4} /><Stop o={1} c="candle" a={0} /></radialGradient>
        <radialGradient id="gps-arch" cx="0.5" cy="0.55" r="0.75"><Stop o={0} c="candle-hot" /><Stop o={0.55} c="candle" /><Stop o={1} c="brass-1" /></radialGradient>
        <linearGradient id="gps-back" x1="0" y1="0" x2="0" y2="1"><Stop o={0} c="lacquer-deep" /><Stop o={0.6} c="lacquer" /><Stop o={1} c="lacquer-lit" /></linearGradient>
        <linearGradient id="gps-wl" x1="0" y1="0" x2="1" y2="0"><Stop o={0} c="lacquer-deep" /><Stop o={1} c="lacquer-lit" /></linearGradient>
        <linearGradient id="gps-wr" x1="1" y1="0" x2="0" y2="0"><Stop o={0} c="lacquer-deep" /><Stop o={1} c="lacquer-lit" /></linearGradient>
        <linearGradient id="gps-vit" x1="0" y1="0" x2="0" y2="1"><Stop o={0} c="candle" a={0.55} /><Stop o={1} c="candle-hot" a={0.95} /></linearGradient>
        <linearGradient id="gps-gloss" x1="0" y1="0" x2="0" y2="1"><Stop o={0} c="candle-hot" a={0} /><Stop o={1} c="candle-hot" a={0.22} /></linearGradient>
      </defs>

      <polygon className="gps-ceil" points={Q([0, 0, 1], [IW, 0, 1], [IW, 0, ZB], [0, 0, ZB])} />
      {[1.25, 1.5, 1.75].map((z) => (
        <polyline key={z} className="gps-gold" opacity="0.6" points={Q([0, 0, z], [IW, 0, z])} />
      ))}

      {/* marble floor: ivory and ebony squares, then a gloss that reflects the light */}
      {TILES.flat().map((t) => <polygon key={t.key} className={t.dark ? "gps-tile-b" : "gps-tile-a"} points={t.pts} />)}
      <polygon fill="url(#gps-gloss)" points={Q([0, IH, 1], [IW, IH, 1], [IW, IH, ZB], [0, IH, ZB])} />

      {/* side walls: panelled lacquer, a gilded dado, ivory pilasters, lit vitrines, candle sconces */}
      {([-1, 1] as const).map((side) => (
        <g key={side}>
          <polygon fill={side < 0 ? "url(#gps-wl)" : "url(#gps-wr)"} points={wallQ(side, 1, ZB, 0, IH)} />
          {[8, 44].map((Y) => <polyline key={Y} className="gps-gold" points={Q([wallX(side), Y, 1], [wallX(side), Y, ZB])} />)}
          {VITRINES.map(([za, zb]) => (
            <g key={za}>
              <polygon fill="url(#gps-vit)" stroke="var(--gp-store-brass-2)" strokeWidth="0.08" points={wallQ(side, za, zb, 15, 42)} />
              <polygon className="gps-box1" points={wallQ(side, za + 0.02, za + 0.06, 38, 42)} />
              <polygon className="gps-box2" points={wallQ(side, za + 0.07, za + 0.11, 36, 42)} />
              <polygon className="gps-box3" points={wallQ(side, za + 0.12, za + 0.15, 39, 42)} />
            </g>
          ))}
          {PILASTERS.map(([za, zb]) => (
            <g key={za}>
              <polygon className="gps-pil" points={wallQ(side, za, zb, 0, IH)} />
              <polygon className="gps-cap" points={wallQ(side, za - 0.01, zb + 0.01, 6.6, 8.4)} />
              <circle cx={sx(wallX(side) + side * -0.0, za + 0.045)} cy={sy(18, za + 0.045)} r={3.4 / za} fill="url(#gps-glow)" />
              <circle cx={sx(wallX(side), za + 0.045)} cy={sy(18, za + 0.045)} r={0.5 / za} fill="var(--gp-store-candle-hot)" />
            </g>
          ))}
        </g>
      ))}

      {/* back wall: gilded panel, the bright archway beyond, two glowing vitrines */}
      <rect fill="url(#gps-back)" x={sx(0, ZB)} y={sy(0, ZB)} width={r2(IW / ZB)} height={r2(IH / ZB)} />
      <rect className="gps-gold" x={r2(sx(0, ZB) + 0.5)} y={r2(sy(0, ZB) + 0.5)} width={r2(IW / ZB - 1)} height={r2(IH / ZB - 1)} />
      <rect fill="url(#gps-vit)" stroke="var(--gp-store-brass-2)" strokeWidth="0.1" x="7.5" y="22" width="2" height="19" />
      <rect fill="url(#gps-vit)" stroke="var(--gp-store-brass-2)" strokeWidth="0.1" x="17.5" y="22" width="2" height="19" />
      <path fill="url(#gps-arch)" stroke="var(--gp-store-brass-2)" strokeWidth="0.14" d="M10.4 44.9V27.2a3.1 3.1 0 0 1 6.2 0V44.9Z" />

      {/* the carpet runs on from the street, straight into the hall */}
      <polygon className="gps-carpet" points={Q([VX - 5.4, IH, 1], [VX + 5.4, IH, 1], [VX + 5.4, IH, ZB], [VX - 5.4, IH, ZB])} />
      <ellipse cx={VX} cy="40" rx="6.5" ry="3.6" fill="url(#gps-glow)" opacity="0.7" />

      {/* the chandelier */}
      <circle cx={VX} cy="12" r="12" fill="url(#gps-glow)" opacity="0.8" />
      <line x1={VX} y1="0" x2={VX} y2="8.6" stroke="var(--gp-store-brass-2)" strokeWidth="0.12" />
      <ellipse cx={VX} cy="9.4" rx="1.1" ry="0.7" fill="var(--gp-store-brass-2)" />
      {CHAND.map((c) => (
        <g key={c.key}>
          <line x1={c.x} y1={c.y} x2={c.x} y2={r2(c.y + 1.1)} stroke="var(--gp-store-candle-hot)" strokeWidth="0.08" opacity="0.7" />
          <circle className="gps-tw" cx={c.x} cy={c.y} r="0.34" fill="var(--gp-store-candle-hot)" />
        </g>
      ))}
    </svg>
  );
}

function Window({ side }: { side: "l" | "r" }) {
  return (
    <div className={`gp-store-window gp-store-window--${side}`}>
      <div className="gp-store-glass">
        <div className="gp-store-pedestal" />
        {side === "l" ? (
          <>
            <span className="gp-store-box" style={css({ "--bx": "2.4em", "--bb": "21em", "--bw": 10.4, "--bh": 8, "--bc": "var(--gp-store-ivory)" })} />
            <span className="gp-store-box rb-g" style={css({ "--bx": "4.8em", "--bb": "29em", "--bw": 6.2, "--bh": 4.8, "--bc": "var(--gp-store-garnet)" })}><b className="gp-store-bow" /></span>
          </>
        ) : (
          <>
            <span className="gp-store-box rb-g" style={css({ "--bx": "5.2em", "--bb": "21em", "--bw": 7, "--bh": 5.4, "--bc": "var(--gp-store-garnet)" })}><b className="gp-store-bow" /></span>
            <span className="gp-store-cloche" />
          </>
        )}
      </div>
    </div>
  );
}

/** A short, warm shop-bell "ting". Silent (and harmless) if the browser blocks audio. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    void ctx.resume().catch(() => {});
    const t0 = ctx.currentTime;
    ([[1760, 0.04], [2637, 0.024], [3951, 0.01]] as const).forEach(([freq, peak]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 2.3);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 2600);
  } catch {
    /* audio is a nicety, never a requirement */
  }
}

export function ShopEntrance({ shopName = "The Boutique", shopLogo, interiorImage, customerName, shopKey, children, force = false, sound = false }: ShopEntranceProps) {
  const [stage, setStage] = useState<Stage>("idle");
  const [greet, setGreet] = useState({ hello: "Welcome", line: `Welcome to ${shopName}` });
  const [lite, setLite] = useState(false);
  const skipRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const key = shopKey ?? shopName;

  const idx = ORDER.indexOf(stage);
  const playing = stage !== "done";
  const revealed = stage === "reveal" || stage === "done";

  const markSeen = useCallback(() => {
    try { sessionStorage.setItem(SESSION_PREFIX + key, "1"); } catch { /* private mode etc. */ }
    try { localStorage.setItem(VISITED_PREFIX + key, "1"); } catch { /* ignore */ }
  }, [key]);

  const advance = useCallback(() => {
    setStage((s) => (s === "idle" ? s : ORDER[Math.min(ORDER.indexOf(s) + 1, ORDER.length - 1)]));
  }, []);

  const skip = useCallback(() => {
    markSeen();
    setStage("done");
  }, [markSeen]);

  // Before first paint: decide whether to play, and word the greeting for this person at this hour.
  useIsoLayoutEffect(() => {
    let seen = false;
    let returning = false;
    try { seen = !force && Boolean(sessionStorage.getItem(SESSION_PREFIX + key)); } catch { /* ignore */ }
    try { returning = Boolean(localStorage.getItem(VISITED_PREFIX + key)); } catch { /* ignore */ }
    const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (seen || reduced) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStage("done");
      return;
    }
    // Same scene on every device; modest hardware just skips the costliest compositing effects.
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    setLite((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3 || Boolean(nav.connection?.saveData));
    const h = new Date().getHours();
    const tod = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const who = customerName?.trim() ? `, ${customerName.trim()}` : "";
    setGreet(returning
      ? { hello: `Welcome back${who}`, line: "It’s lovely to see you again" }
      : { hello: `${tod}${who}`, line: `Welcome to ${shopName}` });
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(() => setStage("approach")); });
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [force, key, customerName, shopName]);

  // The beat clock: each stage schedules the next. Clicking just moves the clock forward.
  useEffect(() => {
    const ms = HOLD_MS[stage];
    if (ms === undefined) return;
    const t = window.setTimeout(() => setStage(ORDER[ORDER.indexOf(stage) + 1]), ms);
    return () => window.clearTimeout(t);
  }, [stage]);

  useEffect(() => {
    if (stage === "open" && sound) chime();
    if (stage === "enter") markSeen();
    if (stage === "approach") skipRef.current?.focus({ preventScroll: true });
  }, [stage, sound, markSeen]);

  // While the overlay is up: no page scroll behind it, and a keyboard way through.
  useEffect(() => {
    if (!playing) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
      else if ((e.key === "Enter" || e.key === " ") && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); advance(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { html.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [playing, advance, skip]);

  // Pointer parallax (desktop): writes two CSS variables, never re-renders.
  useEffect(() => {
    if (!playing || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        rootRef.current?.style.setProperty("--mx", String(r2((e.clientX / window.innerWidth - 0.5) * 2)));
        rootRef.current?.style.setProperty("--my", String(r2((e.clientY / window.innerHeight - 0.5) * 2)));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
  }, [playing]);

  const nameEm = r2(Math.max(2.6, Math.min(5.4, 86 / Math.max(shopName.length, 1))));

  return (
    <div className="relative">
      <noscript>
        <style>{".gp-store{display:none!important}.gp-store-content{opacity:1!important;transform:none!important}"}</style>
      </noscript>

      {/* The product page — the shop's interior. Inert (and invisible) until the visitor has walked in. */}
      <div className="gp-store-content" data-revealed={revealed} inert={!revealed}>
        {children}
      </div>

      {playing && (
        <div
          ref={rootRef}
          className="gp-store"
          data-stage={stage}
          data-quality={lite ? "lite" : "full"}
          data-lit={idx >= 1}
          data-open={idx >= 2}
          data-enter={idx >= 3}
          style={css({ "--gp-store-name-em": nameEm })}
          role="dialog"
          aria-modal="true"
          aria-label={`Entering ${shopName}`}
          onClick={advance}
        >
          <div className="gp-store-par" style={css({ "--pd": 1.2 })}>
            <div className="gp-store-layer gp-store-sky" aria-hidden="true">
              <div className="gp-store-stars" />
              <div className="gp-store-horizon" />
              <div className="gp-store-bokeh" />
            </div>
          </div>

          <div className="gp-store-par" style={css({ "--pd": 2.6 })}>
          <div className="gp-store-layer gp-store-mid" aria-hidden="true">
            <div className="gp-store-nb gp-store-nb--l2" />
            <div className="gp-store-nb gp-store-nb--l1" />
            <div className="gp-store-nb gp-store-nb--r2" />
            <div className="gp-store-nb gp-store-nb--r1" />
          </div>
          </div>

          <div className="gp-store-par" style={css({ "--pd": 4.5 })}>
          <div className="gp-store-rig">
          <div className="gp-store-layer gp-store-camera" aria-hidden="true">
            <div className="gp-store-front">
              <div className="gp-store-wall" />
              <div className="gp-store-pilaster gp-store-pilaster--l" />
              <div className="gp-store-pilaster gp-store-pilaster--r" />
              <div className="gp-store-plinth gp-store-plinth--l" />
              <div className="gp-store-plinth gp-store-plinth--r" />
              <div className="gp-store-doorframe" />
              <div className="gp-store-cornice" />
              <div className="gp-store-dusk" />

              <div className="gp-store-fascia">
                <span className="gp-store-rule gp-store-rule--l" />
                <span className="gp-store-orn" />
                <span className="gp-store-namewrap"><span className="gp-store-name">{shopName}</span></span>
                <span className="gp-store-orn" />
                <span className="gp-store-rule gp-store-rule--r" />
              </div>
              <div className="gp-store-lamp" style={css({ "--lx": 27 })} />
              <div className="gp-store-lamp" style={css({ "--lx": 73 })} />
              <div className="gp-store-cone" style={css({ "--lx": 27 })} />
              <div className="gp-store-cone" style={css({ "--lx": 73 })} />

              <Window side="l" />
              <Window side="r" />

              <div className="gp-store-opening">
                <div className="gp-store-interior">
                  {interiorImage ? (
                    <div className="gp-store-photo"><Image src={interiorImage} alt="" fill sizes="(max-width: 768px) 60vw, 360px" /></div>
                  ) : (
                    <Hall />
                  )}
                </div>
                <div className="gp-store-leaf gp-store-leaf--l"><div className="gp-store-pane" /><span className="gp-store-pull" /></div>
                <div className="gp-store-leaf gp-store-leaf--r"><div className="gp-store-pane" /><span className="gp-store-pull" /></div>
              </div>
              <div className="gp-store-crest">
                {shopLogo ? <Image src={shopLogo} alt="" fill sizes="64px" /> : <Store strokeWidth={1.4} />}
              </div>

              <div className="gp-store-threshold" />
              <div className="gp-store-planter gp-store-planter--l"><i className="ball" /><i className="stem" /><i className="urn" /></div>
              <div className="gp-store-planter gp-store-planter--r"><i className="ball" /><i className="stem" /><i className="urn" /></div>

              <div className="gp-store-ground">
                <div className="gp-store-puddle gp-store-puddle--door" />
                <div className="gp-store-puddle gp-store-puddle--l" />
                <div className="gp-store-puddle gp-store-puddle--r" />
                <div className="gp-store-step gp-store-step--1" />
                <div className="gp-store-step gp-store-step--2" />
                <div className="gp-store-step gp-store-step--3" />
                <div className="gp-store-runner"><b /><i /></div>
                <svg className="gp-store-ropes" viewBox="-60 0 120 70">
                  {[-1, 1].map((side) => {
                    const a = POSTS.find((p) => p.side === side && p.ps < 1)!;
                    const b = POSTS.find((p) => p.side === side && p.ps > 1)!;
                    const ya = a.py + a.ps * 1.8, yb = b.py + b.ps * 1.8;
                    const d = `M${a.px} ${ya} Q${(a.px + b.px) / 2} ${(ya + yb) / 2 + 7} ${b.px} ${yb}`;
                    return (
                      <g key={side}>
                        <path d={d} strokeWidth="1.5" />
                        <path className="hi" d={d} strokeWidth="0.4" transform="translate(0 -0.4)" />
                      </g>
                    );
                  })}
                </svg>
                {POSTS.map((p, i) => <i key={i} className="gp-store-post" style={css({ "--px": p.px, "--py": p.py, "--ps": p.ps })} />)}
              </div>

              <div className="gp-store-halo" />
              <div className="gp-store-flicker" />
            </div>
          </div>
          </div>
          </div>

          <div className="gp-store-layer gp-store-fog" aria-hidden="true" />
          <div className="gp-store-par" style={css({ "--pd": 9 })}><div className="gp-store-layer gp-store-fore" aria-hidden="true" /></div>
          <div className="gp-store-layer gp-store-motes" aria-hidden="true">
            {MOTES.map((m, i) => (
              <i key={i} style={css({ "--mx": m.x, "--my": m.y, "--ms": m.s, "--md": `${m.d}s`, "--mw": `${m.w}s` })} />
            ))}
          </div>
          <div className="gp-store-layer gp-store-flare" aria-hidden="true" />
          <div className="gp-store-layer gp-store-vignette" aria-hidden="true" />
          <div className="gp-store-layer gp-store-core" aria-hidden="true" />
          <div className="gp-store-layer gp-store-flood" aria-hidden="true" />
          <div className="gp-store-layer gp-store-grain" aria-hidden="true" />

          <div className="gp-store-caption" aria-hidden="true">
            <div className="a"><span className="hello">{greet.hello}</span><span className="line">{greet.line}</span><i className="gem" /></div>
            <div className="b"><span className="line">Please, come in</span><i className="gem" /></div>
          </div>

          <button ref={skipRef} type="button" className="gp-store-skip" onClick={(e) => { e.stopPropagation(); skip(); }}>
            Skip <SkipForward aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}