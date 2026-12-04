import Image from "next/image";

/** Decorative, non-blocking hero entrance; the page remains usable throughout. */
export function GiftUnfoldEntrance() {
  return <div className="gp-unfold" aria-hidden="true">
    <div className="gp-unfold-veil" />
    <div className="gp-unfold-halo" />
    <div className="gp-unfold-scene">
      <div className="gp-unfold-glow" />
      <div className="gp-unfold-gift">
        <Image className="gp-unfold-photo gp-unfold-box-base" src="/images/hero-gift-closed.png" alt="" fill priority sizes="(max-width: 640px) 100vw, 672px" />
        <span className="gp-unfold-box-interior" />
        <span className="gp-unfold-box-light" />
        <Image className="gp-unfold-photo gp-unfold-box-lid" src="/images/hero-gift-closed.png" alt="" fill priority sizes="(max-width: 640px) 100vw, 672px" />
      </div>
      <div className="gp-unfold-word"><span className="gp-unfold-name">Gift<span>Ping</span></span><span className="gp-unfold-line" /></div>
    </div>
  </div>;
}
