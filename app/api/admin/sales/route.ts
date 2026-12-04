import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/session";
import { parseSalesRange, previousSalesRange, salesDashboardCsv } from "@/lib/admin/sales-dashboard";
import { getAdminSales } from "@/lib/db/admin-sales";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const user = await getServerUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: user ? 403 : 401 });
  const url = new URL(request.url);
  const range = parseSalesRange({ from: url.searchParams.get("from") ?? "", to: url.searchParams.get("to") ?? "" });
  if (range.error) return NextResponse.json({ error: range.error }, { status: 400 });
  try {
    const comparison = previousSalesRange(range.from, range.to);
    const [summary, previous] = await Promise.all([getAdminSales(range.from, range.to), getAdminSales(comparison.from, comparison.to, { includePayoutPosition: false }).catch((error: unknown) => { console.error("Sales comparison export failed", error); return null; })]);
    return new NextResponse(salesDashboardCsv(summary, range.from, range.to, previous), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="giftping-sales-${range.from}-to-${range.to}.csv"`, "cache-control": "private, no-store" } });
  } catch (error) {
    console.error("Sales export failed", error);
    return NextResponse.json({ error: "Could not prepare this report. Try a shorter period or contact support." }, { status: 500 });
  }
}
