import { z } from "zod";

export const MEMBERSHIP_SETTINGS_KEY = "membership_program";
export const membershipSettingsSchema = z.object({
  annualPricePaise: z.number().int().min(100).max(100_000_000),
  visible: z.boolean(),
  purchasesEnabled: z.boolean(),
  benefitDescriptions: z.array(z.string().trim().min(1).max(180)).max(8),
});
export type MembershipSettings = z.infer<typeof membershipSettingsSchema>;
export const DEFAULT_MEMBERSHIP_SETTINGS: MembershipSettings = { annualPricePaise: 9900, visible: true, purchasesEnabled: true, benefitDescriptions: [] };

export function parseMembershipSettings(value: unknown): MembershipSettings {
  const result = membershipSettingsSchema.safeParse(value);
  return result.success ? result.data : DEFAULT_MEMBERSHIP_SETTINGS;
}
