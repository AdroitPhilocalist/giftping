import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ user: vi.fn(), access: vi.fn(), configured: vi.fn(), otp: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: m.user }));
vi.mock("@/lib/diary/access", () => ({ diaryAccess: m.access }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ rpc: m.rpc, from: m.from }) }));
vi.mock("./meta", () => ({ sendWhatsAppOtp: m.otp, whatsappConfigured: m.configured }));
import { requestWhatsAppCode, setWhatsAppDiaryConsent, verifyWhatsAppCode } from "./actions";

describe("WhatsApp customer controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.WHATSAPP_OTP_SECRET = "s".repeat(32);
    m.user.mockResolvedValue({ id: "user-1" });
    m.access.mockResolvedValue("active");
    m.configured.mockReturnValue(true);
    m.rpc.mockResolvedValue({ data: true, error: null });
    m.otp.mockResolvedValue({ ok: true });
    const q = { select: () => q, eq: () => q, is: () => q, order: () => q, limit: () => q, maybeSingle: async () => ({ data: { phone: "+919999999999" }, error: null }) };
    m.from.mockReturnValue(q);
  });
  it("does not send verification codes to non-members", async () => {
    m.access.mockResolvedValue("inactive");
    expect((await requestWhatsAppCode("9999999999")).error).toMatch(/membership/i);
    expect(m.otp).not.toHaveBeenCalled();
  });
  it("requests a rate-limited code and normalizes an Indian number", async () => {
    expect(await requestWhatsAppCode("9999999999")).toEqual({ sent: true });
    expect(m.rpc).toHaveBeenCalledWith("start_whatsapp_verification", expect.objectContaining({ p_phone: "+919999999999", p_digest: expect.stringMatching(/^[0-9a-f]{64}$/) }));
    expect(m.otp).toHaveBeenCalledWith("+919999999999", expect.stringMatching(/^\d{6}$/));
  });
  it("does not mark a number verified when the database rejects the code", async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    expect((await verifyWhatsAppCode("123456")).error).toMatch(/invalid or expired/i);
  });
  it("permits an expired member to withdraw consent, but not grant it", async () => {
    m.access.mockResolvedValue("inactive");
    expect((await setWhatsAppDiaryConsent(true)).error).toMatch(/membership/i);
    expect(await setWhatsAppDiaryConsent(false)).toEqual({});
    expect(m.rpc).toHaveBeenCalledWith("set_whatsapp_diary_consent", { p_user_id: "user-1", p_enabled: false });
  });
  it("does not enable reminders while WhatsApp is disabled", async () => {
    m.configured.mockReturnValue(false);
    expect((await setWhatsAppDiaryConsent(true)).error).toMatch(/not available/i);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
