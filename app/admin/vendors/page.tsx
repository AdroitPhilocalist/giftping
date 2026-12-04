import { BroadcastVendorMessage } from "@/components/admin/BroadcastVendorMessage";
import { DecisionButtons } from "@/components/admin/DecisionButtons";
import { VendorAdminControls } from "@/components/admin/VendorAdminControls";
import { VendorIdentity, VendorMark } from "@/components/admin/VendorIdentity";
import { VendorApplicationDetails } from "@/components/admin/VendorApplicationDetails";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { createClient } from "@/lib/db/server";
import { requireRole } from "@/lib/auth/session";

export default async function AdminVendorsPage() {
  await requireRole("admin");
  const supabase = await createClient();
  const [{ data: vendors }, { data: productRows }] = await Promise.all([
    supabase
      .from("vendors")
      .select("*, details:vendor_private(*)")
      .not("user_id", "is", null)
      .order("created_at", { ascending: false }),
    supabase.from("products").select("vendor_id").eq("legacy_pricing", false),
  ]);

  const productCounts = new Map<string, number>();
  for (const product of productRows ?? []) productCounts.set(product.vendor_id, (productCounts.get(product.vendor_id) ?? 0) + 1);

  const rows = vendors ?? [];
  const pending = rows.filter((v) => v.status === "pending");
  const decided = rows.filter((v) => v.status !== "pending");
  const approvedCount = rows.filter((v) => v.status === "approved").length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl text-brand-dark">Vendors</h1>
        {approvedCount > 0 ? <BroadcastVendorMessage vendorCount={approvedCount} /> : null}
      </div>

      <h2 className="mb-3 mt-6 font-heading text-lg text-brand-dark">Pending applications ({pending.length})</h2>
      {pending.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-dark/15 p-8 text-center text-sm text-brand-muted">Nothing waiting for review.</p>
      ) : (
        <div className="space-y-4">
          {pending.map((vendor) => {
            const d = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;
            const address = d?.warehouse_address as { line1?: string; city?: string; state?: string; pincode?: string } | null;
            return (
              <Card key={vendor.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <VendorMark url={vendor.logo_url} name={vendor.business_name} size="md" className="mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-heading text-xl text-brand-dark">{vendor.business_name}</p>
                      <p className="text-xs text-brand-muted">{vendor.business_type} · {vendor.support_email} · {vendor.support_phone}</p>
                    </div>
                  </div>
                  <DecisionButtons kind="vendor" id={vendor.id} />
                </div>
                <VendorApplicationDetails vendorId={vendor.id} certificateAvailable={Boolean(d?.gst_certificate_path)} businessName={vendor.business_name} description={vendor.description} gstin={d?.gstin} pan={d?.pan} licenceStatus={d?.licence_status} licenceDetails={d?.licence_details} bankName={d?.bank_account_name} bankLast4={d?.bank_account_last4} bankIfsc={d?.bank_ifsc} address={address} />
              </Card>
            );
          })}
        </div>
      )}

      <h2 className="mb-3 mt-10 font-heading text-lg text-brand-dark">Decided ({decided.length})</h2>
      <ul className="divide-y divide-brand-dark/10 rounded-2xl border border-brand-dark/10 bg-brand-surface">
        {decided.map((vendor) => {
          const d = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;
          const wh = d?.warehouse_address as { city?: string; pincode?: string } | null;
          return (
            <li key={vendor.id} className="space-y-2 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <VendorIdentity name={vendor.business_name} logoUrl={vendor.logo_url} size="sm" nameClassName="font-medium" />
                <Badge variant={vendor.status === "approved" ? "primary" : vendor.status === "suspended" ? "gold" : "neutral"}>{vendor.status}</Badge>
              </div>
              <p className="text-xs text-brand-muted">
                {vendor.support_email ?? "no email"} · {vendor.support_phone ?? "no phone"} · pickup {wh?.pincode ? `${wh.city ?? ""} ${wh.pincode}` : "not set"}
              </p>
              <VendorApplicationDetails vendorId={vendor.id} certificateAvailable={Boolean(d?.gst_certificate_path)} businessName={vendor.business_name} description={vendor.description} gstin={d?.gstin} pan={d?.pan} licenceStatus={d?.licence_status} licenceDetails={d?.licence_details} bankName={d?.bank_account_name} bankLast4={d?.bank_account_last4} bankIfsc={d?.bank_ifsc} address={d?.warehouse_address as { line1?: string; city?: string; state?: string; pincode?: string } | null} />
              {vendor.status === "approved" || vendor.status === "suspended" ? (
                <VendorAdminControls vendorId={vendor.id} name={vendor.business_name} status={vendor.status} productLimit={vendor.product_limit ?? 100} productCount={productCounts.get(vendor.id) ?? 0} hasLogo={Boolean(vendor.logo_url)} hasBanner={Boolean(vendor.banner_url)} isFeatured={Boolean(vendor.is_featured)} />
              ) : null}
            </li>
          );
        })}
        {decided.length === 0 ? <li className="p-4 text-sm text-brand-muted">None yet.</li> : null}
      </ul>
    </div>
  );
}
