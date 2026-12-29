"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";

import { Eye, Image as ImageIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { ProductImage } from "@/components/shop/ProductImage";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  describeEngraving,
  diffProductSnapshots,
  summariseProductReview,
  type ProductDiff,
  type ProductFieldChange,
  type ProductImageChange,
  type ProductReviewAuditRow,
  type ProductSnapshot,
  type ProductVariantChange,
  type ProductVariantSnapshot,
} from "@/lib/catalog/product-review";
import { formatCurrency } from "@/lib/utils/format";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The reviewer's "what am I actually approving?" panel. It compares the current pending product with
 * the state before the first vendor edit since the last approval, so multiple saves cannot hide an
 * earlier change. New products (and older submissions with no snapshot) get the full current listing.
 */
export function ProductReviewDetails({
  history,
  current,
  everApproved,
  live = false,
}: {
  history: ProductReviewAuditRow[];
  current: ProductSnapshot | null;
  everApproved: boolean;
  live?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const summary = summariseProductReview(history);
  const after = current ?? summary?.after ?? null;

  const status = live ? "Live listing" : !everApproved
    ? "New listing"
    : summary
      ? `${plural(summary.editCount, "save or resubmission", "saves or resubmissions")} since its last approval`
      : "Listing resubmitted for review";

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-dark/10 bg-brand-light/55 px-3 py-2.5">
      <div>
        <p className="text-sm font-medium text-brand-dark">{status}</p>
        <p className="text-xs text-brand-muted">
          {after ? "Review the complete listing, photos, variants and any before/after changes." : "Open the submission to see the captured review record."}
        </p>
      </div>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <Eye className="h-4 w-4" aria-hidden="true" /> View details
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Product review" description={status} className="max-h-[calc(100vh-2rem)] max-w-4xl overflow-y-auto">
        <ProductReviewContent history={history} current={current} everApproved={everApproved} />
      </Modal>
    </div>
  );
}

function ProductReviewContent({
  history,
  current,
  everApproved,
}: {
  history: ProductReviewAuditRow[];
  current: ProductSnapshot | null;
  everApproved: boolean;
}) {
  const summary = summariseProductReview(history);
  const after = current ?? summary?.after ?? null;

  if (!after) {
    return (
      <p className="mt-3 rounded-xl border border-dashed border-brand-dark/15 bg-brand-light/50 p-3 text-xs text-brand-muted">
        No change details were captured for this submission.
      </p>
    );
  }

  if (!everApproved) {
    return (
      <section className="mt-4 rounded-xl border border-brand-dark/10 bg-brand-light/50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">New product submission</h3>
          <p className="text-xs text-brand-muted">
            {summary ? `${plural(summary.editCount, "save")} · latest ${formatDate(summary.latestChangedAt)}` : "First submission"}
          </p>
        </div>
        <p className="mt-1 text-xs text-brand-muted">There is no previously approved version to compare against.</p>
        <SnapshotDetails snapshot={after} />
      </section>
    );
  }

  if (!summary?.before) {
    return (
      <section className="mt-4 rounded-xl border border-brand-dark/10 bg-brand-light/50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Current listing</h3>
          <p className="text-xs text-brand-muted">No before/after snapshot was captured for this edit — showing the current listing</p>
        </div>
        <SnapshotDetails snapshot={after} />
      </section>
    );
  }

  const diff = diffProductSnapshots(summary.before, after);
  return (
    <section className="mt-4 rounded-xl border border-brand-dark/10 bg-brand-light/50 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Changes since the last approval</h3>
        <p className="text-xs text-brand-muted">
          {plural(summary.editCount, "save")} · latest {formatDate(summary.latestChangedAt)}
        </p>
      </div>
      {diff.hasChanges ? (
        <DiffView diff={diff} />
      ) : (
        <p className="mt-3 rounded-lg border border-dashed border-brand-dark/15 p-3 text-sm text-brand-muted">
          No content changes — the vendor resubmitted this listing for review.
        </p>
      )}
      {summary.before.vendorPrice === undefined && after.vendorPrice !== undefined ? (
        <p className="mt-3 text-xs text-brand-muted">Vendor prices were not captured in the older review history, so the previous amount cannot be recovered from these records.</p>
      ) : null}
      <div className="mt-4 rounded-lg border border-brand-dark/10 bg-brand-surface/70 p-3">
        <h4 className="text-sm font-medium text-brand-dark">Current product details</h4>
        <SnapshotDetails snapshot={after} />
      </div>
    </section>
  );
}

function DiffView({ diff }: { diff: ProductDiff }) {
  return (
    <div className="mt-3 space-y-5">
      {diff.fields.length > 0 ? (
        <DiffGroup title="Details">
          <div className="space-y-3">
            {diff.fields.map((field) => (
              <FieldDiff key={field.key} field={field} />
            ))}
          </div>
        </DiffGroup>
      ) : null}

      {diff.variants.length > 0 ? (
        <DiffGroup title={`Variants (${diff.variants.length})`}>
          <ul className="space-y-2">
            {diff.variants.map((variant) => (
              <VariantDiff key={variant.id} change={variant} />
            ))}
          </ul>
        </DiffGroup>
      ) : null}

      {diff.attributes.length > 0 ? (
        <DiffGroup title="Specifications">
          <ul className="space-y-2">
            {diff.attributes.map((attribute) => (
              <li key={attribute.id} className="grid gap-1 text-sm sm:grid-cols-[150px_1fr] sm:gap-3">
                <span className="text-xs font-medium text-brand-muted">{attribute.label}</span>
                <p className="break-words text-brand-dark/80">
                  <span className="text-brand-muted line-through">{attribute.before}</span>
                  <span className="mx-2 text-brand-dark/30">→</span>
                  <span className="font-medium text-brand-dark">{attribute.after}</span>
                </p>
              </li>
            ))}
          </ul>
        </DiffGroup>
      ) : null}

      {diff.images.length > 0 ? (
        <DiffGroup title="Photos">
          <ul className="flex flex-wrap gap-3">
            {diff.images.map((image) => (
              <ImageDiff key={`${image.kind}-${image.id}`} change={image} />
            ))}
          </ul>
        </DiffGroup>
      ) : null}
    </div>
  );
}

function DiffGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{title}</h4>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function FieldDiff({ field }: { field: ProductFieldChange }) {
  if (field.multiline) {
    return (
      <div>
        <p className="text-xs font-medium text-brand-muted">{field.label}</p>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Before</p>
            <p className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-red-200/70 bg-red-50 p-2 text-xs text-red-800">
              {field.before}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-primary">After</p>
            <p className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-brand-primary/20 bg-brand-primary/10 p-2 text-xs text-brand-dark">
              {field.after}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-1 text-sm sm:grid-cols-[150px_1fr] sm:gap-3">
      <span className="text-xs font-medium text-brand-muted">{field.label}</span>
      <p className="break-words text-brand-dark/80">
        <span className="text-brand-muted line-through">{field.before}</span>
        <span className="mx-2 text-brand-dark/30">→</span>
        <span className="font-medium text-brand-dark">{field.after}</span>
      </p>
    </div>
  );
}

function VariantDiff({ change }: { change: ProductVariantChange }) {
  const badge =
    change.kind === "added"
      ? "bg-brand-primary/10 text-brand-primary"
      : change.kind === "removed"
        ? "bg-red-50 text-red-700"
        : "bg-brand-secondary/15 text-brand-secondary-dark";
  const label = change.kind === "added" ? "Added" : change.kind === "removed" ? "Removed" : "Changed";

  return (
    <li className="rounded-lg border border-brand-dark/10 bg-brand-surface/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-brand-dark">{change.label}</p>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${badge}`}>{label}</span>
      </div>
      {change.kind === "changed" ? (
        <div className="mt-2 space-y-2">
          {change.fields.map((field) => (
            <FieldDiff key={field.key} field={field} />
          ))}
        </div>
      ) : (
        <VariantSummary variant={(change.after ?? change.before)!} />
      )}
    </li>
  );
}

function VariantSummary({ variant }: { variant: ProductVariantSnapshot }) {
  return (
    <p className="mt-1 text-xs text-brand-muted">
      Customer price adjustment {formatCurrency(variant.priceAdjustment)} <MetricInfo term="Customer price adjustment" /> · vendor price adjustment {variant.vendorPriceAdjustment == null ? "not recorded" : formatCurrency(variant.vendorPriceAdjustment)} <MetricInfo term="Vendor price adjustment" /> · {plural(variant.stockQuantity, "unit")} in stock
    </p>
  );
}

function ImageDiff({ change }: { change: ProductImageChange }) {
  const canShowImage = change.kind !== "removed" && change.image !== null;
  return (
    <li className="w-24">
      {canShowImage && change.image ? (
        <ProductImage
          src={change.image.thumbUrl ?? change.image.url}
          alt={change.image.altText ?? "Product photo"}
          className="aspect-square w-24 rounded-lg border border-brand-dark/10"
          sizes="96px"
        />
      ) : (
        <div className="flex aspect-square w-24 items-center justify-center rounded-lg border border-dashed border-brand-dark/15 bg-brand-light text-brand-dark/25">
          <ImageIcon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <span className="mt-1 block text-xs font-medium text-brand-muted">{change.label}</span>
    </li>
  );
}

function SnapshotDetails({ snapshot }: { snapshot: ProductSnapshot }) {
  const rows: Array<[string, string]> = [
    ["Category", snapshot.categoryName || "—"],
    ["Product type", snapshot.productTypeName || "—"],
    ["Vendor price", snapshot.vendorPrice === undefined ? "Not recorded" : snapshot.vendorPrice === null ? "Not provided" : formatCurrency(snapshot.vendorPrice)],
    ["Vendor GST rate", snapshot.vendorGstRate === undefined ? "Not recorded" : snapshot.vendorGstRate === null ? "Not provided" : `${snapshot.vendorGstRate}%`],
    ["Regular price", formatCurrency(snapshot.basePrice)],
    ["Sale price", snapshot.salePrice === null ? "No sale price" : formatCurrency(snapshot.salePrice)],
    ["Stock", String(snapshot.stockQuantity)],
    ["SKU", snapshot.sku || "—"],
    ["Weight", snapshot.weightGrams === null ? "—" : `${snapshot.weightGrams} g`],
    ["Product GST rate", `${snapshot.gstRate}%`],
    ["HSN code", snapshot.hsnCode || "—"],
    ["Search tags", snapshot.tags.join(", ") || "None"],
    ["Occasions", snapshot.occasionTags.join(", ") || "None"],
    ["Recipients", snapshot.recipientTags.join(", ") || "None"],
    ["Personalisation", describeEngraving(snapshot.engraving)],
  ];

  return (
    <div className="mt-3 space-y-4">
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[110px_1fr] gap-2">
            <dt className="text-brand-muted">{label} <MetricInfo term={label === "Regular price" ? "MRP" : label === "Sale price" ? "Selling price" : label === "Product GST rate" ? "Customer sale GST rate" : label} /></dt>
            <dd className="break-words text-brand-dark/80">{value}</dd>
          </div>
        ))}
      </dl>

      <SnapshotText label="Short description" value={snapshot.shortDescription} />
      <SnapshotText label="Description" value={snapshot.description} />

      <SnapshotGroup title={`Variants (${snapshot.variants.length})`}>
        {snapshot.variants.length === 0 ? (
          <p className="text-xs text-brand-muted">No variants.</p>
        ) : (
          <ul className="space-y-1.5">
            {snapshot.variants.map((variant) => (
              <li key={variant.id} className="rounded-lg border border-brand-dark/10 bg-brand-surface/70 px-3 py-2">
                <p className="text-sm font-medium text-brand-dark">
                  {variant.name}: {variant.value}
                </p>
                <p className="text-xs text-brand-muted">
                  Customer adjustment {formatCurrency(variant.priceAdjustment)} <MetricInfo term="Customer price adjustment" /> · vendor adjustment {variant.vendorPriceAdjustment == null ? "not recorded" : formatCurrency(variant.vendorPriceAdjustment)} <MetricInfo term="Vendor price adjustment" /> · {plural(variant.stockQuantity, "unit")} in stock
                </p>
              </li>
            ))}
          </ul>
        )}
      </SnapshotGroup>

      <SnapshotGroup title="Specifications">
        {snapshot.attributes.length === 0 ? (
          <p className="text-xs text-brand-muted">No specifications.</p>
        ) : (
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {snapshot.attributes.map((attribute) => (
              <div key={attribute.id} className="grid grid-cols-[110px_1fr] gap-2">
                <dt className="text-brand-muted">{attribute.label}</dt>
                <dd className="break-words text-brand-dark/80">{attribute.values.join(", ")}</dd>
              </div>
            ))}
          </dl>
        )}
      </SnapshotGroup>

      <SnapshotGroup title={`Photos (${snapshot.images.length})`}>
        {snapshot.images.length === 0 ? (
          <p className="text-xs text-brand-muted">No photos.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {snapshot.images.map((image) => (
              <li key={image.id} className="relative w-24">
                <ProductImage
                  src={image.thumbUrl ?? image.url}
                  alt={image.altText ?? "Product photo"}
                  className="aspect-square w-24 rounded-lg border border-brand-dark/10"
                  sizes="96px"
                />
                {image.isPrimary ? (
                  <span className="absolute left-1 top-1 rounded-full bg-brand-secondary px-1.5 py-0.5 text-xs font-semibold text-brand-dark">
                    Main
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SnapshotGroup>
    </div>
  );
}

function SnapshotText({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{label}</p>
      <p className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-brand-dark/10 bg-brand-surface/70 p-2 text-sm text-brand-dark/75">
        {value || "—"}
      </p>
    </div>
  );
}

function SnapshotGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{title}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
