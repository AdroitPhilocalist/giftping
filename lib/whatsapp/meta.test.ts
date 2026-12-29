import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { sendWhatsAppOtp, sendWhatsAppReminder, whatsappConfigured } from "./meta";

const saved = { ...process.env };
describe("WhatsApp Cloud API", () => {
  beforeEach(() => { process.env = { ...saved, WHATSAPP_ENABLED: "true", WHATSAPP_ACCESS_TOKEN: "token", WHATSAPP_PHONE_NUMBER_ID: "12345", WHATSAPP_APP_SECRET: "secret", WHATSAPP_VERIFY_TOKEN: "verify", WHATSAPP_OTP_SECRET: "x".repeat(32), WHATSAPP_OTP_TEMPLATE: "verify_code", WHATSAPP_REMINDER_TEMPLATE: "diary_reminder", WHATSAPP_GRAPH_VERSION: "v22.0" }; });
  afterEach(() => { process.env = saved; vi.unstubAllGlobals(); });
  it("never sends when the feature is disabled or incomplete", async () => {
    process.env.WHATSAPP_ENABLED = "false";
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect(whatsappConfigured()).toBe(false);
    expect(await sendWhatsAppOtp("+919999999999", "123456")).toMatchObject({ ok: false });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("sends the verification code as an authentication template", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] }), { status: 200 })); vi.stubGlobal("fetch", fetch);
    expect(await sendWhatsAppOtp("+919999999999", "123456")).toEqual({ ok: true, id: "wamid.1" });
    const payload = JSON.parse(fetch.mock.calls[0][1].body);
    expect(payload.to).toBe("919999999999");
    expect(payload.template.name).toBe("verify_code");
    expect(payload.template.components[0].parameters[0].text).toBe("123456");
  });
  it("treats a network failure as ambiguous, to avoid duplicate reminders", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(await sendWhatsAppReminder("+919999999999", "A birthday", "in 7 days")).toEqual({ ok: false, ambiguous: true });
  });
});
