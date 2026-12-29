import { z } from "zod";

const amount = z.string().trim().regex(/^\d{1,7}(?:\.\d{1,2})?$/, "Enter an amount with up to two decimal places.").transform(Number).pipe(z.number().min(0).max(1_000_000));

export const deliverySettingsSchema = z.object({
  freeDeliveryThreshold: amount,
  deliveryQuoteBuffer: amount,
  deliveryCharge: amount,
  expressSurcharge: amount,
  liveCourierCheckout: z.boolean(),
});

export type DeliverySettingsInput = z.input<typeof deliverySettingsSchema>;
