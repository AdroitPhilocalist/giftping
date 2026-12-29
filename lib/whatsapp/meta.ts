import "server-only";

type Component = { type: "body"; parameters: { type: "text"; text: string }[] } | { type: "button"; sub_type: "url"; index: string; parameters: { type: "text"; text: string }[] };
type MetaResult = { ok: true; id: string } | { ok: false; ambiguous: boolean };

/** A deployment must explicitly enable WhatsApp after provider and webhook setup. */
export function whatsappConfigured() {
  return process.env.WHATSAPP_ENABLED === "true" && Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_OTP_TEMPLATE && process.env.WHATSAPP_REMINDER_TEMPLATE && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_OTP_SECRET && process.env.WHATSAPP_GRAPH_VERSION);
}

export async function sendWhatsAppTemplate(args: { phone: string; name: string; language: string; components: Component[] }): Promise<MetaResult> {
  if (!whatsappConfigured()) return { ok: false, ambiguous: false };
  const version = process.env.WHATSAPP_GRAPH_VERSION!;
  const sender = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  if (!/^v\d+\.\d+$/.test(version) || !/^\d+$/.test(sender)) return { ok: false, ambiguous: false };
  try {
    const response = await fetch(`https://graph.facebook.com/${version}/${sender}/messages`, {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: args.phone.replace(/^\+/, ""), type: "template", template: { name: args.name, language: { code: args.language }, components: args.components } }),
    });
    const body = await response.json().catch(() => null) as { messages?: { id?: string }[] } | null;
    if (response.ok && body?.messages?.[0]?.id) return { ok: true, id: body.messages[0].id };
    // A server error or malformed success can mean Meta accepted the message: never retry it blindly.
    return { ok: false, ambiguous: response.ok || response.status >= 500 };
  } catch { return { ok: false, ambiguous: true }; }
}

export function sendWhatsAppOtp(phone: string, code: string) {
  return sendWhatsAppTemplate({ phone, name: process.env.WHATSAPP_OTP_TEMPLATE!, language: process.env.WHATSAPP_LANGUAGE ?? "en", components: [
    { type: "body", parameters: [{ type: "text", text: code }] },
    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
  ] });
}

export function sendWhatsAppReminder(phone: string, label: string, when: string) {
  return sendWhatsAppTemplate({ phone, name: process.env.WHATSAPP_REMINDER_TEMPLATE!, language: process.env.WHATSAPP_LANGUAGE ?? "en", components: [
    { type: "body", parameters: [{ type: "text", text: label }, { type: "text", text: when }] },
  ] });
}
