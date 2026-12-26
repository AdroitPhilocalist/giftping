export type PayoutEarning = { vendorId: string; gross: number; refunded: number; available: boolean };
export type PayoutSettlement = { vendorId: string; amount: number; status: string };

/** Paise arithmetic; balances are kept per vendor so overpayment is never hidden by another vendor's balance. */
export function summarisePayoutTotals(earnings: PayoutEarning[], settlements: PayoutSettlement[]) {
  const balances = new Map<string, number>();
  let gross = 0, reversed = 0, paid = 0, inProgress = 0, missing = 0;
  const paise = (n: number) => Math.round(n * 100);
  for (const e of earnings) {
    if (!e.available) { missing++; continue; }
    const g = paise(e.gross), r = paise(e.refunded);
    gross += g; reversed += r;
    balances.set(e.vendorId, (balances.get(e.vendorId) ?? 0) + g - r);
  }
  for (const s of settlements) {
    const amount = paise(s.amount);
    if (s.status === "settled") { paid += amount; balances.set(s.vendorId, (balances.get(s.vendorId) ?? 0) - amount); }
    else if (s.status === "pending" || s.status === "processing") inProgress += amount;
  }
  const remaining = [...balances.values()].reduce((sum, n) => sum + Math.max(0, n), 0);
  const overpaid = [...balances.values()].reduce((sum, n) => sum + Math.max(0, -n), 0);
  return { gross: gross / 100, reversed: reversed / 100, expected: (gross - reversed) / 100, paid: paid / 100, remaining: remaining / 100, overpaid: overpaid / 100, inProgress: inProgress / 100, missing };
}
