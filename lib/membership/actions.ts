"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getServerUser } from "@/lib/auth/session";
import { checkRateLimit, paymentRateLimit } from "@/lib/auth/rate-limit";
import { getRequestIp } from "@/lib/auth/request-ip";
import { createAdminClient } from "@/lib/db/admin";
import { cancelMembershipSubscription, createMembershipPlan, createMembershipSubscription, fetchMembershipSubscription, razorpayCredentials, RazorpayError } from "@/lib/integrations/razorpay";
import { getMembershipSettings } from "./server";
import { verifySubscriptionSignature } from "@/lib/integrations/razorpay-signature";
import { diaryEntitlementMode } from "@/lib/diary/access";

function mode(key: string): "test" | "live" | null { return key.startsWith("rzp_test_") ? "test" : key.startsWith("rzp_live_") ? "live" : null; }

export async function startMembershipAction(reviewedPricePaise: number): Promise<{ error?: string; keyId?: string; subscriptionId?: string; name?: string; email?: string }> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in to join." };
  if (!(await checkRateLimit(paymentRateLimit, await getRequestIp())).success) return { error: "Please wait before trying again." };
  if (!z.number().int().positive().safeParse(reviewedPricePaise).success) return { error: "Please review the membership price." };
  const settings = await getMembershipSettings();
  if (!settings.purchasesEnabled || process.env.MEMBERSHIP_CHECKOUT_ENABLED !== "true") return { error: "Membership checkout is not available yet." };
  if (reviewedPricePaise !== settings.annualPricePaise) return { error: "The membership price changed. Refresh and review the new price." };
  const creds = razorpayCredentials();
  const providerMode = creds && mode(creds.keyId);
  if (!creds || !providerMode || !process.env.RAZORPAY_WEBHOOK_SECRET) return { error: "Membership payments are not configured. Please contact GiftPing." };
  if (await diaryEntitlementMode() !== providerMode) return { error: "Membership is temporarily unavailable. Please try again later." };
  const db = createAdminClient();
  const paidPeriod = await db.from("membership_subscriptions").select("id").eq("user_id", user.id).eq("provider_mode", providerMode).gt("current_period_end", new Date().toISOString()).limit(1).maybeSingle();
  if (paidPeriod.error) return { error: "Membership is temporarily unavailable." };
  if (paidPeriod.data) return { error: "You already have a paid membership. Please check your membership page." };
  const existing = await db.from("membership_subscriptions").select("status,provider_subscription_id,current_period_end,price_paise").eq("user_id", user.id).eq("provider_mode", providerMode).in("status", ["creating", "created", "authenticated", "active", "pending", "halted", "cancel_scheduled"]).maybeSingle();
  if (existing.error) return { error: "Membership is temporarily unavailable." };
  if (existing.data) {
    if (existing.data.status === "created" && existing.data.provider_subscription_id && existing.data.price_paise === reviewedPricePaise) return { keyId: creds.keyId, subscriptionId: existing.data.provider_subscription_id, name: user.fullName, email: user.email };
    return { error: "You already have a membership or a subscription in progress. Please check your membership page or contact GiftPing." };
  }
  let { data: plan, error: planError } = await db.from("membership_plan_versions").select("provider_plan_id").eq("provider_mode", providerMode).eq("price_paise", settings.annualPricePaise).maybeSingle();
  if (planError) return { error: "Membership is temporarily unavailable." };
  if (!plan) {
    try {
      const created = await createMembershipPlan(settings.annualPricePaise);
      if (!created.id?.startsWith("plan_")) throw new Error("Invalid plan response");
      const saved = await db.from("membership_plan_versions").upsert({ provider_mode: providerMode, price_paise: settings.annualPricePaise, provider_plan_id: created.id }, { onConflict: "provider_mode,price_paise", ignoreDuplicates: true });
      if (saved.error) throw saved.error;
      const fetched = await db.from("membership_plan_versions").select("provider_plan_id").eq("provider_mode", providerMode).eq("price_paise", settings.annualPricePaise).single();
      plan = fetched.data; planError = fetched.error;
    } catch (error) { console.error("Membership plan setup failed", error); return { error: "Couldn't start membership checkout. Please try again later." }; }
  }
  if (planError || !plan) return { error: "Couldn't prepare the membership plan." };
  const reservation = await db.from("membership_subscriptions").insert({ user_id: user.id, provider_mode: providerMode, provider_plan_id: plan.provider_plan_id, price_paise: settings.annualPricePaise, status: "creating" }).select("id").single();
  if (reservation.error || !reservation.data) return { error: "A membership request is already in progress. Please refresh your account page." };
  try {
    const created = await createMembershipSubscription(plan.provider_plan_id, reservation.data.id);
    if (!created.id?.startsWith("sub_")) throw new Error("Invalid subscription response");
    const stored = await db.from("membership_subscriptions").update({ provider_subscription_id: created.id, status: "created" }).eq("id", reservation.data.id).eq("status", "creating").select("id").maybeSingle();
    if (stored.error || !stored.data) throw new Error("Subscription could not be saved");
    return { keyId: creds.keyId, subscriptionId: created.id, name: user.fullName, email: user.email };
  } catch (error) {
    // A timeout is ambiguous; do not create another subscription until an admin investigates.
    if (error instanceof RazorpayError && error.status >= 400 && error.status < 500) await db.from("membership_subscriptions").update({ status: "failed" }).eq("id", reservation.data.id).eq("status", "creating");
    console.error("Membership subscription creation failed", error);
    return { error: "Couldn't start membership checkout. Please contact GiftPing if the issue persists." };
  }
}

export async function cancelMembershipAction(): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in." };
  if (!(await checkRateLimit(paymentRateLimit, await getRequestIp())).success) return { error: "Please wait before trying again." };
  const creds = razorpayCredentials();
  const providerMode = creds && mode(creds.keyId);
  if (!providerMode) return { error: "Membership payments are not configured." };
  const db = createAdminClient();
  const { data, error } = await db.from("membership_subscriptions").select("id,provider_subscription_id,status").eq("user_id", user.id).eq("provider_mode", providerMode).in("status", ["created", "authenticated", "active", "pending", "halted", "cancel_scheduled"]).maybeSingle();
  if (error || !data?.provider_subscription_id) return { error: "No cancellable subscription found. Contact GiftPing for help." };
  if (data.status === "cancel_scheduled") return {};
  try {
    const current = await fetchMembershipSubscription(data.provider_subscription_id);
    if (current.id !== data.provider_subscription_id) throw new Error("Subscription mismatch");
    const atCycleEnd = ["active", "pending", "halted"].includes(current.status) && typeof current.current_end === "number" && current.current_end * 1000 > Date.now();
    if (current.status !== "cancelled") await cancelMembershipSubscription(data.provider_subscription_id, atCycleEnd);
    const result = await db.from("membership_subscriptions").update({ status: atCycleEnd && current.status !== "cancelled" ? "cancel_scheduled" : "cancelled", cancel_at_period_end: true }).eq("id", data.id).eq("user_id", user.id).neq("status", "cancelled");
    if (result.error) throw result.error;
    revalidatePath("/account/membership");
    return {};
  } catch (error) { console.error("Membership cancellation failed", error); return { error: "Couldn't confirm cancellation. Please contact GiftPing before your next renewal." }; }
}

export async function confirmMembershipCallback(raw: { subscriptionId: string; paymentId: string; signature: string }): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in to check your membership." };
  if (!(await checkRateLimit(paymentRateLimit, await getRequestIp())).success) return { error: "Please wait before trying again." };
  const parsed = z.object({ subscriptionId: z.string().regex(/^sub_[A-Za-z0-9]+$/), paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/), signature: z.string().regex(/^[a-fA-F0-9]{64}$/) }).safeParse(raw);
  if (!parsed.success) return { error: "Could not verify the payment response." };
  const creds = razorpayCredentials();
  if (!creds) return { error: "Membership payments are unavailable." };
  const { data, error } = await createAdminClient().from("membership_subscriptions").select("provider_subscription_id").eq("provider_subscription_id", parsed.data.subscriptionId).eq("user_id", user.id).maybeSingle();
  if (error || !data?.provider_subscription_id || !verifySubscriptionSignature({ subscriptionId: data.provider_subscription_id, paymentId: parsed.data.paymentId, signature: parsed.data.signature, keySecret: creds.keySecret })) return { error: "Could not verify the payment response. Please contact GiftPing if you were charged." };
  // A valid callback proves authenticity, not capture; the signed subscription.charged webhook grants access.
  const marked = await createAdminClient().from("membership_subscriptions").update({ status: "authenticated" }).eq("provider_subscription_id", data.provider_subscription_id).eq("user_id", user.id).eq("status", "created");
  if (marked.error) return { error: "Payment is being confirmed. Please check your membership page shortly." };
  revalidatePath("/account/membership");
  return {};
}
