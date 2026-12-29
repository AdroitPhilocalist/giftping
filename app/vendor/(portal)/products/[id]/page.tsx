import { parsePersonalizationOptions } from "@/lib/personalization/engraving";
import { readPackageDimensions } from "@/lib/commerce/package-dimensions";
import { createClient } from "@/lib/db/server";
import { notFound } from "next/navigation";
import { availableProductBackgrounds } from "@/lib/storage/product-backgrounds";
import { ImageManager } from "@/components/vendor/ImageManager";
import { ProductForm } from "@/components/vendor/ProductForm";
import { StockEditor } from "@/components/vendor/StockEditor";
import { Badge } from "@/components/ui/Badge";
import { getActiveCategoryOptions, getProductAttributeOptions, getProductTypeOptions, getVendorProduct, requireApprovedVendor } from "@/lib/db/vendor-portal";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { vendor } = await requireApprovedVendor();
  const details = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;
  const [product, categories, productTypes, productAttributes, backgrounds] = await Promise.all([
    getVendorProduct(vendor.id, id),
    getActiveCategoryOptions(),
    getProductTypeOptions(),
    getProductAttributeOptions(),
    availableProductBackgrounds(),
  ]);
  if (!product) notFound();
  const db = await createClient();
  const { data: request, error: requestError } = await db.from("product_moderation_requests").select("action,reason").eq("product_id", id).is("resolved_at", null).maybeSingle();
  if (requestError) throw requestError;

  const attributeValuesDefault: Record<string, string[]> = {};
  for (const row of product.attributeValues) {
    (attributeValuesDefault[row.attribute_id] ??= []).push(row.value);
  }

  const engravingSetup = parsePersonalizationOptions(product.personalization_options);
  const engravingDefaults = engravingSetup ? { enabled: true, ...engravingSetup } : undefined;
  const images = [...product.images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  const packageDimensions = readPackageDimensions(product.dimensions);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="font-heading text-3xl text-brand-dark">{product.name}</h1>
        <Badge variant={product.status === "active" ? "primary" : "gold"}>
          {product.status === "active" ? "Live" : product.status === "inactive" ? "Hidden" : product.status === "rejected" ? "Needs changes" : "In review"}
        </Badge>
      </div>
      {request ? <div className="rounded-xl border border-brand-secondary/25 bg-brand-accent/30 p-4 text-sm"><p className="font-semibold">{request.action === "hide" ? "GiftPing has hidden this product" : "GiftPing has requested changes"}</p><p className="mt-2 whitespace-pre-wrap">{request.reason}</p><p className="mt-2 text-xs text-brand-muted">{product.status === "active" ? "This listing remains live until you save changes. Your changes will then go to GiftPing for review." : product.status === "pending" ? "Your listing is in review. GiftPing will decide when it can go live again." : "Edit your product, then choose Resubmit for review on the products page. GiftPing must approve it before it can go live."}</p></div> : null}
      {product.status === "rejected" && product.rejection_reason ? (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Reviewer note: {product.rejection_reason}</p>
      ) : null}

      <StockEditor productId={product.id} stock={product.stock_quantity} variants={product.variants.filter((v) => v.is_active)} />
      <ImageManager productId={product.id} images={images} backgrounds={backgrounds} />

      <ProductForm
        key={`${product.stock_quantity}-${product.variants.map((v) => `${v.id}:${v.stock_quantity}`).join("|")}`}
        productId={product.id}
        categories={categories}
        productTypes={productTypes}
        productAttributes={productAttributes}
        hasVendorGstin={Boolean(details?.gstin)}
        primaryImageUrl={images[0]?.medium_url ?? images[0]?.url ?? null}
        willGoOffline={product.status === "active"}
        defaultValues={{
          name: product.name,
          categoryId: product.category_id ?? "",
          productTypeId: product.product_type_id ?? null,
          attributeValues: attributeValuesDefault,
          shortDescription: product.short_description ?? "",
          description: product.description ?? "",
          basePrice: product.vendorPrice ?? undefined,
          vendorGstRate: product.vendorGstRate ?? undefined,
          sku: product.sku ?? "",
          stockQuantity: product.stock_quantity,
          weightGrams: product.weight_grams ?? undefined,
          packageLengthCm: packageDimensions?.lengthCm,
          packageBreadthCm: packageDimensions?.breadthCm,
          packageHeightCm: packageDimensions?.heightCm,
          gstRate: product.gst_rate,
          hsnCode: product.hsn_code ?? "",
          tags: product.tags.join(", "),
          occasionTags: product.occasion_tags as never,
          recipientTags: product.recipient_tags as never,
          engraving: engravingDefaults,
          variants: product.variants
            .filter((v) => v.is_active)
            .map((v) => ({ id: v.id, name: v.name, value: v.value, priceAdjustment: product.vendorVariantPrices.find((p) => p.variant_id === v.id)?.adjustment ?? 0, stockQuantity: v.stock_quantity })),
        }}
      />
    </div>
  );
}
