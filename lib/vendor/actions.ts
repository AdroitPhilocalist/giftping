"use server";

import { randomUUID } from "node:crypto";
import { GST_CERTIFICATE_BUCKET, prepareGstCertificate } from "@/lib/vendor/gst-certificate";
import { toPersonalizationOptions } from "@/lib/personalization/engraving";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { getServerUser } from "@/lib/auth/session";
import { authRateLimit, checkRateLimit } from "@/lib/auth/rate-limit";
import { getRequestIp } from "@/lib/auth/request-ip";
import { getMyVendor } from "@/lib/db/vendor-portal";
import { ancestorChain } from "@/lib/catalog/product-types";
import { encryptSecret } from "@/lib/security/encryption";
import { notifyUser } from "@/lib/notifications/notify";
import { removeProductImageFiles } from "@/lib/storage/upload";
import { uniqueSlug } from "@/lib/utils/slug";
import { vendorApplicationSchema, type VendorApplicationInput } from "@/lib/validation/vendor.schema";
import { parseFreeTags, productSchema, type ProductFormInput } from "@/lib/validation/product.schema";
import { shouldNotifyProductReview, type ProductSnapshot } from "@/lib/catalog/product-review";
import { captureProductSnapshot, recordProductChange } from "@/lib/vendor/product-snapshot";
import { sendBackToReviewIfLive, syncProductThumbnail } from "@/lib/vendor/product-helpers";
import { notifyProductReview } from "@/lib/vendor/review-notifications";

export interface VendorActionResult {
  error?: string;
  success?: boolean;
  id?: string;
}

/** Stock-only update, guarded by ownership and the value last seen by the vendor. */
export async function updateVendorStockAction(productId: string, variantId: string | null, expected: number, quantity: number): Promise<VendorActionResult> {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 2147483647 || !Number.isInteger(expected) || expected < 0 || expected > 2147483647 || typeof productId !== "string" || (variantId !== null && typeof variantId !== "string")) return { error: "Enter a valid whole stock quantity." };
  const user = await getServerUser();
  if (!user) return { error: "Sign in again to continue." };
  const vendor = await getMyVendor(user.id);
  if (!vendor || vendor.status !== "approved") return { error: "Your vendor account isn't approved yet." };
  const db = createAdminClient();
  const { data: product, error: productError } = await db.from("products").select("id, slug").eq("id", productId).eq("vendor_id", vendor.id).maybeSingle();
  if (productError || !product) return { error: "Product not found." };
  const result = variantId
    ? await db.from("product_variants").update({ stock_quantity: quantity }).eq("id", variantId).eq("product_id", productId).eq("is_active", true).eq("stock_quantity", expected).select("id").maybeSingle()
    : await db.from("products").update({ stock_quantity: quantity }).eq("id", productId).eq("vendor_id", vendor.id).eq("stock_quantity", expected).select("id").maybeSingle();
  if (result.error) return { error: "Couldn't update stock. Please try again." };
  if (!result.data) return { error: "Stock changed since this page opened. Refresh and try again." };
  revalidatePath("/vendor/products");
  revalidatePath(`/vendor/products/${productId}`);
  revalidatePath(`/products/${product.slug}`);
  revalidatePath("/admin/products");
  return { success: true };
}

// ---------------------------------------------------------------------------
// Vendor application
// ---------------------------------------------------------------------------

export async function registerVendorAction(raw: VendorApplicationInput, certificateForm?: FormData): Promise<VendorActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in to apply as a vendor." };

  const limited = await checkRateLimit(authRateLimit, await getRequestIp());
  if (!limited.success) return { error: "Too many attempts. Please wait a minute and try again." };

  const parsed = vendorApplicationSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your details." };
  const input = parsed.data;
  let certificate: Awaited<ReturnType<typeof prepareGstCertificate>> | null = null;
  if (input.gstin) {
    const uploaded = certificateForm?.get("certificate");
    if (!(uploaded instanceof File) || !uploaded.size) return { error: "Upload your GST registration certificate when you provide a GSTIN." };
    try { certificate = await prepareGstCertificate(uploaded); }
    catch (error) { return { error: error instanceof Error ? error.message : "Couldn't read the GST certificate." }; }
  }
  let encryptedAccount: string;
  try { encryptedAccount = encryptSecret(input.bankAccountNumber); }
  catch { return { error: "We couldn't securely prepare your application. Please try again later." }; }

  const existing = await getMyVendor(user.id);
  if (existing) return { error: "You've already submitted a vendor application." };

  const supabase = await createClient();

  // Runs as the applicant with their own session: the tightened Stage 4 RLS (status must be
  // 'pending', no ratings/featured flag, one profile per user) is what enforces the rules here, not
  // just this function.
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .insert({
      user_id: user.id,
      business_name: input.businessName,
      business_type: input.businessType,
      slug: uniqueSlug(input.businessName),
      short_description: input.shortDescription || null,
      description: input.description,
      support_email: input.supportEmail,
      support_phone: input.supportPhone,
    })
    .select("id")
    .single();

  if (vendorError || !vendor) {
    return { error: "We couldn't submit your application. Please try again." };
  }

  let certificatePath: string | null = null;
  if (certificate) {
    certificatePath = `${vendor.id}/${randomUUID()}.${certificate.extension}`;
    const { error: uploadError } = await createAdminClient().storage.from(GST_CERTIFICATE_BUCKET).upload(certificatePath, certificate.body, { contentType: certificate.contentType, upsert: false });
    if (uploadError) {
      await createAdminClient().from("vendors").delete().eq("id", vendor.id);
      return { error: "Couldn't save your GST certificate. Please try again." };
    }
  }
  const { error: privateError } = await supabase.from("vendor_private").insert({
    vendor_id: vendor.id,
    legal_name: input.businessName,
    gstin: input.gstin,
    gst_certificate_path: certificatePath,
    pan: input.pan,
    licence_status: input.licenceStatus,
    licence_details: input.licenceStatus === "no" ? null : input.licenceDetails || null,
    bank_account_number_encrypted: encryptedAccount,
    bank_account_last4: input.bankAccountNumber.slice(-4),
    bank_ifsc: input.bankIfsc,
    bank_account_name: input.bankAccountName,
    warehouse_address: {
      line1: input.warehouseLine1,
      city: input.warehouseCity,
      state: input.warehouseState,
      pincode: input.warehousePincode,
    },
  });

  if (privateError) {
    // Don't leave a half-created application behind. Applicants have no DELETE policy on vendors
    // (deliberately), so this compensating cleanup is the one place the service role is used here.
    if (certificatePath) await createAdminClient().storage.from(GST_CERTIFICATE_BUCKET).remove([certificatePath]);
    await createAdminClient().from("vendors").delete().eq("id", vendor.id);
    return { error: "We couldn't submit your application. Please try again." };
  }

  // Tell the reviewers it's waiting — in-app + push, the same way a new return request alerts them (lib/commerce/returns.ts).
  // Before this, an application sat in the queue silently until an admin happened to open /admin/vendors. Best effort: the
  // application is already saved, and notifyUser never throws.
  const { data: admins } = await createAdminClient().from("users").select("id").eq("role", "admin").eq("is_active", true);
  for (const adminUser of admins ?? []) {
    await notifyUser({
      userId: adminUser.id,
      category: "vendor_updates",
      type: "admin_vendor_application",
      title: "New vendor application",
      message: `${input.businessName} has applied to sell.`,
      linkUrl: "/admin/vendors",
    });
  }

  revalidatePath("/vendor/register");
  revalidatePath("/admin/vendors");
  return { success: true };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function saveProductAction(
  productId: string | null,
  raw: ProductFormInput,
): Promise<VendorActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in again to continue." };

  const vendor = await getMyVendor(user.id);
  if (!vendor || vendor.status !== "approved") {
    return { error: "Your vendor account isn't approved yet." };
  }

  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const input = parsed.data;
  if (!input.weightGrams || input.weightGrams < 50 || input.weightGrams > 50_000 || !input.packageLengthCm || !input.packageBreadthCm || !input.packageHeightCm) {
    return { error: "Enter the packed weight (50–50,000 g) and all three packed dimensions before saving." };
  }
  const privateDetails = Array.isArray(vendor.details) ? vendor.details[0] : vendor.details;
  if (!privateDetails?.gstin && input.vendorGstRate !== null && input.vendorGstRate > 0) {
    return { error: "No GSTIN is on file. Use 0% for your vendor GST rate, or contact GiftPing to update your tax details." };
  }

  const supabase = await createClient();
  const fields = {
    category_id: input.categoryId,
    product_type_id: input.productTypeId,
    name: input.name,
    short_description: input.shortDescription || null,
    description: input.description || null,
    sku: input.sku || null,
    stock_quantity: input.stockQuantity,
    weight_grams: input.weightGrams ?? null,
    dimensions: { lengthCm: input.packageLengthCm, breadthCm: input.packageBreadthCm, heightCm: input.packageHeightCm },
    hsn_code: input.hsnCode || null,
    tags: parseFreeTags(input.tags),
    occasion_tags: input.occasionTags,
    recipient_tags: input.recipientTags,
    // Live engraving setup (null/[] when the section is switched off). Clamped again on the way in; the database bounds its shape too.
    personalization_options: toPersonalizationOptions(input.engraving?.enabled ? { label: input.engraving.label.trim(), maxLength: input.engraving.maxLength, required: input.engraving.required, style: input.engraving.style, x: input.engraving.x, y: input.engraving.y, w: input.engraving.w, h: input.engraving.h, rotate: input.engraving.rotate } : null) as never,
  };

  let id = productId;
  let before: ProductSnapshot | null = null;
  let previousStatus: string | null = null;

  if (id === null) {
    const { data, error } = await supabase
      .from("products")
      .insert({ ...fields, base_price: 0, sale_price: null, vendor_id: vendor.id, slug: uniqueSlug(input.name) })
      .select("id")
      .single();
    if (error || !data) {
      const limit = /VENDOR_PRODUCT_LIMIT:(\d+)/.exec(error?.message ?? "")?.[1];
      if (limit) return { error: `You've reached your product limit of ${limit}. Contact GiftPing if you need more listings.` };
      return { error: error?.code === "23505" ? "That SKU is already in use." : "Couldn't save the product." };
    }
    id = data.id;
  } else {
    const { data: existing } = await supabase.from("products").select("status").eq("id", id).eq("vendor_id", vendor.id).maybeSingle();
    if (!existing) return { error: "Product not found." };
    previousStatus = existing.status;
    // Capture the version the reviewer last knew about before this save changes it. A null here means
    // the row is gone (or not this vendor's), so don't silently update a product we can't review.
    before = await captureProductSnapshot(supabase, id, vendor.id);
    if (!before) return { error: "Product not found." };

    await sendBackToReviewIfLive(supabase, id);
    const { error } = await supabase.from("products").update(fields).eq("id", id).eq("vendor_id", vendor.id);
    if (error) {
      return { error: error.code === "23505" ? "That SKU is already in use." : "Couldn't save the product." };
    }
  }

  const { error: priceError } = await supabase.from("product_vendor_prices").upsert({ product_id: id, unit_amount: input.basePrice, vendor_gst_rate: input.vendorGstRate });
  if (priceError) return { error: priceError.message.includes("VENDOR_PRODUCT_LIMIT") ? "You've reached your product limit. Contact GiftPing if you need more listings." : "Product saved, but your vendor price couldn't be saved.", id };

  const variantError = await syncVariants(supabase, id, input.variants);
  if (variantError) {
    // The details above were saved even though a variant failed. Record what the reviewer would actually
    // see instead of leaving the queue with no diff at all.
    const after = await captureProductSnapshot(supabase, id, vendor.id);
    if (after) await recordProductChange({ actorId: user.id, productId: id, before, after });
    return { error: variantError, id };
  }

  const attributeError = await syncAttributeValues(supabase, id, input.productTypeId, input.attributeValues);
  const after = await captureProductSnapshot(supabase, id, vendor.id);
  if (after) await recordProductChange({ actorId: user.id, productId: id, before, after });
  if (attributeError) return { error: attributeError, id };

  if (shouldNotifyProductReview(previousStatus, before, after)) {
    await notifyProductReview(input.name, vendor.business_name);
  }

  revalidatePath("/vendor/products");
  revalidatePath("/admin/products");
  return { success: true, id };
}

/**
 * Replaces this product's attribute-value rows (delete-then-reinsert — nothing references
 * product_attribute_values.id by FK, unlike variants/order_items, so no soft-delete is needed).
 * Re-validates against the LIVE attribute definitions rather than trusting the form: an admin could have
 * edited/removed an attribute (or its options) since the page loaded, so a submitted attribute id outside
 * the product's own effective set (its type + every ancestor type), or a value not in that attribute's
 * current options, is silently dropped instead of trusted as-is.
 */
async function syncAttributeValues(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string,
  productTypeId: string | null,
  attributeValues: Record<string, string[]>,
): Promise<string | null> {
  const { error: deleteError } = await supabase.from("product_attribute_values").delete().eq("product_id", productId);
  if (deleteError) return "Product saved, but its attributes couldn't be updated.";
  if (!productTypeId || Object.keys(attributeValues).length === 0) return null;

  const { data: types } = await supabase.from("product_types").select("id, parent_id, name, slug, sort_order, is_active");
  const chainIds = new Set(ancestorChain(types ?? [], productTypeId).map((t) => t.id));
  if (chainIds.size === 0) return null;

  const { data: attributes } = await supabase
    .from("product_attributes")
    .select("id, product_type_id, options, input_type")
    .eq("is_active", true)
    .in("id", Object.keys(attributeValues));
  const validAttributes = new Map((attributes ?? []).filter((a) => chainIds.has(a.product_type_id)).map((a) => [a.id, { options: new Set(a.options), multi: a.input_type === "multi_select" }]));

  const rows = Object.entries(attributeValues).flatMap(([attributeId, values]) => {
    const valid = validAttributes.get(attributeId);
    if (!valid) return [];
    // A single-choice attribute holds exactly one value, whatever a hand-built request claims.
    const accepted = [...new Set(values.filter((v) => valid.options.has(v)))];
    return (valid.multi ? accepted : accepted.slice(0, 1)).map((value) => ({ product_id: productId, attribute_id: attributeId, value }));
  });
  if (rows.length === 0) return null;

  const { error: insertError } = await supabase.from("product_attribute_values").insert(rows);
  if (insertError) return "Product saved, but its attributes couldn't be saved.";
  return null;
}

async function syncVariants(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string,
  variants: NonNullable<ReturnType<typeof productSchema.parse>["variants"]>,
): Promise<string | null> {
  const { data: existing } = await supabase.from("product_variants").select("id").eq("product_id", productId);
  const keepIds = new Set(variants.map((v) => v.id).filter(Boolean));

  // Removed variants are deactivated, not deleted: order_items may already reference them, and a hard
  // delete would either fail on that FK or erase what a past order actually contained.
  const removed = (existing ?? []).filter((v) => !keepIds.has(v.id)).map((v) => v.id);
  if (removed.length > 0) {
    await supabase.from("product_variants").update({ is_active: false }).in("id", removed);
  }

  for (const variant of variants) {
    const row = {
      name: variant.name,
      value: variant.value,
      stock_quantity: variant.stockQuantity,
      is_active: true,
    };
    const result = variant.id
      ? await supabase.from("product_variants").update(row).eq("id", variant.id).eq("product_id", productId).select("id").maybeSingle()
      : await supabase.from("product_variants").insert({ ...row, product_id: productId, price_adjustment: 0 }).select("id").single();
    if (result.error || !result.data) return "Product saved, but a variant couldn't be saved.";
    const { error } = await supabase.from("variant_vendor_prices").upsert({ variant_id: result.data.id, adjustment: variant.priceAdjustment });
    if (error) return "Product saved, but a variant's vendor price couldn't be saved.";
  }
  return null;
}

export async function setProductActiveAction(productId: string, active: boolean): Promise<VendorActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in again to continue." };
  const vendor = await getMyVendor(user.id);
  if (!vendor) return { error: "No vendor profile." };

  const supabase = await createClient();
  let before: ProductSnapshot | null = null;
  let resubmittedName: string | null = null;
  // A listing without a photo shows a blank placeholder to shoppers (and lands in the reviewer's queue), so it can't be sent for review yet.
  if (active) {
    const { data: product } = await supabase.from("products").select("thumbnail_url, status, name").eq("id", productId).eq("vendor_id", vendor.id).maybeSingle();
    if (!product) return { error: "Product not found." };
    if (!product.thumbnail_url) return { error: "Add at least one photo before sending this product for review." };
    const { data: price } = await supabase.from("product_vendor_prices").select("unit_amount").eq("product_id", productId).maybeSingle();
    if (!price) return { error: "Edit the product and enter your price to GiftPing before sending it for review." };
    if (product.status !== "pending") resubmittedName = product.name;
    before = await captureProductSnapshot(supabase, productId, vendor.id);
  }
  // Deactivating is instant. Reactivating goes back through admin review ('pending') — the DB trigger
  // doesn't let a vendor set 'active' themselves.
  const { error } = await supabase
    .from("products")
    .update({ status: active ? "pending" : "inactive" })
    .eq("id", productId)
    .eq("vendor_id", vendor.id);

  if (error) return { error: "Couldn't update the product." };

  if (active) {
    const after = await captureProductSnapshot(supabase, productId, vendor.id);
    if (before && after) await recordProductChange({ actorId: user.id, productId, before, after });
    if (resubmittedName) await notifyProductReview(resubmittedName, vendor.business_name);
  }

  revalidatePath("/vendor/products");
  revalidatePath("/admin/products");
  return { success: true };
}

// ---------------------------------------------------------------------------
// Product images (upload itself is the /api/vendor/upload-image route handler)
// ---------------------------------------------------------------------------

export async function deleteProductImageAction(imageId: string): Promise<VendorActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in again to continue." };

  const supabase = await createClient();
  // RLS (owns_product) is what stops a vendor reaching another vendor's image row here.
  const { data: image } = await supabase
    .from("product_images")
    .select("id, product_id, storage_path, is_primary")
    .eq("id", imageId)
    .maybeSingle();
  if (!image) return { error: "Image not found." };

  const before = await captureProductSnapshot(supabase, image.product_id);
  const { error } = await supabase.from("product_images").delete().eq("id", imageId);
  if (error) return { error: "Couldn't remove the image." };

  if (image.storage_path) await removeProductImageFiles(image.storage_path);

  if (image.is_primary) {
    const { data: next } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", image.product_id)
      .order("sort_order")
      .limit(1)
      .maybeSingle();
    if (next) await supabase.from("product_images").update({ is_primary: true }).eq("id", next.id);
  }
  await syncProductThumbnail(supabase, image.product_id);
  await sendBackToReviewIfLive(supabase, image.product_id);

  const after = await captureProductSnapshot(supabase, image.product_id);
  if (before && after) {
    await recordProductChange({ actorId: user.id, productId: image.product_id, before, after });
  }

  revalidatePath("/vendor/products");
  return { success: true };
}

export async function setPrimaryImageAction(imageId: string): Promise<VendorActionResult> {
  const user = await getServerUser();
  if (!user) return { error: "Sign in again to continue." };

  const supabase = await createClient();
  const { data: image } = await supabase.from("product_images").select("id, product_id, is_primary").eq("id", imageId).maybeSingle();
  if (!image) return { error: "Image not found." };
  if (image.is_primary) return { success: true };

  const before = await captureProductSnapshot(supabase, image.product_id);
  await supabase.from("product_images").update({ is_primary: false }).eq("product_id", image.product_id);
  const { error } = await supabase.from("product_images").update({ is_primary: true }).eq("id", imageId);
  if (error) return { error: "Couldn't update the image." };

  await syncProductThumbnail(supabase, image.product_id);
  // The main photo is part of the listing, so swapping it puts a live product back in the review queue too.
  await sendBackToReviewIfLive(supabase, image.product_id);

  const after = await captureProductSnapshot(supabase, image.product_id);
  if (before && after) {
    await recordProductChange({ actorId: user.id, productId: image.product_id, before, after });
  }

  revalidatePath("/vendor/products");
  return { success: true };
}
