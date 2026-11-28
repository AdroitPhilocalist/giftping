import Image from "next/image";
import { Store } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * A boutique's mark for the admin portal: its uploaded logo in a soft ring, or a monogram built from the business name when no
 * logo has been uploaded. Deliberately small and quiet — it sits beside the vendor's name everywhere an admin needs to tell one
 * boutique from another, so a name that looked like another name in a dense table becomes easy to place at a glance.
 */
type VendorMarkSize = "xs" | "sm" | "md";

const MARK_SIZES: Record<VendorMarkSize, { box: string; monogram: string; icon: string; sizes: string }> = {
  xs: { box: "h-5 w-5", monogram: "text-[10px]", icon: "h-3 w-3", sizes: "24px" },
  sm: { box: "h-7 w-7", monogram: "text-[11px]", icon: "h-3.5 w-3.5", sizes: "32px" },
  md: { box: "h-10 w-10", monogram: "text-sm", icon: "h-4 w-4", sizes: "48px" },
};

/** "Lumière Keepsakes" → "LK", "The Boutique" → "TB", "Riya" → "RI". Diacritics are folded so a monogram is never a missing glyph. */
export function vendorMonogram(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\s+/)
    .filter((word) => /[A-Za-z0-9]/.test(word));
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function VendorMark({
  url,
  name,
  size = "sm",
  className,
}: {
  url: string | null | undefined;
  name: string;
  size?: VendorMarkSize;
  className?: string;
}) {
  const s = MARK_SIZES[size];
  const monogram = vendorMonogram(name);

  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-accent font-heading font-semibold uppercase tracking-[-0.01em] text-brand-secondary-dark ring-1 ring-brand-dark/10",
        s.box,
        className,
      )}
      title={name}
    >
      {url ? (
        <Image src={url} alt="" fill sizes={s.sizes} className="object-cover" />
      ) : monogram ? (
        <span aria-hidden="true" className={cn("leading-none", s.monogram)}>{monogram}</span>
      ) : (
        <Store className={s.icon} strokeWidth={1.7} aria-hidden="true" />
      )}
    </span>
  );
}

/**
 * Mark + name, for the places that show a vendor rather than just a logo. `nameClassName` lets the caller keep the surrounding
 * type hierarchy (a card heading, a muted meta line, a plain table cell) while the mark stays the same.
 */
export function VendorIdentity({
  name,
  logoUrl,
  size = "sm",
  subtitle,
  className,
  nameClassName,
}: {
  name: string;
  logoUrl: string | null | undefined;
  size?: VendorMarkSize;
  subtitle?: string;
  className?: string;
  nameClassName?: string;
}) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <VendorMark url={logoUrl} name={name} size={size} />
      <span className="min-w-0">
        <span className={cn("block truncate font-medium text-brand-dark", nameClassName)}>{name}</span>
        {subtitle ? <span className="block truncate text-xs text-brand-muted">{subtitle}</span> : null}
      </span>
    </span>
  );
}
