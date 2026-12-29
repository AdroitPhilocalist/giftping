import { describe, expect, it } from "vitest";
import { metricExplanation } from "./explanations";

describe("financial explanations", () => {
  it("distinguishes dashboard GMV from booked sales and profit", () => {
    expect(metricExplanation("Sales (GMV)")?.description).toMatch(/cancelled or refunded order statuses are excluded/i);
    expect(metricExplanation("Booked order value")?.description).toMatch(/later cancelled or refunded/i);
    expect(metricExplanation("Gross product margin")?.description).toMatch(/not final profit/i);
  });
  it("distinguishes money ready for payment from money still in the balance", () => {
    expect(metricExplanation("Payable now")?.description).toMatch(/open return|hold period/i);
    expect(metricExplanation("Estimated remaining")?.description).toMatch(/not all ready to pay now/i);
    expect(metricExplanation("Paid to vendors")?.description).toMatch(/bank records/i);
  });
  it("does not offer an empty dialog for an unrecognised label", () => {
    expect(metricExplanation("unrecognised")).toBeNull();
  });
});
