import { describe, expect, it } from "vitest";
import { vendorApplicationSchema } from "./vendor.schema";

const application = {
  businessName: "Example Boutique", businessType: "Sole proprietorship", description: "Thoughtfully made gifts for every occasion.",
  supportEmail: "test@example.com", supportPhone: "9876543210", pan: "ABCDE1234F",
  bankAccountName: "Example", bankAccountNumber: "123456789", bankIfsc: "ABCD0123456",
  warehouseLine1: "123 Example Street", warehouseCity: "Pune", warehouseState: "Maharashtra", warehousePincode: "411001", acceptTerms: true,
};

describe("vendor application tax and licence details", () => {
  it("accepts no GSTIN and validates any supplied GSTIN", () => {
    for (const gstin of [undefined, "", "   "]) {
      const result = vendorApplicationSchema.safeParse({ ...application, gstin, licenceStatus: "no" });
      expect(result.success && result.data.gstin).toBe(null);
    }
    const valid = vendorApplicationSchema.safeParse({ ...application, gstin: " 27abcde1234f1z5 ", licenceStatus: "no" });
    expect(valid.success && valid.data.gstin).toBe("27ABCDE1234F1Z5");
    expect(vendorApplicationSchema.safeParse({ ...application, gstin: "not-a-gstin", licenceStatus: "no" }).success).toBe(false);
  });
  it("requires a licence answer, and details when the vendor says yes", () => {
    expect(vendorApplicationSchema.safeParse(application).success).toBe(false);
    expect(vendorApplicationSchema.safeParse({ ...application, licenceStatus: "yes", licenceDetails: "  " }).success).toBe(false);
    expect(vendorApplicationSchema.safeParse({ ...application, licenceStatus: "yes", licenceDetails: "Food licence: 123" }).success).toBe(true);
    expect(vendorApplicationSchema.safeParse({ ...application, licenceStatus: "unsure" }).success).toBe(true);
    expect(vendorApplicationSchema.safeParse({ ...application, licenceStatus: "no" }).success).toBe(true);
    expect(vendorApplicationSchema.safeParse({ ...application, licenceStatus: "yes", licenceDetails: "x".repeat(1001) }).success).toBe(false);
  });
  it("flags missing licence details even before later application fields are filled", () => {
    const result = vendorApplicationSchema.safeParse({ licenceStatus: "yes", licenceDetails: "" });
    expect(!result.success && result.error.issues.some((issue) => issue.path[0] === "licenceDetails")).toBe(true);
  });
});
