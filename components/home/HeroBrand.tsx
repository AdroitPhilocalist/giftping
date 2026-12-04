import type { CSSProperties } from "react";

export type BrandAnimation = "ribbon" | "lights" | "center";

// Each path is one stroke of the word, so the bulbs really form the letters.
const LETTERS = [
  "M59 28 C51 14 27 14 19 31 C9 49 15 70 32 75 C45 80 59 74 64 68 L64 51 L46 51",
  "M80 39 L80 76 M80 24 L80 25",
  "M106 76 L106 34 C106 22 112 16 124 19 M96 42 L122 42",
  "M143 25 L143 64 C143 74 149 78 159 73 M132 42 L157 42",
  "M180 76 L180 19 L198 19 C221 19 222 49 198 49 L180 49",
  "M232 39 L232 76 M232 24 L232 25",
  "M250 76 L250 40 M250 51 C253 42 261 38 270 40 C278 42 280 49 280 58 L280 76",
  "M325 42 C320 39 315 39 310 40 C298 42 294 55 297 66 C300 77 311 80 322 73 M325 40 L325 76 C325 90 316 96 302 90",
];

function RibbonBrand() {
  return (
    <div className="gp-brand-ribbon" aria-hidden="true">
      <div className="gp-brand-ribbon-reveal"><span>GiftPing</span></div>
      <span className="gp-brand-ribbon-sweep" />
      <div className="gp-brand-ribbon-finish">
        <span className="gp-brand-ribbon-line" />
        <svg viewBox="0 0 44 22" fill="none" aria-hidden="true">
          <path d="M21.8 11C15 1.7 6.6 1.8 7.1 7.5c.4 5.2 8 5 14.7 3.5Zm.4 0C29 1.7 37.4 1.8 36.9 7.5c-.4 5.2-8 5-14.7 3.5ZM22 11l-6.8 8M22 11l6.8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="22" cy="11" r="2.4" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

function LightsBrand({ centered = false }: { centered?: boolean }) {
  return (
    <svg className={`gp-brand-lights${centered ? " gp-brand-lights-center" : ""}`} viewBox="0 0 350 102" fill="none" aria-hidden="true">
      {/* Two relaxed strands hang above the illuminated lettering. */}
      <path className="gp-brand-light-string" d="M8 8C69 31 116 27 175 9C233 28 283 30 342 8" />
      {[22, 47, 73, 99, 125, 151, 177, 203, 229, 255, 281, 307, 333].map((x, i) => {
        const y = 8 + 14 * Math.abs(Math.sin(((x - 8) / 167) * Math.PI));
        return <g key={x} className="gp-brand-hanging-light" style={{ "--light-delay": `${i * 75}ms` } as CSSProperties}>
          <path d={`M${x} ${y}v4`} />
          <circle cx={x} cy={y + 5.5} r="1.8" />
        </g>;
      })}
      {LETTERS.map((d, i) => (
        <g key={d} className="gp-brand-light-letter" style={{ "--light-delay": `${centered ? 380 + [7, 5, 3, 1, 0, 2, 4, 6][i] * 180 : 160 + i * 180}ms` } as CSSProperties}>
          <path className="gp-brand-light-wire" d={d} />
          <path className="gp-brand-light-bulbs" d={d} />
          <path className="gp-brand-light-cores" d={d} />
        </g>
      ))}
    </svg>
  );
}

export function HeroBrand({ variant }: { variant: BrandAnimation }) {
  return (
    <div className="gp-brand-stage" role="img" aria-label="GiftPing">
      <div className="gp-brand-art">
        {variant === "ribbon" ? <RibbonBrand /> : variant === "lights" ? <LightsBrand /> : <div className="gp-brand-center-word" aria-hidden="true"><LightsBrand /></div>}
      </div>
    </div>
  );
}

/** The short-lived, non-interactive entrance is centered over the hero frame. */
export function HeroCenterEntrance() {
  return <div className="gp-brand-center-entrance" aria-hidden="true">
    <div className="gp-brand-center-veil" />
    <div className="gp-brand-center-scene">
      <svg className="gp-brand-center-canopy" viewBox="0 0 700 160" preserveAspectRatio="none" fill="none">
        <path className="gp-brand-center-canopy-wire" d="M0 18C112 112 208 108 350 28C492 108 588 112 700 18M0 48C120 140 227 133 350 53C473 133 580 140 700 48" />
        <path className="gp-brand-center-canopy-bulbs" d="M0 18C112 112 208 108 350 28C492 108 588 112 700 18M0 48C120 140 227 133 350 53C473 133 580 140 700 48" />
      </svg>
      <div className="gp-brand-center-motes">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <span key={i} style={{ "--mote-index": i } as CSSProperties} />)}
      </div>
      <div className="gp-brand-center-lockup">
        <LightsBrand centered />
        <span className="gp-brand-center-rule"><i />✦<i /></span>
        <span className="gp-brand-center-tagline">GIFTING, FROM THE HEART</span>
      </div>
    </div>
  </div>;
}
