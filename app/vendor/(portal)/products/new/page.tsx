import { ProductForm } from "@/components/vendor/ProductForm";
import { getActiveCategoryOptions, getProductAttributeOptions, getProductTypeOptions, requireApprovedVendor } from "@/lib/db/vendor-portal";

export default async function NewProductPage() {
  const { vendor } = await requireApprovedVendor();
  const details = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;
  const [categories, productTypes, productAttributes] = await Promise.all([
    getActiveCategoryOptions(),
    getProductTypeOptions(),
    getProductAttributeOptions(),
  ]);

  return (
    <div>
      <h1 className="font-heading text-3xl text-brand-dark">Add a product</h1>
      <p className="mb-6 mt-1 text-sm text-brand-muted">Save the details first — you&apos;ll add photos on the next screen.</p>
      <ProductForm productId={null} categories={categories} productTypes={productTypes} productAttributes={productAttributes} hasVendorGstin={Boolean(details?.gstin)} defaultValues={details?.gstin ? undefined : { vendorGstRate: 0 }} />
    </div>
  );
}
