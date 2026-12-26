import { VendorShell } from "@/components/vendor/PortalNav";
import { requireApprovedVendor } from "@/lib/db/vendor-portal";

export default async function VendorPortalLayout({ children }: { children: React.ReactNode }) {
  // Also called by each page; getMyVendor/getServerUser are per-request memoized, so this is one lookup.
  const { vendor } = await requireApprovedVendor();

  return <div className="relative left-1/2 w-[100vw] max-w-[1600px] -translate-x-1/2 px-4 sm:px-6 lg:px-8"><VendorShell name={vendor.business_name}>{children}</VendorShell></div>;
}
