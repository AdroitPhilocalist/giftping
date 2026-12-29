"use server";

import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { deliverySettingsSchema, type DeliverySettingsInput } from "./delivery-settings-schema";

export async function saveDeliverySettings(input: DeliverySettingsInput): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return { error: "Admin access required." };
  const parsed = deliverySettingsSchema.safeParse(input);
  if (!parsed.success) return { error: "Enter valid amounts between ₹0 and ₹10,00,000, with at most two decimal places." };
  const values = parsed.data;
  const stamp = { updated_by: user.id };
  const { error } = await (await createClient()).from("platform_settings").upsert([
    { key: "free_delivery_threshold", value: values.freeDeliveryThreshold, description: "Free delivery above this post-discount subtotal per vendor (INR)", ...stamp },
    { key: "delivery_quote_buffer", value: values.deliveryQuoteBuffer, description: "Amount added to a paid live-courier quote per vendor shipment (INR)", ...stamp },
    { key: "delivery_charge", value: values.deliveryCharge, description: "Standard flat delivery charge per vendor shipment in fixed-price mode (INR)", ...stamp },
    { key: "express_delivery_surcharge", value: values.expressSurcharge, description: "Express surcharge per vendor shipment in fixed-price mode (INR)", ...stamp },
    { key: "live_courier_checkout", value: values.liveCourierCheckout, description: "Allow live courier quotes at checkout when enabled for the deployment", ...stamp },
  ], { onConflict: "key" });
  if (error) return { error: "Couldn't save delivery settings. Please try again." };
  revalidatePath("/", "layout");
  return {};
}
