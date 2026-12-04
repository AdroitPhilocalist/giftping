import { describe, expect, it } from "vitest";
import { pricingTaxEstimate } from "./pricing-tax-estimate";

describe("admin pricing GST estimate", () => {
  it("calculates the registered vendor example without treating the difference as final profit", () => {
    const result = pricingTaxEstimate(110, 10, 150, 10, "full");
    expect(result.vendor).toEqual({ net: 100, tax: 10, gross: 110 });
    expect(result.customer).toEqual({ net: 136.36, tax: 13.64, gross: 150 });
    expect(result).toMatchObject({ inputCredit: 10, gstDifference: 3.64, grossDifference: 40, marginBeforeOtherCosts: 36.36 });
  });
  it("calculates without vendor input credit, including loss-making prices", () => {
    const result = pricingTaxEstimate(100, null, 150, 10, "none");
    expect(result).toMatchObject({ vendor: null, inputCredit: 0, gstDifference: 13.64, grossDifference: 50, marginBeforeOtherCosts: 36.36 });
    expect(pricingTaxEstimate(110, 10, 99, 10, "none").marginBeforeOtherCosts).toBe(-20);
  });
  it("does not invent a credit when eligibility or vendor rate is unknown", () => {
    expect(pricingTaxEstimate(110, 10, 150, 10, "unknown").marginBeforeOtherCosts).toBeNull();
    expect(pricingTaxEstimate(110, null, 150, 10, "full").inputCredit).toBeNull();
  });
});
