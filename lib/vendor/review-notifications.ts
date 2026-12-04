import "server-only";
import { createAdminClient } from "@/lib/db/admin";
import { notifyUser } from "@/lib/notifications/notify";

/** A listing entering the review queue gets one in-app alert per active admin. */
export async function notifyProductReview(productName: string, vendorName: string): Promise<void> {
  try {
    const { data: admins, error } = await createAdminClient().from("users").select("id").eq("role", "admin").eq("is_active", true).is("deleted_at", null);
    if (error) throw error;
    await Promise.all((admins ?? []).map((admin) => notifyUser({
      userId: admin.id,
      category: "vendor_updates",
      type: "admin_product_review",
      title: "Product awaiting review",
      message: `${vendorName} submitted “${productName}” for review.`,
      linkUrl: "/admin/products",
      push: false,
    })));
  } catch (error) {
    // Saving the listing must not fail because a notification could not be sent.
    console.error("[product-review] couldn't notify admins", error);
  }
}
