"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkRateLimit, dispatchRateLimit } from "@/lib/auth/rate-limit";
import { getRequestIp } from "@/lib/auth/request-ip";
import { getServerUser } from "@/lib/auth/session";
import { getMyVendor } from "@/lib/db/vendor-portal";
import { acceptOrder, bookShipment, type DispatchResult } from "@/lib/vendor/dispatch";
import { createAdminClient } from "@/lib/db/admin";
import { fetchCourierQuote, isShiprocketConfigured } from "@/lib/integrations/shiprocket";
import { dispatchOptions } from "@/lib/integrations/courier-ranking";
import { liveDeliveryEnabled } from "@/lib/commerce/live-delivery";

const orderIdSchema = z.string().uuid();
const packageSchema = z.object({
  orderId: z.string().uuid(),
  weightGrams: z.coerce.number().int("Whole grams only").min(50, "Weight must be at least 50 g").max(50_000, "Weight is too high"),
  lengthCm: z.coerce.number().min(1, "Length must be at least 1 cm").max(200),
  breadthCm: z.coerce.number().min(1, "Breadth must be at least 1 cm").max(200),
  heightCm: z.coerce.number().min(1, "Height must be at least 1 cm").max(200),
  courierId: z.number().int().positive().optional(),
});
export type PackageFormInput = z.input<typeof packageSchema>;

export async function getCourierQuoteAction(raw: PackageFormInput): Promise<{ error?: string; quote?: unknown; request?: Record<string, string | number> }> {
  const vendor = await approvedVendor();
  if (!vendor) return { error: "Vendor access required." };
  if (await throttled()) return { error: "Please wait a moment and try again." };
  const parsed = packageSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the package details." };
  if (!isShiprocketConfigured()) return { error: "Courier service is not configured." };
  const db = createAdminClient();
  const { data: items, error: itemsError } = await db.from("order_items").select("fulfilment_status,total_price,discount_amount").eq("order_id", parsed.data.orderId).eq("vendor_id", vendor.id);
  if (itemsError || !items?.length || items.some((item) => item.fulfilment_status !== "confirmed")) return { error: "Accept your items before checking courier options." };
  const [{ data: order, error: orderError }, { data: details, error: detailsError }, { data: shipment, error: shipmentError }] = await Promise.all([
    db.from("orders").select("status,delivery_address,delivery_speed").eq("id", parsed.data.orderId).maybeSingle(),
    db.from("vendor_private").select("warehouse_address").eq("vendor_id", vendor.id).maybeSingle(),
    db.from("shipments").select("awb_number").eq("order_id", parsed.data.orderId).eq("vendor_id", vendor.id).eq("is_return", false).neq("status", "cancelled").maybeSingle(),
  ]);
  if (orderError || detailsError || shipmentError || !order || !["confirmed", "processing", "partially_shipped", "partially_delivered"].includes(order.status) || shipment?.awb_number) return { error: "This shipment is not available for a courier quote." };
  const orderPlan = (order.delivery_speed as Record<string, { speed?: string; courierRatePaise?: number; bufferPaise?: number; etdDays?: number }> | null)?.[vendor.id];
  if (process.env.NODE_ENV === "production" && process.env.SHIPROCKET_QUOTE_PREVIEW_ENABLED !== "true" && !liveDeliveryEnabled() && orderPlan?.speed !== "cheapest" && orderPlan?.speed !== "fastest") return { error: "Courier quote preview is not enabled." };
  const pickupPincode = (details?.warehouse_address as { pincode?: unknown } | null)?.pincode;
  const deliveryPincode = (order.delivery_address as { pincode?: unknown } | null)?.pincode;
  if (typeof pickupPincode !== "string" || !/^[1-9]\d{5}$/.test(pickupPincode)) return { error: "Add a valid pickup pincode in your vendor settings." };
  if (typeof deliveryPincode !== "string" || !/^[1-9]\d{5}$/.test(deliveryPincode)) return { error: "The delivery pincode is missing or invalid. Contact GiftPing." };
  const declaredValue = Math.round(items.reduce((sum, item) => sum + Number(item.total_price) - Number(item.discount_amount), 0) * 100) / 100;
  if (!Number.isFinite(declaredValue) || declaredValue < 0) return { error: "The shipment value is invalid. Contact GiftPing." };
  const request = { pickupPincode, deliveryPincode, weightKg: parsed.data.weightGrams / 1000, lengthCm: parsed.data.lengthCm, breadthCm: parsed.data.breadthCm, heightCm: parsed.data.heightCm, declaredValue };
  try {
    const quote = await fetchCourierQuote(request);
    if (!quote || typeof quote !== "object" || JSON.stringify(quote).length > 500_000) return { error: "Shiprocket returned an unexpected response. Please try again." };
    if (orderPlan?.speed === "cheapest" || orderPlan?.speed === "fastest") {
      if (typeof orderPlan.courierRatePaise !== "number" || typeof orderPlan.etdDays !== "number") return { error: "This order's delivery plan is incomplete. Contact GiftPing." };
      const allowed = dispatchOptions(quote, { speed: orderPlan.speed, courierRatePaise: orderPlan.courierRatePaise, bufferPaise: orderPlan.bufferPaise, etdDays: orderPlan.etdDays });
      const ids = new Set(allowed.options.map((option) => option.courierId));
      const body = quote as { data?: { available_courier_companies?: Array<{ courier_company_id?: unknown }> } };
      const couriers = Array.isArray(body.data?.available_courier_companies) ? body.data.available_courier_companies.filter((courier) => ids.has(Number(courier.courier_company_id))) : [];
      return { quote: { data: { available_courier_companies: couriers } }, request };
    }
    return { quote, request };
  } catch (error) {
    console.error("Courier quote lookup failed", error);
    return { error: "Couldn't retrieve courier options from Shiprocket. Check the pincodes and try again, or contact GiftPing." };
  }
}

/** The signed-in user must own an APPROVED vendor profile; everything else in this file is scoped to that vendor id. */
async function approvedVendor() {
  const user = await getServerUser();
  if (!user || (user.role !== "vendor" && user.role !== "admin")) return null;
  const vendor = await getMyVendor(user.id);
  return vendor && vendor.status === "approved" ? vendor : null;
}

async function throttled() {
  return !(await checkRateLimit(dispatchRateLimit, await getRequestIp())).success;
}

export async function reportFulfilmentIssueAction(orderId: string, reason: string): Promise<{ error?: string }> {
  const vendor = await approvedVendor();
  if (!vendor) return { error: "Vendor access required." };
  if (await throttled()) return { error: "Please wait a moment and try again." };
  const parsed = z.string().trim().min(20, "Please explain the reason in at least 20 characters.").max(500).safeParse(reason);
  if (!orderIdSchema.safeParse(orderId).success || !parsed.success) return { error: parsed.error?.issues[0]?.message ?? "Invalid order or reason." };
  const { data, error } = await createAdminClient().rpc("report_vendor_fulfilment_issue", { p_order_id: orderId, p_vendor_id: vendor.id, p_reason: parsed.data });
  if (error) { console.error("Fulfilment report failed", error); return { error: "Could not send the report. Please try again." }; }
  if (data !== "reported") return { error: data === "already_reported" ? "This issue has already been reported." : "This order can no longer be reported. Refresh and contact GiftPing." };
  revalidatePath("/vendor/orders"); revalidatePath(`/orders/${orderId}`); revalidatePath(`/admin/orders/${orderId}`);
  return {};
}

export async function acceptOrderAction(orderId: string): Promise<{ error?: string }> {
  const vendor = await approvedVendor();
  if (!vendor) return { error: "Vendor access required." };
  if (await throttled()) return { error: "You're doing that a little fast — please wait a moment." };
  if (!orderIdSchema.safeParse(orderId).success) return { error: "Invalid order." };

  const result = await acceptOrder(vendor.id, orderId);
  if (!result.error) revalidatePath("/vendor/orders");
  return result;
}

export async function bookShipmentAction(raw: PackageFormInput): Promise<DispatchResult> {
  const vendor = await approvedVendor();
  if (!vendor) return { error: "Vendor access required." };
  if (await throttled()) return { error: "You're doing that a little fast — please wait a moment." };

  const parsed = packageSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the package details." };

  const { data: order } = await createAdminClient().from("orders").select("delivery_speed").eq("id", parsed.data.orderId).maybeSingle();
  const plan = (order?.delivery_speed as Record<string, { speed?: string; courierRatePaise?: number; bufferPaise?: number; etdDays?: number }> | null)?.[vendor.id];
  let selectedCourierId: number | undefined;
  let selectedDeliveryDays: number | undefined;
  if (plan?.speed === "cheapest" || plan?.speed === "fastest") {
    if (typeof plan.courierRatePaise !== "number" || typeof plan.etdDays !== "number" || !parsed.data.courierId) return { error: "View the current eligible courier options and select one before booking." };
    const result = await getCourierQuoteAction(raw);
    if (result.error || !result.quote) return { error: result.error ?? "Couldn't verify courier options." };
    const available = dispatchOptions(result.quote, { speed: plan.speed, courierRatePaise: plan.courierRatePaise, bufferPaise: plan.bufferPaise, etdDays: plan.etdDays });
    if (!available.options.some((c) => c.courierId === parsed.data.courierId)) return { error: "Courier rates changed. Please refresh the options and select again." };
    selectedCourierId = parsed.data.courierId;
    selectedDeliveryDays = available.options.find((c) => c.courierId === selectedCourierId)?.deliveryDays;
  }

  const result = await bookShipment({
    vendorId: vendor.id,
    orderId: parsed.data.orderId,
    selectedCourierId,
    selectedDeliveryDays,
    pkg: {
      weightGrams: parsed.data.weightGrams,
      lengthCm: parsed.data.lengthCm,
      breadthCm: parsed.data.breadthCm,
      heightCm: parsed.data.heightCm,
    },
  });
  revalidatePath("/vendor/orders");
  return result;
}
