/** A server-selected result. The envelope a member taps has no effect on the odds. */
export type RobinReward = 5 | 10 | 15;
export type RobinOdds = { five: number; ten: number; fifteen: number };

export function rewardFromRoll(roll: number, odds: RobinOdds): RobinReward {
  const total = odds.five + odds.ten + odds.fifteen;
  if (![odds.five, odds.ten, odds.fifteen].every((n) => Number.isSafeInteger(n) && n >= 0) || !Number.isSafeInteger(total) || total <= 0 || total > 1_000_000) throw new Error("Invalid reward probabilities");
  if (!Number.isSafeInteger(roll) || roll < 0 || roll >= total) throw new Error("Invalid reward roll");
  return roll < odds.five ? 5 : roll < odds.five + odds.ten ? 10 : 15;
}
