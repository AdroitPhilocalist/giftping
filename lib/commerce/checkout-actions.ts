"use server";

import { createAdminClient } from "@/lib/db/admin";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkoutRateLimit, checkRateLimit, deliveryRateLimit } from "@/lib/auth/rate-limit";
import { getRequestIp } from "@/lib/auth/request-ip";
import { getServerUser } from "@/lib/auth/session";
import { loadCheckoutSnapshot, persistOrder, quoteFor, type ExpressSelection, type CheckoutDiscountChoice } from "@/lib/commerce/checkout";
import { lookupCoupon } from "@/lib/commerce/coupons";
import { checkDelivery, unserviceableMessage, type VendorDelivery } from "@/lib/commerce/delivery";
import { computeQuote } from "@/lib/commerce/totals";
import { liveDeliveryEnabled, quoteLiveDelivery } from "@/lib/commerce/live-delivery";
import type { CheckoutSnapshot } from "@/lib/commerce/checkout";
import type { Json } from "@/lib/db/types";
import { createClient } from "@/lib/db/server";
import { couponCodeSchema, placeOrderSchema, type PlaceOrderInput } from "@/lib/validation/checkout.schema";
import { gameEnabled, memberGameState } from "@/lib/membership/game-server";
import { diaryEntitlementMode } from "@/lib/diary/access";
import { giftScoreCoupon } from "@/lib/gifting-score/service";

const TOO_MANY = "You're doing that a little fast — please wait a moment.";

async function liveQuotes(snapshot: CheckoutSnapshot, pincode: string, choice: CheckoutDiscountChoice = "standard", reward?: 5 | 10 | 15) {
  const baseQuote = quoteFor(snapshot, false, undefined, choice, reward);
  const netByKey = new Map(baseQuote.lines.map((line) => [line.key, line.net]));
  return quoteLiveDelivery(snapshot.lines.map((line) => ({ vendorId: line.vendorId, vendorName: line.vendorName, quantity: line.quantity, weightGrams: line.weightGrams, dimensions: line.dimensions, net: netByKey.get(line.key) ?? 0 })), pincode, snapshot.settings);
}

async function resolveGameChoice(userId: string, snapshot: CheckoutSnapshot, choice: CheckoutDiscountChoice) {
  if (choice === "coupon" && !snapshot.coupon) return { error: "Apply a coupon first." } as const;
  if (choice === "score" && !giftScoreCoupon(snapshot.giftPingScore)) return { error: "Your GiftPing Score reward is unavailable." } as const;
  if (choice !== "game") return { reward: undefined, gameId: null } as const;
  try {
    const state = await memberGameState(userId);
    if (!state?.session?.reward_percent) return { error: "Play the member game and finish it to use a reward." } as const;
    return { reward: state.session.reward_percent, gameId: state.session.id } as const;
  } catch { return { error: "The member reward is temporarily unavailable." } as const; }
}

export async function checkLiveDeliveryAction(addressId: string, discountChoice: CheckoutDiscountChoice = "standard") {
  const user = await getServerUser();
  if (!user || !liveDeliveryEnabled()) return { ok: false as const, error: "Delivery quotes are unavailable." };
  if (!(await checkRateLimit(deliveryRateLimit, await getRequestIp())).success) return { ok: false as const, error: TOO_MANY };
  if (!z.string().uuid().safeParse(addressId).success) return { ok: false as const, error: "Invalid address." };
  const client = await createClient();
  const { data: address } = await client.from("addresses").select("pincode").eq("id", addressId).eq("user_id", user.id).maybeSingle();
  if (!address) return { ok: false as const, error: "Address not found." };
  const snapshot = await loadCheckoutSnapshot(user.id);
  if (!snapshot || snapshot.issues.length || snapshot.couponLookupError) return { ok: false as const, error: "Please review your cart before checking delivery." };
  if (!["standard", "game", "coupon", "score"].includes(discountChoice)) return { ok: false as const, error: "Invalid discount choice." };
  const choice = await resolveGameChoice(user.id, snapshot, discountChoice);
  if ("error" in choice) return { ok: false as const, error: choice.error };
  if (!liveDeliveryEnabled(snapshot.settings.liveCourierCheckout)) return { ok: false as const, error: "Delivery options changed. Please refresh checkout." };
  const result = await liveQuotes(snapshot, address.pincode, discountChoice, choice.reward);
  if (!result.ok) return result;
  return { ok: true as const, vendors: result.vendors.map((v) => ({ vendorId: v.vendorId, vendorName: v.vendorName, cheapest: { courierId: v.cheapest.courierId, customerChargePaise: v.cheapest.customerChargePaise, deliveryDays: v.cheapest.deliveryDays }, fastest: v.fastest ? { courierId: v.fastest.courierId, customerChargePaise: v.fastest.customerChargePaise, deliveryDays: v.fastest.deliveryDays } : null })) };
}

async function limited() {
  return !(await checkRateLimit(checkoutRateLimit, await getRequestIp())).success;
}

export interface CheckoutActionResult {
  error?: string;
  message?: string;
  orderId?: string;
}

export async function applyCouponAction(rawCode: string): Promise<CheckoutActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in to apply a coupon." };
  if (await limited()) return { error: TOO_MANY };

  const parsed = couponCodeSchema.safeParse(rawCode);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a valid coupon code." };

  const found = await lookupCoupon(parsed.data, user.id);
  if (!found.ok) return { error: found.error };

  // Dry-run it against the real cart so scope / minimum-order problems are reported now, not at payment.
  const snapshot = await loadCheckoutSnapshot(user.id);
  if (!snapshot) return { error: "Your cart is empty." };
  const preview = computeQuote({ lines: snapshot.lines, coupon: found.coupon, giftWrap: false, settings: snapshot.settings });
  if (preview.couponError) return { error: preview.couponError };

  const client = await createClient();
  const { error } = await client.from("cart").update({ coupon_code: found.coupon.code }).eq("id", snapshot.cartId);
  if (error) return { error: "Couldn't apply that coupon. Please try again." };

  revalidatePath("/checkout");
  return { message: `Coupon ${found.coupon.code} applied — you save ₹${preview.discount}.` };
}

export async function removeCouponAction(): Promise<CheckoutActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in first." };
  const client = await createClient();
  const { error } = await client.from("cart").update({ coupon_code: null }).eq("user_id", user.id);
  if (error) return { error: "Couldn't remove the coupon. Please try again." };
  revalidatePath("/checkout");
  return {};
}

export async function placeOrderAction(raw: PlaceOrderInput): Promise<CheckoutActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in to place your order." };
  if (await limited()) return { error: TOO_MANY };

  const parsed = placeOrderSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your details." };
  const input = parsed.data;

  const client = await createClient();
  const { data: address } = await client
    .from("addresses")
    .select("label, recipient_name, phone, address_line1, address_line2, landmark, city, state, pincode, country")
    .eq("id", input.addressId)
    .eq("user_id", user.id) // RLS also lets admins read any address; an order may only ship to the buyer's own
    .maybeSingle();
  if (!address) return { error: "Choose a delivery address." };

  const snapshot = await loadCheckoutSnapshot(user.id);
  if (!snapshot) return { error: "Your cart is empty." };
  if (snapshot.issues.length > 0) return { error: `${snapshot.issues[0]} Please review your cart.` };
  if (snapshot.couponLookupError) return { error: `${snapshot.couponLookupError} Remove the coupon to continue.` };
  const choice = await resolveGameChoice(user.id, snapshot, input.discountChoice);
  if ("error" in choice) return { error: choice.error };
  const mode = gameEnabled() ? await diaryEntitlementMode() : null;
  if (gameEnabled() && !mode) return { error: "Member rewards are temporarily unavailable. Please try again later." };
  const memberGame = mode ? { mode, gameId: choice.gameId, useGame: input.discountChoice === "game" } : undefined;
  const useCoupon = input.discountChoice === "standard" || input.discountChoice === "coupon";

  if (liveDeliveryEnabled(snapshot.settings.liveCourierCheckout)) {
    const reviewedQuote = quoteFor(snapshot, input.giftWrap, undefined, input.discountChoice, choice.reward);
    if (!input.reviewedItems || input.reviewedItems.subtotalPaise !== Math.round(reviewedQuote.subtotal * 100) || input.reviewedItems.discountPaise !== Math.round(reviewedQuote.discount * 100)) return { error: "Your cart prices changed. Please refresh checkout and review the updated total." };
    const live = await liveQuotes(snapshot, address.pincode, input.discountChoice, choice.reward);
    if (!live.ok) return { error: live.error };
    const selections = input.liveDeliverySelections;
    if (!selections || selections.length !== live.vendors.length || new Set(selections.map((s) => s.vendorId)).size !== selections.length) return { error: "Please review delivery options again." };
    const deliverySpeed: Record<string, Json> = {};
    const perVendor: Record<string, number> = {};
    for (const vendor of live.vendors) {
      const requested = selections.find((s) => s.vendorId === vendor.vendorId);
      const selected = requested?.speed === "fastest" ? vendor.fastest : vendor.cheapest;
      if (!requested || !selected || selected.courierId !== requested.courierId || selected.customerChargePaise !== requested.customerChargePaise || selected.deliveryDays !== requested.deliveryDays) return { error: "Delivery options changed. Please refresh checkout and review the new prices before continuing." };
      perVendor[vendor.vendorId] = selected.customerChargePaise / 100;
      deliverySpeed[vendor.vendorId] = { speed: requested.speed, courierId: selected.courierId, etdDays: selected.deliveryDays, courierRatePaise: selected.courierRatePaise, bufferPaise: Math.round(snapshot.settings.deliveryQuoteBuffer * 100), customerChargePaise: selected.customerChargePaise, package: vendor.package } as unknown as Json;
    }
    const quote = quoteFor(snapshot, input.giftWrap, undefined, input.discountChoice, choice.reward);
    if (quote.couponError) return { error: `${quote.couponError} Remove the coupon to continue.` };
    quote.deliveryByVendor = perVendor;
    quote.delivery = Math.round(Object.values(perVendor).reduce((a, b) => a + b, 0) * 100) / 100;
    quote.total = Math.round((quote.subtotal - quote.discount + quote.delivery + quote.giftWrap) * 100) / 100;
    const outcome = await persistOrder({ userId: user.id, snapshot, quote, address, giftWrap: input.giftWrap, giftMessage: input.giftMessage, idempotencyKey: input.idempotencyKey, liveDeliverySpeed: deliverySpeed, memberGame, useCoupon });
    if (!outcome.ok) return { error: outcome.error };
    if (input.giftWrap && input.wrapStyle) await createAdminClient().from("orders").update({ gift_wrap_style: input.wrapStyle }).eq("id", outcome.orderId).eq("customer_id", user.id);
    revalidatePath("/", "layout");
    return { orderId: outcome.orderId };
  }

  if (input.liveDeliverySelections) return { error: "Delivery options changed. Please refresh checkout and review the new prices before continuing." };

  // Server-side, authoritative: a definite "no courier serves this pincode" blocks the order (unknown = allowed).
  const deliveryResults = await checkDelivery(snapshot.lines, address.pincode);
  const blocked = unserviceableMessage(deliveryResults, address.pincode);
  if (blocked) return { error: blocked };

  // Never trust which vendors the client claims have an Express option — only a vendor this FRESH check confirms
  // genuinely has one is honoured; everything else silently falls back to Standard rather than erroring.
  const expressEligible = new Map(deliveryResults.filter((d) => d.expressEtdDays !== null).map((d) => [d.vendorId, d]));
  const expressSelections = new Map<string, ExpressSelection>();
  for (const vendorId of input.expressVendorIds) {
    const eligible = expressEligible.get(vendorId);
    if (eligible) expressSelections.set(vendorId, { courierId: eligible.expressCourierId, etdDays: eligible.expressEtdDays });
  }

  const quote = quoteFor(snapshot, input.giftWrap, new Set(expressSelections.keys()), input.discountChoice, choice.reward);
  if (quote.couponError) return { error: `${quote.couponError} Remove the coupon to continue.` };

  const outcome = await persistOrder({
    userId: user.id,
    snapshot,
    quote,
    address,
    giftWrap: input.giftWrap,
    giftMessage: input.giftMessage,
    idempotencyKey: input.idempotencyKey,
    expressSelections,
    memberGame,
    useCoupon,
  });
  if (!outcome.ok) return { error: outcome.error };

  // The wrap colourway is cosmetic (the fee is flat), so it's written after the atomic order insert; a failure here must not lose the order.
  if (input.giftWrap && input.wrapStyle) {
    const { error } = await createAdminClient().from("orders").update({ gift_wrap_style: input.wrapStyle }).eq("id", outcome.orderId).eq("customer_id", user.id);
    if (error) console.error("gift_wrap_style not saved", error.message);
  }

  revalidatePath("/", "layout");
  return { orderId: outcome.orderId };
}

export type DeliveryCheckResult = { ok: true; vendors: VendorDelivery[] } | { ok: false; error: string };

/** Per-vendor serviceability + ETA for one of the shopper's saved addresses (shown on the checkout page). */
export async function checkDeliveryAction(addressId: string): Promise<DeliveryCheckResult> {
  const user = await getServerUser();
  if (!user) return { ok: false, error: "Please sign in." };
  if (!(await checkRateLimit(deliveryRateLimit, await getRequestIp())).success) return { ok: false, error: TOO_MANY };
  if (!z.string().uuid().safeParse(addressId).success) return { ok: false, error: "Invalid address." };

  const client = await createClient();
  const { data: address } = await client.from("addresses").select("pincode").eq("id", addressId).eq("user_id", user.id).maybeSingle();
  if (!address) return { ok: false, error: "Address not found." };

  const snapshot = await loadCheckoutSnapshot(user.id);
  if (!snapshot) return { ok: true, vendors: [] };
  return { ok: true, vendors: await checkDelivery(snapshot.lines, address.pincode) };
}
