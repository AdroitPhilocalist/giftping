"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { setStorefrontChoiceAction, setThemePreviewAction } from "@/lib/admin/theme-actions";
import type { StorefrontChoice } from "@/lib/theme/storefront-choice";

export function StorefrontThemeControl({ choice, liveLabel, scheduledLabel, previewLabel, unavailable }: {
  choice: StorefrontChoice;
  liveLabel: string;
  scheduledLabel: string;
  previewLabel: string | null;
  unavailable: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function run(next: StorefrontChoice | "preview") {
    setMessage("");
    startTransition(async () => {
      try {
        const result = next === "preview" ? await setThemePreviewAction("valentines") : await setStorefrontChoiceAction(next);
        if (result.error) return setMessage(result.error);
        if (next === "preview") router.push("/");
        else {
          setMessage("Storefront updated.");
          router.refresh();
        }
      } catch {
        setMessage("Could not complete the change. Refresh to check the current theme.");
      }
    });
  }

  return (
    <section className="rounded-card border border-brand-secondary/30 bg-brand-surface p-5 shadow-card" aria-labelledby="storefront-heading">
      <h2 id="storefront-heading" className="font-heading text-2xl text-brand-dark">Live storefront</h2>
      <p className="mt-1 text-sm text-brand-muted">
        {unavailable ? "Could not verify the live theme. Refresh to try again." : <>Visitors see <strong>{liveLabel}</strong>. {choice === "schedule" ? "Schedules are automatic." : "Manual selection is active."}</>}
      </p>
      {previewLabel ? <p className="mt-1 text-sm text-brand-secondary-dark">Your private preview is {previewLabel}. <Link href="/" className="underline">View storefront</Link></p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("preview")}>Preview Valentine’s privately</Button>
        <Button size="sm" disabled={pending || unavailable || choice === "valentines"} onClick={() => run("valentines")}>Activate Valentine’s now</Button>
        <Button size="sm" variant="secondary" disabled={pending || unavailable || choice === "native"} onClick={() => run("native")}>Use native now</Button>
        {choice !== "schedule" ? <Button size="sm" variant="secondary" disabled={pending || unavailable} onClick={() => run("schedule")}>Resume schedules</Button> : null}
      </div>
      {!unavailable && <p className="mt-3 text-xs text-brand-muted">
        {choice === "schedule" ? "Activating a theme now keeps it live until you resume schedules." : `Resuming schedules will show ${scheduledLabel} now. Your saved dates are preserved.`}
      </p>}
      <p role="status" className="text-sm text-brand-muted">{message}</p>
    </section>
  );
}
