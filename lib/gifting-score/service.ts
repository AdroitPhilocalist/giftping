import "server-only";

import { createAdminClient } from "@/lib/db/admin";
import { computeGiftingScore } from "@/lib/diary/gifting-score";
import { localDateIn } from "@/lib/diary/recurrence";
import { buildDiaryView, type DiaryContactRow, type DiaryEventRow, type DiaryGiftRow } from "@/lib/diary/view";

export interface GiftScoreTier {
  id: string;
  minScore: number;
  discountPercent: number;
  maxDiscountAmount: number;
  isActive: boolean;
}

export interface GiftPingScore {
  score: number;
  label: "Starting out" | "Thoughtful giver" | "GiftPing regular" | "GiftPing icon";
  breakdown: GiftScoreBreakdown[];
  nextBestAction: string;
  tier: GiftScoreTier | null;
}

export interface GiftScoreBreakdown {
  key: string;
  label: string;
  points: number;
  max: number;
  /** One plain-English sentence explaining this exact total. */
  summary: string;
  /** The individual rules and this user's own progress through each one. */
  rules: { label: string; earned: number; max: number; detail: string }[];
  improve: string;
}

const since = () => new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/**
 * A score intentionally rewards outcomes and preparation, never visits, clicks or
 * repeated edits. Most activity is measured over the trailing 12 months, so a high
 * score is maintained by ongoing care rather than a one-time burst.
 */
export async function getGiftPingScore(userId: string): Promise<GiftPingScore> {
  const db = createAdminClient();
  const yearAgo = since();
  const [userResult, addressResult, contactsResult, eventsResult, ordersResult, giftsResult, reviewsResult, wishlistResult, tiersResult] = await Promise.all([
    db.from("users").select("full_name, phone, phone_verified, date_of_birth, timezone").eq("id", userId).maybeSingle(),
    db.from("addresses").select("id", { count: "exact", head: true }).eq("user_id", userId),
    db.from("diary_contacts").select("id, name, relationship, interests, gift_preferences, notes, budget_max, is_favorite, tagline, photo_url", { count: "exact" }).eq("user_id", userId),
    db.from("diary_events").select("id, contact_id, event_type, title, event_date, is_recurring, reminder_days, is_active, notes, created_at").eq("user_id", userId),
    db.from("orders").select("id, placed_at", { count: "exact" }).eq("customer_id", userId).in("status", ["payment_verified", "confirmed", "processing", "partially_shipped", "shipped", "partially_delivered", "delivered"]).gte("placed_at", yearAgo),
    db.from("gift_history").select("id, contact_id, gift_name, product_id, event_type, amount, gifted_at, notes", { count: "exact" }).eq("user_id", userId).gte("gifted_at", yearAgo),
    db.from("reviews").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_verified_purchase", true).gte("created_at", yearAgo),
    db.from("wishlists").select("id", { count: "exact", head: true }).eq("user_id", userId),
    db.from("gift_score_tiers").select("id, min_score, discount_percent, max_discount_amount, is_active").eq("is_active", true).order("min_score", { ascending: true }),
  ]);

  const user = userResult.data;
  const contacts = contactsResult.data ?? [];
  const events = eventsResult.data ?? [];
  const contactCount = contactsResult.count ?? contacts.length;
  const activeEvents = events.filter((event) => event.is_active);
  const eventContacts = new Set(activeEvents.map((event) => event.contact_id)).size;
  const interests = contacts.filter((contact) => contact.interests.length > 0).length;
  const orderCount = ordersResult.count ?? (ordersResult.data ?? []).length;
  const giftCount = giftsResult.count ?? (giftsResult.data ?? []).length;
  const months = new Set([...(ordersResult.data ?? []).map((o) => o.placed_at?.slice(0, 7)), ...(giftsResult.data ?? []).map((g) => g.gifted_at.slice(0, 7))].filter(Boolean)).size;
  const diaryScore = computeGiftingScore(buildDiaryView({
    contacts: contacts as DiaryContactRow[],
    events: events as DiaryEventRow[],
    gifts: (giftsResult.data ?? []) as DiaryGiftRow[],
    today: localDateIn(user?.timezone ?? "Asia/Kolkata"),
  }).scoreInput);
  const diaryReadiness = diaryScore.score;

  // 15 account readiness, 20 recipient preparation, 15 diary readiness, 25 fulfilled
  // gifting, 10 useful follow-through and 15 sustained months. The top tier needs consistent activity in
  // every area; simply spending or creating many records cannot reach it alone.
  const profile = (user?.full_name?.trim() ? 4 : 0) + (user?.phone_verified ? 5 : 0) + ((addressResult.count ?? 0) > 0 ? 6 : 0);
  const people = Math.round(10 * (contactCount === 0 ? 0 : interests / contactCount)) + Math.round(10 * (contactCount === 0 ? 0 : eventContacts / contactCount));
  const diary = Math.round((diaryReadiness / 100) * 15);
  const gifting = clamp(orderCount * 3, 15) + clamp(giftCount * 2, 10);
  const followThrough = clamp(reviewsResult.count ?? 0, 4) * 2 + clamp(Math.floor((wishlistResult.count ?? 0) / 3), 2);
  const consistency = clamp(months * 2, 15);
  const namePoints = user?.full_name?.trim() ? 4 : 0;
  const phonePoints = user?.phone_verified ? 5 : 0;
  const addressPoints = (addressResult.count ?? 0) > 0 ? 6 : 0;
  const interestPoints = Math.round(10 * (contactCount === 0 ? 0 : interests / contactCount));
  const occasionPoints = Math.round(10 * (contactCount === 0 ? 0 : eventContacts / contactCount));
  const orderPoints = clamp(orderCount * 3, 15);
  const giftPoints = clamp(giftCount * 2, 10);
  const reviewCount = reviewsResult.count ?? 0;
  const reviewPoints = clamp(reviewCount, 4) * 2;
  const wishlistCount = wishlistResult.count ?? 0;
  const wishlistPoints = clamp(Math.floor(wishlistCount / 3), 2);
  const consistencyPoints = clamp(months * 2, 15);
  const breakdown: GiftScoreBreakdown[] = [
    {
      key: "profile", label: "Ready to send", points: profile, max: 15,
      summary: `${profile} points from the details that make an order ready to place.`,
      rules: [
        { label: "Name on your account", earned: namePoints, max: 4, detail: namePoints ? "Complete — +4 points." : "Add your name — worth 4 points." },
        { label: "Verified phone", earned: phonePoints, max: 5, detail: phonePoints ? "Verified — +5 points." : "Verify your phone — worth 5 points." },
        { label: "Saved delivery address", earned: addressPoints, max: 6, detail: addressPoints ? "You have a saved address — +6 points." : "Save a delivery address — worth 6 points." },
      ],
      improve: !phonePoints ? "Verify your phone." : !addressPoints ? "Save a delivery address." : "This section is complete.",
    },
    {
      key: "people", label: "People remembered", points: people, max: 20,
      summary: `${people} points from ${interests}/${contactCount} people with interests and ${eventContacts}/${contactCount} with an active occasion.`,
      rules: [
        { label: "Interests saved", earned: interestPoints, max: 10, detail: `${interests} of ${contactCount} people have at least one interest. This earns a proportional share of 10 points.` },
        { label: "Important dates saved", earned: occasionPoints, max: 10, detail: `${eventContacts} of ${contactCount} people have at least one active occasion. This earns a proportional share of 10 points.` },
      ],
      improve: contactCount === 0 ? "Add someone to your diary." : interests < contactCount ? "Add interests for the people who are missing them." : eventContacts < contactCount ? "Add an active birthday or occasion for each person." : "This section is complete.",
    },
    {
      key: "diary", label: "Diary readiness", points: diary, max: 15,
      summary: `Your diary readiness is ${diaryReadiness}/100, which converts to ${diary}/15 GiftPing Score points.`,
      rules: diaryScore.breakdown.map((item) => ({
        label: item.label,
        earned: item.points,
        max: item.max,
        detail: `${item.points}/${item.max} diary-readiness points.`,
      })),
      improve: diaryScore.nextBestAction,
    },
    {
      key: "gifting", label: "Gifts followed through", points: gifting, max: 25,
      summary: `${gifting} points from completed orders and gifts logged in the last 12 months.`,
      rules: [
        { label: "Eligible completed orders", earned: orderPoints, max: 15, detail: `${orderCount} eligible order${orderCount === 1 ? "" : "s"} in the last 12 months × 3 points, capped at 15.` },
        { label: "Gifts logged in your diary", earned: giftPoints, max: 10, detail: `${giftCount} gift${giftCount === 1 ? "" : "s"} logged in the last 12 months × 2 points, capped at 10.` },
      ],
      improve: orderPoints < 15 ? "Complete a genuine gift order." : giftPoints < 10 ? "Log gifts you have genuinely given in your diary." : "This section is complete for now.",
    },
    {
      key: "followThrough", label: "Helpful participation", points: followThrough, max: 10,
      summary: `${followThrough} points from verified reviews and a deliberately small wishlist contribution.`,
      rules: [
        { label: "Verified product reviews", earned: reviewPoints, max: 8, detail: `${reviewCount} verified review${reviewCount === 1 ? "" : "s"}; each of the first four earns 2 points.` },
        { label: "Thoughtful wishlist", earned: wishlistPoints, max: 2, detail: `${wishlistCount} saved item${wishlistCount === 1 ? "" : "s"}; every three saved items earn 1 point, capped at 2.` },
      ],
      improve: reviewPoints < 8 ? "Write a useful review after a verified purchase." : wishlistPoints < 2 ? "Save products you genuinely want to return to." : "This section is complete for now.",
    },
    {
      key: "consistency", label: "Care over time", points: consistency, max: 15,
      summary: `${consistency} points because you had meaningful gifting activity in ${months} distinct month${months === 1 ? "" : "s"} in the last year.`,
      rules: [
        { label: "Active gifting months", earned: consistencyPoints, max: 15, detail: `${months} distinct months with an eligible order or logged gift × 2 points, capped at 15.` },
      ],
      improve: consistencyPoints < 15 ? "Keep your genuine gifting activity spread across more months." : "This section is complete for now.",
    },
  ];
  const score = breakdown.reduce((total, item) => total + item.points, 0);
  const tiers: GiftScoreTier[] = (tiersResult.data ?? []).map((tier) => ({ id: tier.id, minScore: tier.min_score, discountPercent: Number(tier.discount_percent), maxDiscountAmount: Number(tier.max_discount_amount), isActive: tier.is_active }));
  const tier = [...tiers].reverse().find((item) => score >= item.minScore) ?? null;
  const nextBestAction = !user?.phone_verified ? "Verify your phone to make your account ready for reliable gifting."
    : (addressResult.count ?? 0) === 0 ? "Save a delivery address so your next gift is ready to send."
      : contactCount === 0 ? "Add someone important to your diary and save a date you never want to miss."
        : eventContacts < contactCount ? "Add a birthday or occasion for everyone in your diary."
          : interests < contactCount ? "Add a few interests to make every suggestion more personal."
            : months < 6 ? "Keep showing up across the year — steady thoughtfulness builds the strongest score."
              : "You are building a genuinely thoughtful gifting record. Keep it meaningful.";

  return { score, label: score >= 85 ? "GiftPing icon" : score >= 65 ? "GiftPing regular" : score >= 40 ? "Thoughtful giver" : "Starting out", breakdown, nextBestAction, tier };
}

export function giftScoreCoupon(score: GiftPingScore) {
  if (!score.tier) return null;
  return { id: `gift-score-${score.tier.id}`, code: `GIFTPING ${score.tier.minScore}+`, discountType: "percentage" as const, discountValue: score.tier.discountPercent, minOrderAmount: 0, maxDiscountAmount: score.tier.maxDiscountAmount, vendorId: null, categoryId: null };
}
