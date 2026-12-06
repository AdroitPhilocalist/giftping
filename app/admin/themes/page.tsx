import Link from "next/link";
import { PartyPopper } from "lucide-react";
import { ThemePreviewPanel } from "@/components/admin/ThemePreviewPanel";
import { ThemeScheduleDialog, type ThemeScheduleFormValues } from "@/components/admin/ThemeScheduleDialog";
import { ThemeScheduleRowActions } from "@/components/admin/ThemeScheduleRowActions";
import { Badge } from "@/components/ui/Badge";
import { istDate } from "@/lib/admin/coupons";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/db/server";
import { resolveTheme, schedulableThemes, THEMES } from "@/lib/theme/themes";
import { getThemePreviewOverride } from "@/lib/theme/preview";
import { getStorefrontChoice } from "@/lib/db/themes";
import { StorefrontThemeControl } from "@/components/admin/StorefrontThemeControl";
import { resolveScheduledThemeId, themeScheduleStatus } from "@/lib/theme/schedule";
import { getHomeAnimations } from "@/lib/home/animation-settings";
import { AnimationSwitches } from "@/components/admin/AnimationSwitches";
import { getValentineMotion } from "@/lib/theme/valentine-motion-settings";
import { saveValentineMotion } from "@/lib/admin/valentine-motion-action";
import { HomeAnimationSettings } from "@/components/admin/HomeAnimationSettings";

export const metadata = { title: "Themes — GiftPing Admin" };
const VARIANT = { live: "primary", paused: "neutral", scheduled: "gold", expired: "neutral" } as const;

export default async function AdminThemesPage() {
  await requireRole("admin");
  const [{ data: schedules, error: scheduleError }, previewing, homeAnimationSettings, valentineMotion, storefront] = await Promise.all([
    // The admin's own session: RLS (is_admin) lets them see paused/scheduled/expired rows the public can't.
    (await createClient()).from("site_themes").select("*").order("starts_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }),
    getThemePreviewOverride(),
    getHomeAnimations(),
    getValentineMotion(),
    getStorefrontChoice(),
  ]);
  const festivals = schedulableThemes();
  const windows = (schedules ?? []).map((row) => ({
    id: row.id, themeId: row.theme_id, startsAt: row.starts_at, endsAt: row.ends_at,
    isActive: row.is_active, createdAt: row.created_at,
  }));
  const scheduled = resolveTheme(resolveScheduledThemeId(windows));
  const live = storefront.choice === "schedule" ? scheduled : resolveTheme(storefront.choice);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl text-brand-dark">Themes</h1>
        <p className="mt-1 text-sm text-brand-muted">
          The native look is GiftPing&apos;s everyday theme. A festival theme sits on top of it for a set window (like Christmas) and turns itself on and off by date — nothing to remember on the day.
        </p>
      </div>

      <StorefrontThemeControl choice={storefront.choice} liveLabel={live.label} scheduledLabel={scheduled.label}
        previewLabel={previewing ? resolveTheme(previewing).label : null} unavailable={storefront.error || Boolean(scheduleError)} />
      <AnimationSwitches
        title="Valentine’s Day motion"
        description="Choose the effects for the Valentine’s theme. Visitors who prefer reduced motion see the still designs."
        initial={valentineMotion.effects}
        loadError={valentineMotion.error}
        options={[
          { key: "letterArrival", label: "Letter arrival", description: "The sealed envelope settles into place on the homepage." },
          { key: "petals", label: "Drifting petals", description: "Rose petals drift briefly along the edge of the homepage and browsing banners." },
          { key: "sealGlint", label: "Wax seal glint", description: "Light sweeps over a product card’s wax seal on hover or keyboard focus." },
        ]}
        savedMessage="Saved. These settings apply when the Valentine’s theme is shown."
        saveAction={saveValentineMotion}
      />

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-xl text-brand-dark">Scheduled themes</h2>
          {festivals.length > 0 ? <ThemeScheduleDialog themes={festivals} windows={windows} manual={storefront.choice !== "schedule"} /> : null}
        </div>

        {scheduleError ? <p role="alert" className="mt-4 text-sm text-brand-muted">Could not load the theme schedules.</p> : festivals.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-card border border-dashed border-brand-dark/15 p-10 text-center">
            <PartyPopper className="h-8 w-8 text-brand-dark/25" />
            <p className="max-w-sm text-sm text-brand-muted">
              No festival theme has been built yet — the panel above lets you see the mechanism with the demo themes. Ask for one (Christmas, Diwali…) and it will appear here to schedule, with its own artwork and colours, once it&apos;s built.
            </p>
            <Link href="/design" className="text-xs font-medium text-brand-secondary-dark underline underline-offset-2">See the live style sheet</Link>
          </div>
        ) : !schedules || schedules.length === 0 ? (
          <p className="mt-4 rounded-card border border-dashed border-brand-dark/15 p-10 text-center text-sm text-brand-muted">No saved festival schedules.</p>
        ) : (
          <ul className="mt-4 divide-y divide-brand-dark/10 overflow-hidden rounded-card border border-brand-dark/10 bg-brand-surface">
            {schedules.map((s) => {
              const status = themeScheduleStatus({ isActive: s.is_active, startsAt: s.starts_at, endsAt: s.ends_at });
              const label = resolveTheme(s.theme_id).label;
              const form: ThemeScheduleFormValues = { id: s.id, themeId: s.theme_id, note: s.note ?? "", startsOn: istDate(s.starts_at), endsOn: istDate(s.ends_at), isActive: s.is_active };
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-brand-dark">
                      {label} <Badge variant={VARIANT[status]}>{status === "live" ? "Within dates" : status}</Badge>
                    </p>
                    <p className="text-xs text-brand-muted">
                      {[s.note, s.starts_at && `from ${istDate(s.starts_at)}`, s.ends_at && `until ${istDate(s.ends_at)}`].filter(Boolean).join(" · ") || "No dates set — runs until paused."}
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <ThemeScheduleDialog themes={festivals} windows={windows} manual={storefront.choice !== "schedule"} initial={form} />
                    <ThemeScheduleRowActions id={s.id} active={s.is_active} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <ThemePreviewPanel themes={Object.values(THEMES)} previewing={previewing} />
      <HomeAnimationSettings initial={homeAnimationSettings.animations} loadError={homeAnimationSettings.error} />
    </div>
  );
}
