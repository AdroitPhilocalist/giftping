export interface PackageDimensions { lengthCm: number; breadthCm: number; heightCm: number }

/** Only measurements supplied for a packed item count as usable shipping dimensions. */
export function readPackageDimensions(value: unknown): PackageDimensions | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { lengthCm, breadthCm, heightCm } = value as Record<string, unknown>;
  if (![lengthCm, breadthCm, heightCm].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 1 && n <= 200)) return null;
  return { lengthCm: lengthCm as number, breadthCm: breadthCm as number, heightCm: heightCm as number };
}

export interface PackedItem { quantity: number; weightGrams: number | null; dimensions: unknown }
export interface PackedShipment extends PackageDimensions { weightGrams: number }

/** Conservative stack of individually packed items, using their largest footprint. */
export function estimatePackedShipment(items: readonly PackedItem[]): PackedShipment | null {
  if (!items.length) return null;
  let weightGrams = 0, lengthCm = 0, breadthCm = 0, heightCm = 0;
  for (const item of items) {
    const size = readPackageDimensions(item.dimensions);
    if (!size || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.weightGrams === null || !Number.isSafeInteger(item.weightGrams) || item.weightGrams < 50 || item.weightGrams > 50_000) return null;
    weightGrams += item.weightGrams * item.quantity;
    lengthCm = Math.max(lengthCm, size.lengthCm);
    breadthCm = Math.max(breadthCm, size.breadthCm);
    heightCm += size.heightCm * item.quantity;
  }
  heightCm = Math.round(heightCm * 100) / 100;
  if (weightGrams > 50_000 || heightCm > 200) return null;
  return { weightGrams, lengthCm, breadthCm, heightCm };
}
