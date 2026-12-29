import { describe, expect, it } from "vitest";
import { DEFAULT_MEMBERSHIP_SETTINGS, membershipSettingsSchema, parseMembershipSettings } from "./settings";

describe("membership settings", () => {
  it("defaults to ₹99 annually with no invented benefits", () => {
    expect(parseMembershipSettings(null)).toEqual(DEFAULT_MEMBERSHIP_SETTINGS);
    expect(DEFAULT_MEMBERSHIP_SETTINGS.annualPricePaise).toBe(9900);
    expect(DEFAULT_MEMBERSHIP_SETTINGS.benefitDescriptions).toEqual([]);
  });
  it("rejects zero prices and oversized benefit descriptions", () => {
    expect(membershipSettingsSchema.safeParse({ ...DEFAULT_MEMBERSHIP_SETTINGS, annualPricePaise: 0 }).success).toBe(false);
    expect(membershipSettingsSchema.safeParse({ ...DEFAULT_MEMBERSHIP_SETTINGS, benefitDescriptions: ["x".repeat(181)] }).success).toBe(false);
  });
});
