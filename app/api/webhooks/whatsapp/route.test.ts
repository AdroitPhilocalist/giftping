import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ rpc: m.rpc }) }));
import { GET, POST } from "./route";
const old = { ...process.env };
describe("WhatsApp webhook", () => {
  beforeEach(() => { process.env.WHATSAPP_APP_SECRET = "meta-secret"; process.env.WHATSAPP_VERIFY_TOKEN = "verify-me"; m.rpc.mockReset().mockResolvedValue({ error: null }); });
  afterEach(() => { process.env = { ...old }; });
  it("validates the verification token", () => {
    expect(GET(new Request("https://example.test?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc")).status).toBe(200);
    expect(GET(new Request("https://example.test?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=abc")).status).toBe(403);
  });
  it("withdraws consent on signed STOP messages and rejects forged requests", async () => {
    const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from: "919999999999", text: { body: "STOP" } }] } }] }] });
    const signature = "sha256=" + createHmac("sha256", "meta-secret").update(body).digest("hex");
    expect((await POST(new Request("https://example.test", { method: "POST", body, headers: { "x-hub-signature-256": signature } }))).status).toBe(200);
    expect(m.rpc).toHaveBeenCalledWith("withdraw_whatsapp_by_phone", { p_phone: "+919999999999" });
    m.rpc.mockClear();
    expect((await POST(new Request("https://example.test", { method: "POST", body, headers: { "x-hub-signature-256": "sha256=" + "0".repeat(64) } }))).status).toBe(403);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("honours a STOP button title even when its internal ID is different", async () => {
    const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from: "919999999999", interactive: { button_reply: { id: "button_1", title: "STOP" } } }] } }] }] });
    const signature = "sha256=" + createHmac("sha256", "meta-secret").update(body).digest("hex");
    expect((await POST(new Request("https://example.test", { method: "POST", body, headers: { "x-hub-signature-256": signature } }))).status).toBe(200);
    expect(m.rpc).toHaveBeenCalledWith("withdraw_whatsapp_by_phone", { p_phone: "+919999999999" });
  });
});
