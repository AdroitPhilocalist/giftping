import type { ReactNode } from "react";
import { DiaryBackButton } from "@/components/diary/DiaryBackButton";

// The diary is its own world: no site navbar, no footer and no trust strip. The root layout
// detects /diary server-side and drops them; this layout supplies the focus frame and the one
// small way back to the shop. DiaryDesk brings the paper, wood and handwriting with it.
export default function DiaryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="gp-diary-focus">
      <DiaryBackButton />
      {children}
    </div>
  );
}
