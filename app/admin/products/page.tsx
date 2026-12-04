import { redirect } from "next/navigation";
import { ProductCatalogue } from "@/components/admin/ProductCatalogue";
import { requireRole } from "@/lib/auth/session";
import { parseProductFilters, productListUrl, type SearchParams } from "@/lib/admin/product-filters";
import { getAdminProductCatalogue } from "@/lib/db/admin-products";

export const metadata = { title: "Products — GiftPing Admin" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("admin");
  const filters = parseProductFilters(await searchParams);
  const data = await getAdminProductCatalogue(filters);
  if (data.outOfRange) redirect(productListUrl(filters, { page: undefined }));
  return <ProductCatalogue filters={filters} data={data} />;
}
