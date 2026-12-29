"use client";
import { useRef, useState } from "react";
import { Gift, Heart, Sparkles, Star } from "lucide-react";
import type { GameSession } from "@/lib/membership/game-server";
import styles from "./MemoryMatchGame.module.css";

const icons = [Gift, Heart, Star];
const names = ["gift", "heart", "star"];
type Memory = NonNullable<GameSession["memory"]>;
export function MemoryMatchGame({ memory, reward, onPick, preview = false, footer }: { memory: Memory; reward: number | null; onPick: (index: number) => Promise<{ session?: GameSession; error?: string }>; preview?: boolean; footer?: React.ReactNode }) {
  const [state, setState] = useState(memory);
  const [won, setWon] = useState(reward);
  const [revealed, setRevealed] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function pick(index: number) {
    if (lock.current || won || state.cards[index] !== null) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const result = await onPick(index);
      if (!result.session?.memory) { setError(result.error ?? "Please try again."); return; }
      const next = result.session;
      if (next.reveal && !next.reveal.matched) {
        setRevealed(Object.fromEntries(next.reveal.indices.map((n, i) => [n, next.reveal!.values[i]])));
        await new Promise((resolve) => setTimeout(resolve, 850));
        setRevealed({});
      }
      setState(next.memory!); setWon(next.reward_percent);
    } catch { setError("That move could not be saved. Please try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  const pairs = state.found.length / 2;
  return <section className={styles.game} aria-labelledby="memory-title">
    <div className={styles.top}><span className={styles.eyebrow}><Sparkles size={13}/> A LITTLE MOMENT OF JOY</span><h2 id="memory-title">A match made <em>with love.</em></h2><p>Turn over two cards at a time and find the matching treasures.</p>{preview && <span className={styles.preview}>Admin preview · no real discount</span>}</div>
    <div className={styles.stats}><span><strong>{pairs}</strong> / 3 pairs found</span><span><strong>{Math.max(0, state.limit - state.attempts)}</strong> turns left</span></div>
    <div className={styles.board} role="group" aria-label="Memory match cards">{state.cards.map((value, i) => {
      const face = revealed[i] ?? value; const Icon = face === null ? null : icons[face]; const matched = state.found.includes(i);
      return <button key={i} type="button" className={`${styles.card} ${face !== null ? styles.flipped : ""} ${matched ? styles.matched : ""}`} onClick={() => void pick(i)} disabled={busy || Boolean(won) || value !== null} aria-label={`Card ${i + 1}: ${face === null ? "face down" : `${names[face]}${matched ? ", matched" : ""}`}`}><span className={styles.cardInner}><span className={styles.back}><span className={styles.monogram}>G<span>P</span></span><span className={styles.cardSparkle}>✦</span></span><span className={styles.face}>{Icon && <Icon size={32} strokeWidth={1.5} />}<small>{face === null ? "" : names[face]}</small></span></span></button>;
    })}</div>
    <div className={styles.result} aria-live="polite">{won ? <><span>YOUR LITTLE REWARD</span><strong>{won}% off</strong><p>{preview ? "A preview reward only." : "Your member reward is ready to use."}</p></> : error ? <p role="alert">{error}</p> : <p>{state.pending === null ? "Find a pair to uncover your surprise." : "Now find its matching card."}</p>}</div>
    <p className={styles.rules}>Find 0–1 pairs for 5%, 2 pairs for 10%, or all 3 pairs for 15%. You have {state.limit} turns. Products only; delivery and wrapping are excluded.</p>{footer}
  </section>;
}
