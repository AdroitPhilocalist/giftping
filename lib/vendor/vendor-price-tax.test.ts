import { describe, expect, it } from "vitest";
import { parsePriceInput, priceFromGross, priceFromNet } from "./vendor-price-tax";

describe("vendor price GST calculator", () => {
  it("calculates forward and backwards with paise rounding", () => {
    expect(priceFromNet(100, 5)).toEqual({ net: 100, tax: 5, gross: 105 });
    expect(priceFromNet(200, 10)).toEqual({ net: 200, tax: 20, gross: 220 });
    expect(priceFromGross(105, 5)).toEqual({ net: 100, tax: 5, gross: 105 });
    expect(priceFromGross(100, 18)).toEqual({ net: 84.75, tax: 15.25, gross: 100 });
    expect(priceFromGross(12.34, 0)).toEqual({ net: 12.34, tax: 0, gross: 12.34 });
    expect(priceFromNet(0.05, 5)).toEqual({ net: 0.05, tax: 0, gross: 0.05 });
  });
  it("does not treat missing or malformed input as zero", () => {
    for (const x of ["", " ", "-1", "3.141", "1e3", undefined]) expect(parsePriceInput(x)).toBeNull();
    expect(parsePriceInput("0")).toBe(0);
    expect(parsePriceInput("18.25")).toBe(18.25);
  });
});
