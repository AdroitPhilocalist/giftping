/** Two-decimal currency and percentage input; an empty or incomplete value is not zero. */
export function parsePriceInput(value: unknown): number | null {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d+(?:\.\d{0,2})?$/.test(text)) return null;
  const result = Number(text);
  return Number.isFinite(result) ? result : null;
}

export function priceFromNet(net: number, rate: number) {
  const netPaise = Math.round(net * 100);
  const rateBasisPoints = Math.round(rate * 100);
  const grossPaise = Math.round((netPaise * (10000 + rateBasisPoints)) / 10000);
  return { net: netPaise / 100, tax: (grossPaise - netPaise) / 100, gross: grossPaise / 100 };
}

export function priceFromGross(gross: number, rate: number) {
  const grossPaise = Math.round(gross * 100);
  const rateBasisPoints = Math.round(rate * 100);
  const netPaise = Math.round((grossPaise * 10000) / (10000 + rateBasisPoints));
  return { net: netPaise / 100, tax: (grossPaise - netPaise) / 100, gross: grossPaise / 100 };
}
