"use client";
import { useState } from "react";
import { RobinDeliveryGame } from "./RobinDeliveryGame";
import { CatchingGiftsGame } from "./CatchingGiftsGame";
import { MemoryMatchGame } from "./MemoryMatchGame";
import { playMemberGame, playCatchGame, startMemberGame } from "@/lib/membership/game-actions";
import type { GameSession } from "@/lib/membership/game-server";
import type { GameSettings } from "@/lib/membership/game-settings";

export function MemberGame({ initial, settings, onReward }: { initial: GameSession | null; settings: GameSettings; onReward: () => void }) {
  const [session,setSession] = useState(initial); const [open,setOpen]=useState(Boolean(initial)); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function start() {
    if (session) { setOpen(!open); return; }
    setBusy(true); setError("");
    try { const result=await startMemberGame(); if(result.session){setSession(result.session);setOpen(true);} else setError(result.error ?? "Please try again."); }
    catch {setError("Please try again.");} finally {setBusy(false);}
  }
  const odds = session?.odds ?? { five: settings.robinFive, ten: settings.robinTen, fifteen: settings.robinFifteen };
  return <section aria-label="Your member game" className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-secondary/30 bg-brand-accent/35 p-5"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-brand-secondary-dark">A little member surprise</p><h2 className="mt-1 font-heading text-2xl text-brand-dark">A game, just for you</h2><p className="mt-1 text-sm text-brand-muted">One game per order, chosen at random. Your progress stays saved if you return or retry payment.</p></div><button type="button" disabled={busy} className="rounded-full bg-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-on-primary disabled:opacity-50" onClick={() => void start()}>{busy?"Opening…":open?"Close game":session?"Continue your game":"Discover your game"}</button></div>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {open && session?.game === "robin" && <RobinDeliveryGame initialReward={session.reward_percent ?? undefined} initialEnvelope={session.envelope ?? undefined} onChoose={async (index) => { const result=await playMemberGame(index); if(result.session){setSession(result.session); if(result.session.reward_percent) onReward(); return { reward: result.session.reward_percent ?? undefined, envelope: result.session.envelope ?? undefined };} return {error:result.error}; }} footer={<p className="mx-auto mt-4 max-w-md px-4 text-xs leading-5 text-brand-muted">Each envelope has the same random chances: 5% ({odds.five}%), 10% ({odds.ten}%), or 15% ({odds.fifteen}%). Products only, with no maximum. Choose this reward, a coupon, or GiftPing Score; they cannot be combined.</p>} />}
    {open && session?.game === "catch" && session.catch && <CatchingGiftsGame initial={session.catch} reward={session.reward_percent} onMove={async (round, lane)=>{const result=await playCatchGame(round,lane); if(result.session){setSession(result.session); if(result.session.reward_percent) onReward();} return result;}} footer={<p className="mx-auto mt-3 max-w-md text-xs text-brand-muted">Choose this reward, a coupon, or GiftPing Score. They cannot be combined.</p>} />}
    {open && session?.game === "memory" && session.memory && <MemoryMatchGame memory={session.memory} reward={session.reward_percent} onPick={async (i)=>{const result=await playMemberGame(i); if(result.session){setSession(result.session); if(result.session.reward_percent) onReward();} return result;}} footer={<p className="mx-auto mt-3 max-w-md text-xs text-brand-muted">Choose this reward, a coupon, or GiftPing Score. They cannot be combined.</p>} />}
  </section>;
}
