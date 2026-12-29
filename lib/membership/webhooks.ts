import "server-only";
import { createAdminClient } from "@/lib/db/admin";

/** Subscription events are processed independently of product-order payments. */
export async function processMembershipWebhook(event: unknown): Promise<string | null> {
  if (!event || typeof event !== "object") return null;
  const body = event as { event?: unknown; created_at?: unknown; payload?: { subscription?: { entity?: { id?: unknown; plan_id?: unknown; current_start?: unknown; current_end?: unknown } }; payment?: { entity?: { id?: unknown; amount?: unknown; currency?: unknown; status?: unknown } } } };
  if (typeof body.event !== "string" || !body.event.startsWith("subscription.")) return null;
  const subscription = body.payload?.subscription?.entity;
  if (typeof subscription?.id !== "string") return "ignored:malformed_subscription";
  const db = createAdminClient();
  const { data: known, error } = await db.from("membership_subscriptions").select("id").eq("provider_subscription_id", subscription.id).maybeSingle();
  if (error) throw error;
  if (!known) return "ignored:unknown_subscription";
  if (["subscription.cancelled", "subscription.pending", "subscription.halted", "subscription.completed"].includes(body.event)) {
    if (typeof body.created_at !== "number" || !Number.isFinite(new Date(body.created_at * 1000).getTime())) throw new Error("Invalid membership event time");
    const lifecycle = await db.rpc("record_membership_lifecycle", { p_provider_subscription_id: subscription.id, p_status: body.event.slice("subscription.".length), p_event_at: new Date(body.created_at * 1000).toISOString() });
    if (lifecycle.error) throw lifecycle.error;
    return `membership_${lifecycle.data}`;
  }
  if (body.event !== "subscription.charged") return "membership_event_ignored";
  const payment = body.payload?.payment?.entity;
  if (typeof subscription.plan_id !== "string" || typeof subscription.current_start !== "number" || typeof subscription.current_end !== "number" || typeof body.created_at !== "number" || typeof payment?.id !== "string" || typeof payment.amount !== "number" || payment.status !== "captured" || payment.currency !== "INR") throw new Error("Malformed or uncaptured membership payment event");
  const start = new Date(subscription.current_start * 1000);
  const end = new Date(subscription.current_end * 1000);
  const eventTime = new Date(body.created_at * 1000);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || !Number.isFinite(eventTime.getTime()) || !Number.isSafeInteger(payment.amount) || payment.amount <= 0) throw new Error("Invalid membership payment details");
  const result = await db.rpc("record_membership_charge", { p_provider_subscription_id: subscription.id, p_provider_plan_id: subscription.plan_id, p_provider_payment_id: payment.id, p_amount_paise: payment.amount, p_period_start: start.toISOString(), p_period_end: end.toISOString(), p_event_at: eventTime.toISOString() });
  if (result.error) throw result.error;
  return `membership_${result.data}`;
}
