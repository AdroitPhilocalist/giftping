import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { GST_CERTIFICATE_BUCKET } from "@/lib/vendor/gst-certificate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: user ? 403 : 401 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid vendor." }, { status: 400 });
  const db = await createClient();
  const { data, error } = await db.from("vendor_private").select("gst_certificate_path").eq("vendor_id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load certificate." }, { status: 500 });
  const path = data?.gst_certificate_path;
  if (!path || !path.startsWith(`${id}/`)) return NextResponse.json({ error: "Certificate not available." }, { status: 404 });
  const { data: file, error: downloadError } = await createAdminClient().storage.from(GST_CERTIFICATE_BUCKET).download(path);
  if (downloadError || !file) return NextResponse.json({ error: "Certificate not available." }, { status: 404 });
  const pdf = path.endsWith(".pdf");
  return new NextResponse(new Uint8Array(await file.arrayBuffer()), { headers: { "Content-Type": pdf ? "application/pdf" : "image/jpeg", "Content-Disposition": `attachment; filename="giftping-gst-certificate-${id}.${pdf ? "pdf" : "jpg"}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
