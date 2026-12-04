import { describe, expect, it } from "vitest";
import { productCsvCell } from "./product-export";

describe("product export safety", () => {
  it("neutralises formulas in vendor-controlled text, including whitespace", () => {
    expect(productCsvCell("=HYPERLINK()" )).toBe("'=HYPERLINK()");
    expect(productCsvCell("  =1+1")).toBe("'  =1+1");
    expect(productCsvCell("+CMD")).toBe("'+CMD");
    expect(productCsvCell("Candle, large")).toBe('"Candle, large"');
  });
  it("keeps monetary values numeric for spreadsheets", () => {
    expect(productCsvCell(599)).toBe("599.00");
  });
});
