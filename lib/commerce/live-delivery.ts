import "server-only";
import { createAdminClient } from "@/lib/db/admin";
import { fetchCourierQuote, isShiprocketConfigured } from "@/lib/integrations/shiprocket";
import { selectDeliveryOptions, type RankedCourier } from "@/lib/integrations/courier-ranking";
import { estimatePackedShipment, type PackedItem, type PackedShipment } from "./package-dimensions";

export function liveDeliveryEnabled(adminEnabled = true): boolean {
  return adminEnabled && (process.env.LIVE_COURIER_CHECKOUT_ENABLED === "true" || (process.env.NODE_ENV === "development" && process.env.LIVE_COURIER_CHECKOUT_ENABLED !== "false"));
}

export interface LiveDeliveryLine extends PackedItem { vendorId: string; vendorName: string; net: number }
export interface DeliveryChoice { courierId: number; deliveryDays: number; courierRatePaise: number; customerChargePaise: number }
export interface LiveVendorDelivery {
  vendorId: string;
  vendorName: string;
  package: PackedShipment;
  cheapest: DeliveryChoice;
  fastest: DeliveryChoice | null;
}

function choice(c: RankedCourier, free: boolean, bufferPaise: number): DeliveryChoice {
  return { courierId: c.courierId, deliveryDays: c.deliveryDays, courierRatePaise: c.ratePaise, customerChargePaise: free ? 0 : c.ratePaise + bufferPaise };
}

/** A fresh quote for each vendor; no fabricated measurements, prices or fail-open checkout. */
export async function quoteLiveDelivery(lines: readonly LiveDeliveryLine[], deliveryPincode: string, settings: { freeDeliveryThreshold: number; deliveryQuoteBuffer: number }): Promise<{ ok: true; vendors: LiveVendorDelivery[] } | { ok: false; error: string }> {
  if (!isShiprocketConfigured() || !/^[1-9]\d{5}$/.test(deliveryPincode)) return { ok: false, error: "Delivery quotes are unavailable. Please try again later." };
  const groups = new Map<string, { name: string; lines: LiveDeliveryLine[] }>();
  for (const line of lines) {
    const group = groups.get(line.vendorId) ?? { name: line.vendorName, lines: [] };
    group.lines.push(line); groups.set(line.vendorId, group);
  }
  if (!groups.size) return { ok: false, error: "Your cart is empty." };
  const { data: rows, error } = await createAdminClient().from("vendor_private").select("vendor_id, warehouse_address").in("vendor_id", [...groups.keys()]);
  if (error) return { ok: false, error: "Unable to check pickup locations. Please try again." };
  const pickups = new Map((rows ?? []).map((row) => [row.vendor_id, (row.warehouse_address as { pincode?: string } | null)?.pincode]));
  try {
    const results = await Promise.all([...groups].map(async ([vendorId, group]) => {
      const pkg = estimatePackedShipment(group.lines);
      const pickup = pickups.get(vendorId);
      if (!pkg) throw new Error(`Shipping measurements for ${group.name} are incomplete or the combined parcel is too large. Please contact GiftPing.`);
      if (!pickup || !/^[1-9]\d{5}$/.test(pickup)) throw new Error(`The pickup address for ${group.name} is incomplete. Please contact GiftPing.`);
      const value = Math.round(group.lines.reduce((sum, line) => sum + line.net, 0) * 100) / 100;
      const raw = await fetchCourierQuote({ pickupPincode: pickup, deliveryPincode, weightKg: pkg.weightGrams / 1000, lengthCm: pkg.lengthCm, breadthCm: pkg.breadthCm, heightCm: pkg.heightCm, declaredValue: value });
      const { cheapest, fastest } = selectDeliveryOptions(raw);
      if (!cheapest || !fastest) throw new Error(`No usable delivery quote is available for ${group.name} at this address.`);
      const free = value > settings.freeDeliveryThreshold;
      const bufferPaise = Math.round(settings.deliveryQuoteBuffer * 100);
      return { vendorId, vendorName: group.name, package: pkg, cheapest: choice(cheapest, free, bufferPaise), fastest: fastest.courierId === cheapest.courierId ? null : choice(fastest, free, bufferPaise) };
    }));
    return { ok: true, vendors: results };
  } catch (error) {
    console.error("Live delivery quote failed", error);
    return { ok: false, error: error instanceof Error && !("status" in error) ? error.message : "Unable to retrieve delivery rates. Please try again." };
  }
}
