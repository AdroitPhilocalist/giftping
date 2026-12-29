"use client";
import { useState } from "react";
import { CatchingGiftsGame } from "./CatchingGiftsGame";
import type { GameSession } from "@/lib/membership/game-server";

function fresh(): { lanes: number[]; session: GameSession } {
  return { lanes: Array.from({length:6}, () => Math.floor(Math.random()*3)), session: { id:"00000000-0000-4000-8000-000000000000",game:"catch",reward_percent:null,envelope:null,memory:null,catch:{round:0,caught:0,lane:null,started_at:null,server_now:new Date().toISOString()} } };
}
export function CatchingGiftsPreview() {
  const [game,setGame]=useState(fresh); const [key,setKey]=useState(0);
  return <CatchingGiftsGame key={key} initial={game.session.catch!} reward={null} preview onMove={async (round,lane) => {
    const previous=game.session.catch!; const now=new Date().toISOString();
    const next=lane===null ? {...previous,lane:game.lanes[0],started_at:now,server_now:now} : (()=>{const caught=previous.caught+(lane===game.lanes[round]?1:0); const newRound=round+1;return {round:newRound,caught,lane:newRound<6?game.lanes[newRound]:null,started_at:newRound<6?now:null,server_now:now};})();
    const reward=next.round===6?(next.caught>=4?15:next.caught>=2?10:5):null;
    const session: GameSession={...game.session,catch:next,reward_percent:reward}; setGame({...game,session}); return {session};
  }} footer={<button type="button" onClick={()=>{setGame(fresh());setKey(n=>n+1);}} className="mt-4 text-xs font-semibold text-brand-primary underline underline-offset-4">Play again</button>} />;
}
