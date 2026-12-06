// The schedule remains the default for installations without a saved manual choice.
export const STOREFRONT_CHOICE_KEY = "storefront_theme_choice";
export const storefrontChoices = ["schedule", "native", "valentines"] as const;
export type StorefrontChoice = typeof storefrontChoices[number];

export function isStorefrontChoice(value: unknown): value is StorefrontChoice {
  return storefrontChoices.some((choice) => choice === value);
}
