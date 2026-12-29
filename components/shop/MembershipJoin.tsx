"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmMembershipCallback, startMembershipAction } from "@/lib/membership/actions";
import { formatCurrency } from "@/lib/utils/format";

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`) ?? document.createElement("script");
    script.addEventListener("load", () => resolve(true), { once: true });
    script.addEventListener("error", () => resolve(false), { once: true });
    if (!script.isConnected) { script.src = SCRIPT; script.async = true; document.body.appendChild(script); }
  });
}

export function MembershipJoin({ pricePaise }: { pricePaise: number }) {
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  function join() {
    if (!consent) return;
    startTransition(async () => {
      setMessage("");
      const result = await startMembershipAction(pricePaise);
      if (result.error || !result.keyId || !result.subscriptionId) { setMessage(result.error ?? "Could not start checkout."); return; }
      if (!(await loadCheckout()) || !window.Razorpay) { setMessage("Could not load Razorpay. Please try again."); return; }
      const checkout = new window.Razorpay({
        key: result.keyId, subscription_id: result.subscriptionId, name: "GiftPing", description: "Annual GiftPing Membership", prefill: { name: result.name, email: result.email },
        handler: async (response: { razorpay_subscription_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setMessage("Confirming your payment. Your membership becomes active after payment confirmation.");
          const confirmation = await confirmMembershipCallback({ subscriptionId: response.razorpay_subscription_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature });
          if (confirmation.error) setMessage(confirmation.error);
          else router.push("/account/membership?payment=confirming");
        },
        modal: { ondismiss: () => setMessage("Checkout closed. If you were charged, check your membership page before trying again.") },
      });
      checkout.on("payment.failed", (result) => setMessage(result.error?.description ?? "Payment failed. Please try again."));
      checkout.open();
    });
  }
  return <div className="mt-7 space-y-4"><label className="flex items-start gap-2 text-xs leading-5 text-brand-muted"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" /><span>I agree to pay {formatCurrency(pricePaise / 100)} now and authorize automatic annual renewal at this price, for up to 30 annual charges, unless I cancel. Your membership includes the gifting diary; more benefits are being prepared.</span></label><button type="button" disabled={!consent || pending} onClick={join} className="rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-brand-on-primary disabled:opacity-50">{pending ? "Opening secure checkout…" : `Join for ${formatCurrency(pricePaise / 100)} / year`}</button>{message && <p role="status" className="text-xs text-brand-dark">{message}</p>}</div>;
}
