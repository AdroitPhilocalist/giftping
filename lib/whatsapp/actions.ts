"use server";

import { createHmac, randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getServerUser } from "@/lib/auth/session";
import { diaryAccess } from "@/lib/diary/access";
import { createAdminClient } from "@/lib/db/admin";
import { sendWhatsAppOtp, whatsappConfigured } from "./meta";

function normalizePhone(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 32 || !/^[+\d\s()-]+$/.test(value)) return null;
  const digits = value.replace(/[\s()-]/g, "");
  const normalized = /^\d{10}$/.test(digits) ? `+91${digits}` : digits;
  return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
}
function digest(userId: string, phone: string, code: string) {
  return createHmac("sha256", process.env.WHATSAPP_OTP_SECRET!).update(`${userId}:${phone}:${code}`).digest("hex");
}
function ready() { return whatsappConfigured() && (process.env.WHATSAPP_OTP_SECRET?.length ?? 0) >= 32; }

export async function requestWhatsAppCode(rawPhone: string): Promise<{ error?: string; sent?: boolean }> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in." };
  if (await diaryAccess(user.id) !== "active") return { error: "An active membership is required." };
  if (!ready()) return { error: "WhatsApp verification is not available yet." };
  const phone = normalizePhone(rawPhone);
  if (!phone) return { error: "Enter a valid WhatsApp number with its country code." };
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const db = createAdminClient();
  const request = await db.rpc("start_whatsapp_verification", { p_user_id: user.id, p_phone: phone, p_digest: digest(user.id, phone, code) });
  if (request.error) return { error: request.error.message.includes("VERIFICATION_RATE_LIMIT") ? "Too many requests. Please try again later." : "Couldn't start verification. Please try again later." };
  const result = await sendWhatsAppOtp(phone, code);
  if (!result.ok) return { error: result.ambiguous ? "We couldn't confirm delivery. If a code arrives, you can still enter it; otherwise try again later." : "Couldn't send the code. Please try again later." };
  return { sent: true };
}

export async function verifyWhatsAppCode(rawCode: string): Promise<{ error?: string; verified?: boolean }> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in." };
  if (await diaryAccess(user.id) !== "active") return { error: "An active membership is required." };
  if (!ready() || !/^\d{6}$/.test(rawCode)) return { error: "Enter the six-digit code." };
  const db = createAdminClient();
  const request = await db.from("whatsapp_verification_requests").select("phone").eq("user_id", user.id).is("consumed_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (request.error || !request.data) return { error: "Request a new verification code." };
  const result = await db.rpc("verify_whatsapp_code", { p_user_id: user.id, p_digest: digest(user.id, request.data.phone, rawCode) });
  if (result.error || !result.data) return { error: "Code is invalid or expired. Please try again or request a new one." };
  revalidatePath("/account/notifications");
  return { verified: true };
}

export async function setWhatsAppDiaryConsent(enabled: boolean): Promise<{ error?: string }> {
  const user = await getServerUser();
  if (!user) return { error: "Please sign in." };
  if (typeof enabled !== "boolean") return { error: "Invalid choice." };
  // Withdrawal remains available even after membership expires or provider configuration is removed.
  if (enabled && await diaryAccess(user.id) !== "active") return { error: "An active membership is required." };
  if (enabled && !ready()) return { error: "WhatsApp reminders are not available yet." };
  const result = await createAdminClient().rpc("set_whatsapp_diary_consent", { p_user_id: user.id, p_enabled: enabled });
  if (result.error || !result.data) return { error: "Verify your WhatsApp number first." };
  revalidatePath("/account/notifications");
  return {};
}
