import { DeliverySettings } from "@/components/admin/DeliverySettings";
import { requireRole } from "@/lib/auth/session";
import { getCommerceSettings } from "@/lib/commerce/settings";
import { liveDeliveryEnabled } from "@/lib/commerce/live-delivery";
import { isShiprocketConfigured } from "@/lib/integrations/shiprocket";

export const metadata = { title: "Delivery — GiftPing Admin" };

export default async function DeliveryPage() {
  await requireRole("admin");
  const settings = await getCommerceSettings();
  return <DeliverySettings initial={{ freeDeliveryThreshold: settings.freeDeliveryThreshold, deliveryQuoteBuffer: settings.deliveryQuoteBuffer, deliveryCharge: settings.deliveryCharge, expressSurcharge: settings.expressSurcharge, liveCourierCheckout: settings.liveCourierCheckout }} liveQuotes={liveDeliveryEnabled(settings.liveCourierCheckout)} liveQuotesAvailable={liveDeliveryEnabled()} shiprocketConfigured={isShiprocketConfigured()} />;
}
