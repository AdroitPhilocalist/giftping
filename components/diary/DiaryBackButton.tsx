import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * The diary's only chrome: one small, quiet way back to the shop.
 *
 * It is fixed so it stays available while the book is turned, and the sample
 * diary's banner (components/diary/preview/PreviewBanner.tsx) leaves room above
 * itself so this never covers it.
 */
export function DiaryBackButton() {
  return (
    <Link href="/" className="gp-diary-back" aria-label="Back to the shop">
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Back</span>
    </Link>
  );
}
