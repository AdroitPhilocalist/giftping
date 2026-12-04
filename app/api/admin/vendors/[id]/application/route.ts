import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { buildVendorApplicationPdf } from "@/lib/admin/vendor-application-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: user ? 403 : 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid vendor." }, { status: 400 });
  const db = await createClient();
  const { data: vendor, error } = await db.from("vendors").select("id,business_name,business_type,description,short_description,support_email,support_phone,status,created_at,details:vendor_private(gstin,gst_certificate_path,pan,licence_status,licence_details,bank_account_name,bank_account_last4,bank_ifsc,warehouse_address)").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load application." }, { status: 500 });
  if (!vendor) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const d = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;
  const pdf = await buildVendorApplicationPdf({ id, businessName: vendor.business_name, businessType: vendor.business_type, description: vendor.description, tagline: vendor.short_description, email: vendor.support_email, phone: vendor.support_phone, status: vendor.status, createdAt: vendor.created_at, gstin: d?.gstin ?? null, certificateAvailable: Boolean(d?.gst_certificate_path), pan: d?.pan ?? null, licenceStatus: d?.licence_status ?? null, licenceDetails: d?.licence_details ?? null, bankName: d?.bank_account_name ?? null, bankLast4: d?.bank_account_last4 ?? null, bankIfsc: d?.bank_ifsc ?? null, address: d?.warehouse_address as { line1?: string; city?: string; state?: string; pincode?: string } | null });
  return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="giftping-vendor-application-${id}.pdf"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
