import Link from "next/link";
import { RobinDeliveryPreview } from "@/components/shop/RobinDeliveryPreview";

export const metadata = { title: "Robin’s Secret Delivery — GiftPing", robots: { index: false, follow: false } };

export default function RobinPreviewPage() {
  return <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6"><Link href="/membership" className="mb-6 inline-flex text-sm font-medium text-brand-primary hover:underline">← Back to membership</Link><RobinDeliveryPreview /><p className="mt-4 text-center text-xs leading-6 text-brand-muted">This is a visual preview. The example reward is not applied to an order.</p></main>;
}
