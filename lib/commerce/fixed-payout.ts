/** Resolve a vendor's agreed per-unit amount for the customer's selected options. */
export function vendorUnitAmount(base: number, adjustments: readonly number[]): number {
  const toPaise = (value: number) => Math.round(value * 100);
  if (![base, ...adjustments].every(Number.isFinite)) throw new Error("Invalid vendor amount");
  const amount = adjustments.reduce((sum, adjustment) => sum + toPaise(adjustment), toPaise(base));
  if (amount <= 0) throw new Error("Vendor amount must be positive");
  return amount / 100;
}

/** Money agreed with a vendor is per unit and is independent of customer discounts. */
export function fixedPayoutLine(args: {
  unitVendorAmount: number;
  quantity: number;
  customerLineTotal: number;
  customerDiscount: number;
}): { vendorPayout: number; platformMargin: number } {
  const paise = (amount: number) => Math.round(amount * 100);
  const payout = paise(args.unitVendorAmount) * args.quantity;
  const paid = paise(args.customerLineTotal) - paise(args.customerDiscount);
  return { vendorPayout: payout / 100, platformMargin: (paid - payout) / 100 };
}

