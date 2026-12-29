"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowRight, Heart, Sparkles } from "lucide-react";
import styles from "./RobinDeliveryGame.module.css";

type Reward = 5 | 10 | 15;
type DeliveryGameProps = {
  /** The server owns the reward; the chosen envelope is only the presentation. */
  onChoose: (envelope: number) => Promise<{ reward?: Reward; envelope?: number; error?: string }>;
  preview?: boolean;
  footer?: ReactNode;
  initialReward?: Reward;
  initialEnvelope?: number;
};

export function RobinDeliveryGame({ onChoose, preview = false, footer, initialReward, initialEnvelope }: DeliveryGameProps) {
  const [chosen, setChosen] = useState<number | null>(initialEnvelope ?? null);
  const [reward, setReward] = useState<Reward | null>(initialReward ?? null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  async function choose(index: number) {
    if (submitting.current || reward !== null) return;
    submitting.current = true;
    setBusy(true); setChosen(index); setError("");
    try {
      const result = await onChoose(index);
      if (result.reward === 5 || result.reward === 10 || result.reward === 15) { if (result.envelope !== undefined) setChosen(result.envelope); setReward(result.reward); }
      else { setError(result.error ?? "We couldn't open your surprise. Please try again."); setChosen(null); }
    } catch { setError("We couldn't open your surprise. Please try again."); setChosen(null); }
    finally { submitting.current = false; setBusy(false); }
  }

  return <section className={styles.game} aria-labelledby="robin-delivery-title">
    <div aria-hidden="true" className={styles.glow} />
    <div className={styles.headline}>
      <p className={styles.eyebrow}><Sparkles size={14} aria-hidden="true" /> A little something from GiftPing</p>
      <h1 id="robin-delivery-title">A secret delivery <em>for you.</em></h1>
      <p>Robin has brought you three little envelopes. Pick the one that makes your heart flutter.</p>
      {preview && <p className={styles.preview}>Design preview · No real discount is awarded</p>}
    </div>
    <div className={styles.scene}>
      <div className={styles.halo} aria-hidden="true" />
      <span className={`${styles.star} ${styles.starOne}`} aria-hidden="true">✦</span><span className={`${styles.star} ${styles.starTwo}`} aria-hidden="true">✧</span><span className={`${styles.star} ${styles.starThree}`} aria-hidden="true">✦</span>
      <Image src="/images/robin-waving.webp" width={1280} height={1280} alt="" className={styles.robin} sizes="(max-width: 640px) 150px, 200px" />
      <div className={styles.greeting}><Heart size={13} fill="currentColor" aria-hidden="true" /> A little joy, just for you</div>
    </div>
    <div className={styles.envelopeArea}>
      <p className={styles.prompt}>{reward === null ? "CHOOSE YOUR ENVELOPE" : "A LITTLE GIFT FROM US"}</p>
      <div className={styles.envelopes} role="group" aria-label="Choose one of three envelopes">
        {[0, 1, 2].map((i) => <button key={i} type="button" onClick={() => void choose(i)} disabled={busy || reward !== null} aria-label={`Choose envelope ${i + 1}`} className={`${styles.envelopeButton} ${chosen === i ? styles.selected : ""} ${chosen === i && reward !== null ? styles.opened : ""} ${reward !== null && chosen !== i ? styles.notChosen : ""}`}>
          <span className={`${styles.envelope} ${i === 1 ? styles.rose : i === 2 ? styles.sage : ""}`}><span className={styles.letter} aria-hidden="true"><span>WITH LOVE</span><strong>{chosen === i && reward !== null ? `${reward}%` : "✦"}</strong></span><span className={styles.flap} /><span className={styles.foldLeft} /><span className={styles.foldRight} /><span className={styles.seal}><Heart size={15} fill="currentColor" aria-hidden="true" /></span></span>
          <span className={styles.envelopeLabel}>{["WITH LOVE", "JUST BECAUSE", "FOR YOU"][i]}</span>
        </button>)}
      </div>
      <div className={styles.result} aria-live="polite">
        {busy ? <p>Robin is opening your envelope…</p> : reward !== null ? <div className={styles.reveal}><span className={styles.revealTop}>A LITTLE JOY, JUST FOR YOU</span><strong>{reward}% <span>off</span></strong><p>{preview ? "An example reward in this preview." : "Your member surprise is ready."}</p></div> : error ? <p role="alert">{error}</p> : <p>One little choice. A lovely surprise. <ArrowRight size={13} aria-hidden="true" /></p>}
      </div>
      {footer}
    </div>
  </section>;
}
