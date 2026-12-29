"use client";
import { useState } from "react";
import { MemoryMatchGame } from "./MemoryMatchGame";
import type { GameSession } from "@/lib/membership/game-server";

function round(limit: number): { board: number[]; session: GameSession } {
  const board = [0,0,1,1,2,2];
  for (let i=board.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [board[i],board[j]]=[board[j],board[i]]; }
  return { board, session: { id: "00000000-0000-4000-8000-000000000000", game: "memory", reward_percent: null, envelope: null, memory: { cards: [null,null,null,null,null,null], found: [], pending: null, attempts: 0, limit } } };
}
export function MemoryMatchPreview({ limit }: { limit: number }) {
  const [game,setGame]=useState(() => round(limit)); const [key,setKey]=useState(0);
  return <MemoryMatchGame key={key} memory={game.session.memory!} reward={null} preview onPick={async (i) => {
    const memory={...game.session.memory!, cards:[...game.session.memory!.cards], found:[...game.session.memory!.found]};
    let reveal: GameSession["reveal"];
    if (memory.pending === null) { memory.pending=i; memory.cards[i]=game.board[i]; }
    else { const first=memory.pending; const matched=game.board[first]===game.board[i]; memory.attempts++; memory.pending=null; if(matched){ memory.found.push(first,i); memory.cards[i]=game.board[i]; } else {memory.cards[first]=null;} reveal={indices:[first,i],values:[game.board[first],game.board[i]],matched}; }
    const pairs=memory.found.length/2;
    const reward=pairs===3?15:memory.attempts>=memory.limit?(pairs>=2?10:5):null;
    const session:GameSession={...game.session,memory,reward_percent:reward,reveal};
    setGame({...game,session}); return {session};
  }} footer={<button type="button" onClick={() => { setGame(round(limit)); setKey((n)=>n+1); }} className="mt-4 text-xs font-semibold text-brand-primary underline underline-offset-4">Play again</button>} />;
}
