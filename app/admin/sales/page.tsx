import { SalesDashboard } from "@/components/admin/SalesDashboard";
import { requireRole } from "@/lib/auth/session";
import { parseSalesRange, previousSalesRange } from "@/lib/admin/sales-dashboard";
import { getAdminSales } from "@/lib/db/admin-sales";
import { localDateIn } from "@/lib/diary/recurrence";

export const metadata = { title: "Sales & economics — GiftPing Admin" };
export const dynamic = "force-dynamic";
export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const range = parseSalesRange(await searchParams);
  const today = localDateIn("Asia/Kolkata");
  const comparisonRange = range.error ? null : previousSalesRange(range.from, range.to);
  const [result, previous] = await Promise.all([
    range.error ? null : getAdminSales(range.from, range.to).then((summary) => ({ summary, error: null as string | null })).catch((error: unknown) => { console.error("Sales dashboard query failed", error); return { summary: null, error: error instanceof Error && error.message.startsWith("Too many records") ? error.message : "Could not load sales figures. Please try again." }; }),
    comparisonRange ? getAdminSales(comparisonRange.from, comparisonRange.to, { includePayoutPosition: false }).catch((error: unknown) => { console.error("Sales comparison query failed", error); return null; }) : null,
  ]);
  return <SalesDashboard range={range} today={today} result={result} previous={previous} comparisonRange={comparisonRange} />;
}
