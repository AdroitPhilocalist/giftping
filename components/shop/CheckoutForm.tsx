"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, Gift, Sparkles, Tag, X } from "lucide-react";
import { AddressBook } from "@/components/shop/AddressBook";
import { BuyAssurances } from "@/components/shop/BuyAssurances";
import { WrapPreview } from "@/components/shop/WrapPreview";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import { applyCouponAction, checkDeliveryAction, checkLiveDeliveryAction, placeOrderAction, removeCouponAction } from "@/lib/commerce/checkout-actions";
import type { VendorDelivery } from "@/lib/commerce/delivery";
import { DEFAULT_WRAP_STYLE, WRAP_STYLES, wrapStyleLabel, type WrapStyleId } from "@/lib/commerce/wrap-styles";
import { siteImage } from "@/lib/content/imagery";
import type { SavedAddress } from "@/lib/db/addresses";
import { formatCurrency } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { MemberGame } from "@/components/shop/MemberGame";
import type { GameSettings } from "@/lib/membership/game-settings";
import type { GameSession } from "@/lib/membership/game-server";
import type { CheckoutDiscountChoice } from "@/lib/commerce/checkout";

export interface CheckoutQuoteView {
  subtotal: number;
  discount: number;
  delivery: number;
  gstTotal: number;
  /** Total WITHOUT gift wrap — the wrap fee is added here when the box is ticked. */
  totalBeforeWrap: number;
  itemCount: number;
  couponCode: string | null;
  couponMessage: string | null;
  discountChoice: CheckoutDiscountChoice;
  discountLabel: string;
  scoreAvailable: boolean;
  giftScore: { score: number; percent: number; cap: number };
}

/**
 * The preview totals are computed on the server and passed in; the only client-side arithmetic is adding the
 * flat gift-wrap fee when it's ticked. The server recomputes everything again when the order is placed —
 * nothing on this screen is ever sent as a price.
 */
export function CheckoutForm({
  liveDeliveryEnabled,
  addresses,
  quote,
  giftWrapCharge,
  freeDeliveryThreshold,
  expressSurcharge,
  returnDays,
  idempotencyKey,
  blocked,
  itemsSlot,
  game,
}: {
  liveDeliveryEnabled: boolean;
  addresses: SavedAddress[];
  quote: CheckoutQuoteView;
  giftWrapCharge: number;
  freeDeliveryThreshold: number;
  expressSurcharge: number;
  returnDays: number;
  idempotencyKey: string;
  blocked: string | null;
  itemsSlot: ReactNode;
  game: { session: GameSession | null; settings: GameSettings } | null;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | undefined>(
    (addresses.find((a) => a.is_default) ?? addresses[0])?.id,
  );
  const [giftWrap, setGiftWrap] = useState(false);
  const [wrapStyle, setWrapStyle] = useState<WrapStyleId>(DEFAULT_WRAP_STYLE);
  const [giftMessage, setGiftMessage] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isCouponPending, startCouponTransition] = useTransition();
  const [isChoicePending, startChoiceTransition] = useTransition();
  const [requestedChoice, setRequestedChoice] = useState<CheckoutDiscountChoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  const [liveResult, setLiveResult] = useState<{ addressId: string; quoteKey: string; result: Awaited<ReturnType<typeof checkLiveDeliveryAction>> } | null>(null);
  const [deliveryResult, setDeliveryResult] = useState<{ addressId: string; vendors: VendorDelivery[] } | null>(null);
  // Paired with the address it belongs to so a change of address resets it during render (React's own
  // "adjust state when a prop changes" pattern) rather than via a separate reset-only effect: a different
  // address might not offer Express on the same vendors (or at all), so a stale selection must not silently
  // keep charging for an upgrade the new pincode never actually confirmed.
  const [expressState, setExpressState] = useState<{ addressId: string | undefined; vendors: Set<string> }>({ addressId: selectedId, vendors: new Set() });
  if (expressState.addressId !== selectedId) setExpressState({ addressId: selectedId, vendors: new Set() });
  const expressVendors = expressState.vendors;

  // Serviceability + ETA for the chosen address. The server re-checks when the order is placed; this is for feedback.
  useEffect(() => {
    if (!selectedId || liveDeliveryEnabled) return;
    let cancelled = false;
    void checkDeliveryAction(selectedId).then((result) => {
      if (!cancelled) setDeliveryResult({ addressId: selectedId, vendors: result.ok ? result.vendors : [] });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, liveDeliveryEnabled]);

  const quoteKey = `${quote.subtotal}:${quote.discount}:${quote.couponCode ?? ""}:${quote.discountChoice}:${quoteRefresh}`;
  useEffect(() => {
    if (!selectedId || !liveDeliveryEnabled) return;
    let cancelled = false;
    void checkLiveDeliveryAction(selectedId, quote.discountChoice).then((result) => { if (!cancelled) setLiveResult({ addressId: selectedId, quoteKey, result }); });
    return () => { cancelled = true; };
  }, [selectedId, quoteKey, liveDeliveryEnabled, quote.discountChoice]);
  const liveCurrent = liveResult && liveResult.addressId === selectedId && liveResult.quoteKey === quoteKey ? liveResult.result : null;
  const liveVendors = liveCurrent?.ok ? liveCurrent.vendors : [];
  const liveSelections = liveVendors.map((vendor) => {
    const fastest = expressVendors.has(vendor.vendorId) && vendor.fastest;
    const selected = fastest || vendor.cheapest;
    return { vendorId: vendor.vendorId, speed: fastest ? "fastest" as const : "cheapest" as const, ...selected };
  });
  const liveCharge = liveSelections.reduce((sum, selection) => sum + selection.customerChargePaise, 0) / 100;

  // A result only counts if it belongs to the address currently selected (otherwise we're still checking).
  const delivery = deliveryResult && deliveryResult.addressId === selectedId ? deliveryResult.vendors : [];
  const deliveryChecking = Boolean(selectedId) && deliveryResult?.addressId !== selectedId;

  const undeliverable = delivery.filter((d) => d.status === "unserviceable");
  // Only vendors we actually have something to say about (an unknown ETA renders nothing, not an empty bullet).
  const deliveryLines = delivery.flatMap((d) => {
    if (d.status === "unserviceable") return [{ key: d.vendorId, bad: true, text: `${d.vendorName} can't deliver to this pincode yet.`, express: null as typeof d | null }];
    if (d.status === "ok" && d.etdDays)
      return [{
        key: d.vendorId,
        bad: false,
        text: `${d.vendorName}: delivers in about ${d.etdDays} ${d.etdDays === 1 ? "day" : "days"} after dispatch.`,
        express: d.expressEtdDays !== null ? d : null,
      }];
    return [];
  });

  function toggleExpress(vendorId: string, on: boolean) {
    setExpressState((prev) => {
      const next = new Set(prev.vendors);
      if (on) next.add(vendorId);
      else next.delete(vendorId);
      return { addressId: prev.addressId, vendors: next };
    });
  }

  // Display-only arithmetic (same pattern as the gift-wrap fee above): the server recomputes everything
  // authoritatively from a fresh serviceability check when the order is actually placed.
  const total = liveDeliveryEnabled ? quote.subtotal - quote.discount + liveCharge + (giftWrap ? giftWrapCharge : 0) : quote.totalBeforeWrap + (giftWrap ? giftWrapCharge : 0) + expressVendors.size * expressSurcharge;
  const canPlace = !blocked && Boolean(selectedId) && !isPending && !isChoicePending && (liveDeliveryEnabled ? Boolean(liveCurrent?.ok && liveVendors.length) : undeliverable.length === 0);

  function chooseDiscount(choice: CheckoutDiscountChoice) {
    setRequestedChoice(choice);
    startChoiceTransition(() => router.replace(`/checkout?reward=${choice}`, { scroll: false }));
  }
  const visibleChoice = isChoicePending && requestedChoice ? requestedChoice : quote.discountChoice;

  function applyCoupon() {
    startCouponTransition(async () => {
      const result = await applyCouponAction(couponInput);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message ?? "Coupon applied.");
      setCouponInput("");
      chooseDiscount("coupon");
    });
  }

  function removeCoupon() {
    startCouponTransition(async () => {
      const result = await removeCouponAction();
      if (result.error) toast.error(result.error);
      else if (quote.discountChoice === "coupon") chooseDiscount(game?.session?.reward_percent ? "game" : "standard");
    });
  }

  function placeOrder() {
    if (!selectedId) return;
    setError(null);
    startTransition(async () => {
      const result = await placeOrderAction({
        addressId: selectedId,
        giftWrap,
        wrapStyle: giftWrap ? wrapStyle : undefined,
        giftMessage,
        idempotencyKey,
        discountChoice: quote.discountChoice,
        expressVendorIds: Array.from(expressVendors),
        ...(liveDeliveryEnabled ? { liveDeliverySelections: liveSelections, reviewedItems: { subtotalPaise: Math.round(quote.subtotal * 100), discountPaise: Math.round(quote.discount * 100) } } : {}),
      });
      if (result.error || !result.orderId) {
        setError(result.error ?? "We couldn't place your order. Please try again.");
        if (liveDeliveryEnabled && result.error?.includes("Delivery options changed")) setQuoteRefresh((n) => n + 1);
        return;
      }
      router.push(`/orders/${result.orderId}`);
    });
  }

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-8">
        <section aria-labelledby="delivery-heading">
          <h2 id="delivery-heading" className="flex items-center gap-3 font-heading text-2xl text-brand-dark">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-secondary font-sans text-sm font-semibold text-brand-on-secondary">1</span>Delivery address
          </h2>
          <div className="mt-3">
            <AddressBook addresses={addresses} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          {liveDeliveryEnabled && selectedId ? <div className="mt-4 space-y-3" aria-live="polite">
            {!liveCurrent ? <p className="text-sm text-brand-muted">Checking delivery options…</p> : !liveCurrent.ok ? <div role="alert" className="text-sm text-red-700">{liveCurrent.error} <button type="button" className="underline" onClick={() => setQuoteRefresh((n) => n + 1)}>Try again</button></div> : liveVendors.map((vendor) => <fieldset key={vendor.vendorId} className="rounded-xl border border-brand-dark/10 p-3 text-sm"><legend className="px-1 font-medium">{vendor.vendorName}</legend>{([ ["cheapest", vendor.cheapest], ["fastest", vendor.fastest] ] as const).map(([speed, option]) => option && <label key={speed} className="mt-2 flex cursor-pointer items-center gap-2"><input type="radio" name={`live-${vendor.vendorId}`} checked={speed === "fastest" ? expressVendors.has(vendor.vendorId) : !expressVendors.has(vendor.vendorId) || !vendor.fastest} onChange={() => toggleExpress(vendor.vendorId, speed === "fastest")} /><span>{speed === "cheapest" ? "Lowest cost" : "Fastest"} · {option.customerChargePaise === 0 ? "Free" : formatCurrency(option.customerChargePaise / 100)} · about {option.deliveryDays} {option.deliveryDays === 1 ? "day" : "days"} after dispatch</span></label>)}</fieldset>)}
          </div> : null}
          {!liveDeliveryEnabled && selectedId && (deliveryChecking || deliveryLines.length > 0) ? (
            <ul className="mt-3 space-y-2 text-sm" aria-live="polite">
              {deliveryChecking && deliveryLines.length === 0 ? <li className="text-brand-muted">Checking delivery…</li> : null}
              {deliveryLines.map((line) => (
                <li key={line.key} className={line.bad ? "font-medium text-red-700" : "text-brand-muted"}>
                  {line.text}
                  {line.express ? (
                    <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={`Delivery speed for ${line.express.vendorName}`}>
                      <label className={cn("flex cursor-pointer items-center gap-1.5 rounded-button border px-3 py-1.5 text-xs transition-colors duration-200", !expressVendors.has(line.express.vendorId) ? "border-brand-secondary bg-brand-accent/60 font-medium text-brand-dark" : "border-brand-dark/15 text-brand-muted hover:border-brand-dark/30")}>
                        <input type="radio" name={`speed-${line.express.vendorId}`} className="sr-only" checked={!expressVendors.has(line.express.vendorId)} onChange={() => toggleExpress(line.express!.vendorId, false)} />
                        Standard — {line.express.standardEtdDays ?? line.express.etdDays} {(line.express.standardEtdDays ?? line.express.etdDays) === 1 ? "day" : "days"}
                      </label>
                      <label className={cn("flex cursor-pointer items-center gap-1.5 rounded-button border px-3 py-1.5 text-xs transition-colors duration-200", expressVendors.has(line.express.vendorId) ? "border-brand-secondary bg-brand-accent/60 font-medium text-brand-dark" : "border-brand-dark/15 text-brand-muted hover:border-brand-dark/30")}>
                        <input type="radio" name={`speed-${line.express.vendorId}`} className="sr-only" checked={expressVendors.has(line.express.vendorId)} onChange={() => toggleExpress(line.express!.vendorId, true)} />
                        Express — {line.express.expressEtdDays} {line.express.expressEtdDays === 1 ? "day" : "days"} (+{formatCurrency(expressSurcharge)})
                      </label>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section aria-labelledby="gift-heading">
          <h2 id="gift-heading" className="flex items-center gap-3 font-heading text-2xl text-brand-dark">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-secondary font-sans text-sm font-semibold text-brand-on-secondary">2</span>Make it a gift
          </h2>
          <div className="gift-note-paper mt-4 space-y-5 rounded-card border border-brand-secondary/25 bg-brand-accent/40 p-5">
            <label className={`flex cursor-pointer items-start gap-3 rounded-button border bg-brand-surface p-4 text-sm transition-all duration-300 ${giftWrap ? "border-brand-secondary shadow-card" : "border-brand-dark/10 hover:border-brand-secondary/50"}`}>
              <input
                type="checkbox"
                checked={giftWrap}
                onChange={(e) => setGiftWrap(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand-primary"
              />
              <span>
                <span className="flex items-center gap-1 font-medium text-brand-dark">
                  <Gift className="h-4 w-4 text-brand-secondary-dark" /> Add gift wrapping
                  <span className="font-normal text-brand-muted">(+ {formatCurrency(giftWrapCharge)})</span>
                </span>
                <span className="text-brand-muted">Each vendor wraps their own items before dispatch.</span>
              </span>
            </label>
            {giftWrap ? (
              <fieldset className="rounded-button border border-brand-dark/10 bg-brand-surface p-4">
                <legend className="px-1 text-sm font-medium text-brand-dark">Choose your wrapping</legend>
                <div className="mt-2 grid grid-cols-5 gap-2 sm:gap-3">
                  {WRAP_STYLES.map((w) => {
                    const img = siteImage(w.imageKey);
                    const on = wrapStyle === w.id;
                    return (
                      <label key={w.id} className={cn("group relative flex cursor-pointer flex-col items-center gap-1 rounded-button border p-1.5 text-center transition-all duration-300", on ? "border-brand-secondary bg-brand-accent/60 shadow-card" : "border-transparent hover:border-brand-dark/15")}>
                        <input type="radio" name="wrapStyle" value={w.id} checked={on} onChange={() => setWrapStyle(w.id)} className="peer sr-only" />
                        <span className="relative block aspect-square w-full overflow-hidden rounded-button peer-focus-visible:ring-2 peer-focus-visible:ring-brand-secondary">
                          {img ? <Image src={img.src} alt="" fill sizes="96px" className="object-contain transition-transform duration-500 group-hover:scale-105" /> : <Gift className="m-auto h-full w-1/2 text-brand-secondary" aria-hidden="true" />}
                        </span>
                        <span className="text-xs leading-tight text-brand-dark/80 sm:text-xs">{w.label}</span>
                        {on ? <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand-secondary text-brand-on-secondary"><Check className="h-3 w-3" aria-hidden="true" /></span> : null}
                      </label>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-brand-muted">{WRAP_STYLES.find((w) => w.id === wrapStyle)?.detail}. The wrapping fee is the same for every style.</p>
                {/* The picked wrap with the card tucked in — the message below shows on it as it's typed, addressed to the chosen delivery address's first name. */}
                <WrapPreview className="mt-4" wrapStyle={wrapStyle} message={giftMessage} recipient={(addresses.find((a) => a.id === selectedId)?.recipient_name ?? "").trim().split(/\s+/)[0] ?? ""} />
              </fieldset>
            ) : null}
            <div>
              <div className="mb-1 flex items-end justify-between">
                <label htmlFor="giftMessage" className="text-sm font-medium text-brand-dark">
                  Gift message (optional)
                </label>
                <span className="text-xs text-brand-muted" aria-live="polite">{giftMessage.length}/250</span>
              </div>
              <Textarea
                id="giftMessage"
                maxLength={250}
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                placeholder="Printed on a card that goes in the parcel"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="items-heading">
          <h2 id="items-heading" className="flex items-center gap-3 font-heading text-2xl text-brand-dark">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-secondary font-sans text-sm font-semibold text-brand-on-secondary">3</span>Review items
          </h2>
          <div className="mt-3">{itemsSlot}</div>
        </section>
        {game && <MemberGame initial={game.session} settings={game.settings} onReward={() => chooseDiscount("game")} />}
      </div>

      <aside className="order-receipt h-fit space-y-4 rounded-card border border-brand-dark/[0.06] bg-brand-surface p-6 shadow-lift lg:sticky lg:top-32">
        <h2 className="font-heading text-xl text-brand-dark">Order summary</h2>

        {quote.couponCode ? (
          <div className="flex items-center justify-between rounded-button bg-brand-primary/5 px-3 py-2 text-sm">
            <span className="flex items-center gap-2 text-brand-primary">
              <Tag className="h-4 w-4" />
              <span className="font-medium">{quote.couponCode}</span>
            </span>
            <button type="button" onClick={removeCoupon} disabled={isCouponPending} aria-label="Remove coupon" className="text-brand-muted hover:text-red-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyCoupon();
            }}
            className="flex gap-2"
          >
            <Input
              aria-label="Coupon code"
              placeholder="Coupon code"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              maxLength={40}
              autoCapitalize="characters"
            />
            <Button type="submit" variant="secondary" size="sm" disabled={isCouponPending || couponInput.trim() === ""}>
              Apply
            </Button>
          </form>
        )}
        {quote.couponMessage ? <p className="text-xs font-medium text-red-700">{quote.couponMessage}</p> : null}
        {game?.session?.reward_percent && <fieldset className="space-y-2 rounded-xl border border-brand-secondary/25 bg-brand-accent/30 p-3 text-xs text-brand-dark"><legend className="px-1 font-semibold">Choose one reward</legend>
          <label className="flex items-center gap-2"><input type="radio" name="checkout-reward" checked={visibleChoice === "game"} disabled={isChoicePending} onChange={() => chooseDiscount("game")} />Member game reward · {game.session.reward_percent}% off products</label>
          {quote.couponCode && <label className="flex items-center gap-2"><input type="radio" name="checkout-reward" checked={visibleChoice === "coupon" || (visibleChoice === "standard" && Boolean(quote.couponCode))} disabled={isChoicePending} onChange={() => chooseDiscount("coupon")} />Coupon · {quote.couponCode}</label>}
          {quote.scoreAvailable && <label className="flex items-center gap-2"><input type="radio" name="checkout-reward" checked={visibleChoice === "score" || (visibleChoice === "standard" && !quote.couponCode)} disabled={isChoicePending} onChange={() => chooseDiscount("score")} />GiftPing Score reward</label>}
          {isChoicePending && <p role="status">Updating your total…</p>}
        </fieldset>}
        {quote.giftScore.percent > 0 ? (
          <div className="rounded-button border border-brand-secondary/25 bg-brand-accent/50 px-3 py-2.5 text-xs text-brand-dark">
            <p className="flex items-center gap-1.5 font-medium"><Sparkles className="h-3.5 w-3.5 text-brand-secondary-dark" /> GiftPing Score {quote.giftScore.score}: {quote.giftScore.percent}% is applied automatically</p>
            <p className="mt-0.5 text-brand-muted">Up to {formatCurrency(quote.giftScore.cap)}. Score rewards do not combine with a coupon.</p>
          </div>
        ) : (
          <p className="text-xs text-brand-muted">GiftPing Score: {quote.giftScore.score}/100. Build it through thoughtful gifting, not clicks.</p>
        )}

        <dl className="space-y-2 border-t border-brand-dark/10 pt-4 text-sm">
          <Row label={`Subtotal (${quote.itemCount} ${quote.itemCount === 1 ? "item" : "items"})`} value={formatCurrency(quote.subtotal)} />
          {quote.discount > 0 ? <Row label={quote.discountLabel} value={`− ${formatCurrency(quote.discount)}`} accent /> : null}
          <Row
            label="Delivery"
            value={(() => {
              const delivery = liveDeliveryEnabled ? liveCharge : quote.delivery + expressVendors.size * expressSurcharge;
              return liveDeliveryEnabled && !liveCurrent?.ok ? "Checking…" : delivery === 0 ? "Free" : formatCurrency(delivery);
            })()}
          />
          {giftWrap ? <Row label={`Gift wrapping · ${wrapStyleLabel(wrapStyle) ?? ""}`.replace(/ · $/, "")} value={formatCurrency(giftWrapCharge)} /> : null}
          <div className="flex justify-between border-t border-brand-dark/10 pt-3 font-heading text-lg text-brand-dark">
            <dt>Total</dt>
            <dd>{liveDeliveryEnabled && !liveCurrent?.ok ? "Checking…" : formatCurrency(total)}</dd>
          </div>
          <p className="text-xs text-brand-muted">Includes {formatCurrency(quote.gstTotal)} GST. Free delivery per vendor over {formatCurrency(freeDeliveryThreshold)} after discounts.</p>
        </dl>

        {blocked ? <p className="rounded-lg bg-red-50 p-3 text-xs text-red-800">{blocked}</p> : null}
        {error ? <p className="rounded-lg bg-red-50 p-3 text-xs text-red-800">{error}</p> : null}
        {!selectedId && !blocked ? <p className="text-xs text-brand-muted">Add a delivery address to continue.</p> : null}

        <Button size="lg" className="w-full" disabled={!canPlace} onClick={placeOrder}>
          {isPending ? "Placing your order…" : "Continue to payment"}
        </Button>
        <p className="text-center text-xs text-brand-muted">You won&apos;t be charged yet — you pay on the next step, and final amounts are confirmed by us.</p>
        <BuyAssurances returnDays={returnDays} />
      </aside>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-brand-muted">{label}</dt>
      <dd className={accent ? "font-medium text-brand-primary" : "text-brand-dark"}>{value}</dd>
    </div>
  );
}
