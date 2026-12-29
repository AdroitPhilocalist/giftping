import { describe, expect, it } from "vitest";
import { estimatePackedShipment, readPackageDimensions } from "./package-dimensions";

describe("packed shipment estimates", () => {
  it("uses the packed item dimensions and stacks quantities", () => {
    expect(estimatePackedShipment([{ quantity: 2, weightGrams: 500, dimensions: { lengthCm: 20, breadthCm: 15, heightCm: 5 } }, { quantity: 1, weightGrams: 300, dimensions: { lengthCm: 10, breadthCm: 18, heightCm: 2 } }])).toEqual({ weightGrams: 1300, lengthCm: 20, breadthCm: 18, heightCm: 12 });
  });
  it("does not invent measurements or accept unsafe parcels", () => {
    expect(readPackageDimensions({ lengthCm: "20", breadthCm: 10, heightCm: 5 })).toBeNull();
    expect(estimatePackedShipment([{ quantity: 1, weightGrams: null, dimensions: { lengthCm: 20, breadthCm: 15, heightCm: 5 } }])).toBeNull();
    expect(estimatePackedShipment([{ quantity: 50, weightGrams: 100, dimensions: { lengthCm: 20, breadthCm: 15, heightCm: 5 } }])).toBeNull();
  });
});
