import type { ReactNode } from "react";
import { DiaryBackButton } from "@/components/diary/DiaryBackButton";
import { ReminderDefaultsProvider } from "@/components/diary/ReminderDefaultsProvider";
import { getReminderDefaults } from "@/lib/diary/reminder-settings-server";

// The diary is its own world: no site navbar, no footer and no trust strip. The root layout
// detects /diary server-side and drops them; this layout supplies the focus frame and the one
// small way back to the shop. DiaryDesk brings the paper, wood and handwriting with it.
export default async function DiaryLayout({ children }: { children: ReactNode }) {
  const days = await getReminderDefaults();
  return (
    <div className="gp-diary-focus">
      <DiaryBackButton />
      <ReminderDefaultsProvider days={days}>{children}</ReminderDefaultsProvider>
    </div>
  );
}
