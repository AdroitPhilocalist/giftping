"use client";
import { useEffect, useRef, useState } from "react";
import { Gift, Heart, Sparkles } from "lucide-react";
import type { GameSession } from "@/lib/membership/game-server";
import styles from "./CatchingGiftsGame.module.css";

type CatchState = NonNullable<GameSession["catch"]>;
type Move = (round: number, lane: number | null) => Promise<{ session?: GameSession; error?: string }>;
export function CatchingGiftsGame({ initial, reward, onMove, preview = false, footer }: { initial: CatchState; reward: number | null; onMove: Move; preview?: boolean; footer?: React.ReactNode }) {
  const [game, setGame] = useState(initial);
  const [won, setWon] = useState(reward);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastResult, setLastResult] = useState("");
  const lock = useRef(false);
  async function act(round: number, lane: number | null) {
    if (lock.current || won !== null) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const result = await onMove(round, lane);
      if (!result.session?.catch) { setError(result.error ?? "We couldn't save that move. Try again."); return; }
      const next = result.session.catch;
      if (next.round > round) setLastResult(next.caught > game.caught ? "Lovely catch!" : "That one got away — keep going!");
      setGame(next); setWon(result.session.reward_percent);
    } catch { setError("We couldn't save that move. Try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className={styles.game} aria-labelledby="catch-title">
    <div className={styles.header}><p className={styles.eyebrow}><Sparkles size={14}/> A LITTLE GIFTING MOMENT</p><h2 id="catch-title">Catch a little <em>joy.</em></h2><p>Little gifts are falling your way. Catch as many as you can.</p>{preview && <span className={styles.preview}>Admin preview · no real discount</span>}</div>
    <div className={styles.score}><span>GIFT <strong>{Math.min(game.round + 1, 6)} <small>/ 6</small></strong></span><span>CAUGHT <strong>{game.caught} <small>/ 6</small></strong></span></div>
    {game.started_at && won === null && game.lane !== null ? <CatchRound key={`${game.round}:${game.started_at}`} game={game} busy={busy} act={act}/> : <div className={styles.scene}><div className={styles.cloudOne}/><div className={styles.cloudTwo}/><span className={styles.starOne}>✦</span><span className={styles.starTwo}>✧</span><div className={styles.readyGift}><Gift size={34}/></div><div className={styles.bag}><span>GP</span></div>{won === null && <button type="button" disabled={busy} className={styles.start} onClick={() => void act(game.round, null)}>{busy ? "Getting ready…" : "Let’s play"}</button>}</div>}
    <div className={styles.result} aria-live="polite">{won !== null ? <><span>YOUR MEMBER SURPRISE</span><strong>{won}% off</strong><p>{preview ? "A preview reward only — no real discount." : "Your member reward is ready to use."}</p></> : error ? <p role="alert">{error}</p> : <p>{busy ? "Saving your catch…" : lastResult || "Tap the lane under each falling gift."}</p>}</div>
    <p className={styles.rules}>Catch 0–1 gifts for 5%, 2–3 for 10%, or 4–6 for 15%. Each gift has 8 seconds. Products only; delivery and wrapping are excluded.</p>{footer}
  </section>;
}
function CatchRound({ game, busy, act }: { game: CatchState; busy: boolean; act: (round: number, lane: number | null) => Promise<void> }) {
  const initialMs = Math.max(0, 8000 - (Date.parse(game.server_now) - Date.parse(game.started_at!)));
  const [remaining, setRemaining] = useState(initialMs);
  const [basket, setBasket] = useState(1);
  const once = useRef(false);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const left = Math.max(0, initialMs - (performance.now() - start));
      setRemaining(left);
      if (left <= 0 && !once.current) { once.current = true; window.clearInterval(timer); void act(game.round, -1); }
    }, 100);
    return () => window.clearInterval(timer);
    // A new round remounts this component; the timer must not restart on rerender.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <><div className={styles.scene} aria-label={`Gift falling in the ${["left", "middle", "right"][game.lane!]} lane`}>
    <div className={styles.cloudOne}/><div className={styles.cloudTwo}/><span className={styles.starOne}>✦</span><span className={styles.starTwo}>✧</span>
    <div className={styles.fallingGift} style={{left:`${(game.lane! + .5) * 100 / 3}%`, animationDuration:`${Math.max(0.2, initialMs / 1000)}s`}}><Gift size={31}/></div>
    <div className={styles.laneLines}><i/><i/></div><div className={styles.floor}/><div className={styles.sceneBag} style={{left:`${(basket + .5) * 100 / 3}%`}} aria-hidden="true"><span>GP</span></div><p className={styles.sceneCaption}>A little joy, just for you <Heart size={12} fill="currentColor"/></p>
    </div>{remaining <= 0 && <button type="button" disabled={busy} className={styles.next} onClick={() => void act(game.round, -1)}>Next gift</button>}<div className={styles.timeTrack}><span style={{width:`${remaining / 80}%`}}/></div><div className={styles.lanes} role="group" aria-label="Choose a lane to catch the gift">{["Left", "Middle", "Right"].map((name, i) => <button key={name} type="button" disabled={busy || remaining <= 0} className={styles.laneButton} onClick={() => { setBasket(i); void act(game.round, i); }} aria-label={`Catch in ${name.toLowerCase()} lane`}><span className={styles.miniBag}>GP</span><span>{name}</span></button>)}</div></>;
}
