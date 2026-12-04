import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn(), notify: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/admin", () => ({
  createAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ is: mocks.query }) }) }) }) }),
}));
vi.mock("@/lib/notifications/notify", () => ({ notifyUser: mocks.notify }));
import { notifyProductReview } from "./review-notifications";

describe("product review alerts", () => {
  beforeEach(() => { mocks.query.mockReset(); mocks.notify.mockReset(); });

  it("alerts each active admin in-app with a link to the review queue", async () => {
    mocks.query.mockResolvedValue({ data: [{ id: "admin-a" }, { id: "admin-b" }], error: null });
    mocks.notify.mockResolvedValue({ inApp: true });
    await notifyProductReview("Jaipur Keepsake Box", "Lumière Keepsakes");
    expect(mocks.notify).toHaveBeenCalledTimes(2);
    expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: "admin-a", type: "admin_product_review", linkUrl: "/admin/products", push: false, message: expect.stringContaining("Jaipur Keepsake Box") }));
  });

  it("does not fail the product save if looking up admins fails", async () => {
    mocks.query.mockResolvedValue({ data: null, error: new Error("database unavailable") });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifyProductReview("Box", "Shop")).resolves.toBeUndefined();
    expect(mocks.notify).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
