import { priceFromGross } from "@/lib/vendor/vendor-price-tax";

export type InputCreditScenario = "unknown" | "full" | "none";

/** A per-unit planning estimate, not a GST return or a confirmation of ITC eligibility. */
export function pricingTaxEstimate(cost: number, vendorRate: number | null, sale: number, customerRate: number, scenario: InputCreditScenario) {
  const vendor = vendorRate === null ? null : priceFromGross(cost, vendorRate);
  const customer = priceFromGross(sale, customerRate);
  const credit = scenario === "none" ? 0 : scenario === "full" ? vendor?.tax ?? null : null;
  const round = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;
  return {
    vendor,
    customer,
    grossDifference: round(sale - cost),
    inputCredit: credit,
    marginBeforeOtherCosts: credit === null ? null : round(sale - cost - customer.tax + credit),
    gstDifference: credit === null ? null : round(customer.tax - credit),
  };
}
