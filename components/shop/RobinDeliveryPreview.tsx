"use client";

import { useState } from "react";
import { RobinDeliveryGame } from "./RobinDeliveryGame";

export function RobinDeliveryPreview({ odds = { five: 60, ten: 30, fifteen: 10 } }: { odds?: { five: number; ten: number; fifteen: number } }) {
  const [round, setRound] = useState(0);
  return <RobinDeliveryGame key={round} preview onChoose={async () => {
    // Visual preview only. Real rewards must be selected and persisted on the server.
    const total = odds.five + odds.ten + odds.fifteen;
    const roll = Math.random() * total;
    return { reward: roll < odds.five ? 5 : roll < odds.five + odds.ten ? 10 : 15 };
  }} footer={<button type="button" onClick={() => setRound((n) => n + 1)} className="mt-3 text-xs font-medium text-brand-primary underline underline-offset-4">Replay the preview</button>} />;
}
