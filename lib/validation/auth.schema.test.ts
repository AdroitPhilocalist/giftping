import { describe, expect, it } from "vitest";
import { signUpSchema } from "./auth.schema";

const account = { fullName: "Asha Nair", email: "asha@example.com", password: "password123" };

describe("registration phone number", () => {
  it("requires a valid Indian mobile number", () => {
    for (const phone of [undefined, "", "12345", "5876543210", "+1 9876543210"]) {
      expect(signUpSchema.safeParse({ ...account, phone }).success).toBe(false);
    }
  });

  it("stores accepted formats as ten digits", () => {
    for (const phone of ["9876543210", "+91 98765 43210", "098765-43210"]) {
      const result = signUpSchema.safeParse({ ...account, phone });
      expect(result.success && result.data.phone).toBe("9876543210");
    }
  });
});
