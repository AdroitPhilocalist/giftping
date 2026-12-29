import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const url = new URL(request.url);
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!expected || url.searchParams.get("hub.mode") !== "subscribe" || url.searchParams.get("hub.verify_token") !== expected) return new Response("Forbidden", { status: 403 });
  return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
}

export async function POST(request: Request) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  if (!secret || !/^sha256=[0-9a-f]{64}$/i.test(signature)) return new Response("Forbidden", { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > 1_000_000) return new Response("Too large", { status: 413 });
  const body = await request.text();
  if (Buffer.byteLength(body) > 1_000_000) return new Response("Too large", { status: 413 });
  const received = Buffer.from(signature.slice(7), "hex");
  const expected = createHmac("sha256", secret).update(body).digest();
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return new Response("Forbidden", { status: 403 });
  let payload: { entry?: { changes?: { value?: { messages?: { from?: unknown; text?: { body?: unknown }; button?: { text?: unknown }; interactive?: { button_reply?: { id?: unknown; title?: unknown } } }[] } }[] }[] };
  try { payload = JSON.parse(body); } catch { return new Response("Invalid payload", { status: 400 }); }
  const numbers = new Set<string>();
  for (const entry of payload.entry ?? []) for (const change of entry.changes ?? []) for (const msg of change.value?.messages ?? []) {
    const choices = [msg.text?.body, msg.button?.text, msg.interactive?.button_reply?.id, msg.interactive?.button_reply?.title];
    if (typeof msg.from === "string" && /^[1-9]\d{7,14}$/.test(msg.from) && choices.some(text => typeof text === "string" && /^(stop|unsubscribe|opt out|opt-out)$/i.test(text.trim()))) numbers.add(`+${msg.from}`);
  }
  for (const phone of numbers) {
    const { error } = await createAdminClient().rpc("withdraw_whatsapp_by_phone", { p_phone: phone });
    if (error) return new Response("Retry", { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
