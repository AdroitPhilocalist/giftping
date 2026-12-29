import { LegalPage } from "@/components/pages/LegalPage";
import { getCommerceSettings } from "@/lib/commerce/settings";
import { liveDeliveryEnabled } from "@/lib/commerce/live-delivery";
import { getReturnWindowDays } from "@/lib/commerce/returns";
import { formatCurrency } from "@/lib/utils/format";

export const metadata = { title: "Refund Policy — GiftPing", description: "Cancellations, returns and refunds at GiftPing." };

export default async function RefundsPage() {
  const [days, settings] = await Promise.all([getReturnWindowDays(), getCommerceSettings()]);
  return (
    <LegalPage
      eyebrow="Peace of mind"
      title="Refund Policy"
      intro="If a gift isn’t right, we want to put it right. Here is exactly how cancellations, returns and refunds work."
      updated="28 November 2026"
      sections={[
        { heading: "Before it ships", body: ["If you change your mind before your order has been dispatched, contact us and we will cancel it. Anything you paid is refunded to the way you paid."] },
        { heading: "Returns after delivery", body: [days > 0 ? `You can ask for a return within ${days} days of delivery, from the order page in your account. Choose the item and the reason, and we will review it.` : "Returns are considered case by case; contact us from the order page in your account."]  },
        { heading: "How refunds work", body: [{ list: [
          "Refunds go back to the original payment method, usually within 5–7 working days after we approve them.",
          "For new orders, an approved return covers all units on the selected item line and the full amount paid for that line after any coupon discount. Other items in the order are unaffected.",
          "Delivery and gift-wrap charges are returned when a whole order is cancelled before it ships. A return after delivery refunds the item itself.",
        ] }] },
        { heading: "Damaged or wrong items", body: ["If something arrives damaged, defective or not as described, request a return within the return window and tell us what went wrong. We review every request and refund the item when it is approved."] },
        { heading: "Delivery charges", body: [liveDeliveryEnabled(settings.liveCourierCheckout) ? `Delivery is calculated at checkout for each boutique and is free when that boutique’s items total over ${formatCurrency(settings.freeDeliveryThreshold)} after discounts. Optional gift wrapping is ${formatCurrency(settings.giftWrapCharge)}.` : `Delivery is ${formatCurrency(settings.deliveryCharge)} per boutique, and free when that boutique’s items total over ${formatCurrency(settings.freeDeliveryThreshold)} after discounts. Optional gift wrapping is ${formatCurrency(settings.giftWrapCharge)}.`] },
        { heading: "If a payment goes wrong", body: ["If you were charged but your order wasn’t confirmed, or an item sold out while you were paying, the money is returned automatically. If you don’t see it within 7 working days, contact us with your order number."] },
      ]}
    />
  );
}
