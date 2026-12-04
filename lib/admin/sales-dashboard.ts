import { addDays, daysBetween, localDateIn, parseISODate } from "@/lib/diary/recurrence";
import { csvCell } from "@/lib/admin/settlement-csv";

type Params = Record<string, string | string[] | undefined>;
export function parseSalesRange(params: Params, today = localDateIn("Asia/Kolkata")) {
  const hasRange = params.from !== undefined || params.to !== undefined;
  const from = hasRange ? (typeof params.from === "string" ? params.from : "") : addDays(today, -29);
  const to = hasRange ? (typeof params.to === "string" ? params.to : "") : today;
  const error = !parseISODate(from) || !parseISODate(to) || from < "1901-01-01" ? "Choose valid start and end dates."
    : from > to ? "The start date must be on or before the end date."
    : to > today ? "The end date cannot be in the future."
    : daysBetween(from, to) > 365 ? "Choose a period of at most 366 days." : null;
  return { from, to, error };
}

/** The immediately preceding period has the same number of India calendar days. */
export function previousSalesRange(from: string, to: string) {
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}

export type SalesLine = { productId: string | null; productName: string; vendorId: string; vendorName: string; quantity: number; total: number; discount: number; vendorAmount: number | null; margin: number | null; model: string | null };
export type SalesOrder = { id: string; placedAt: string; status: string; total: number; discount: number; delivery: number; wrapping: number; tax: number; items: SalesLine[] };
export type MoneyEvent = { amount: number; at: string };
export type SalesData = { orders: SalesOrder[]; refunds: MoneyEvent[]; settlements: MoneyEvent[] };
export type SalesSummary = ReturnType<typeof summariseSales> & { payoutPosition?: { payable: number; inHold: number } };
const round = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;
const addMoney = (a: number, b: number) => (Math.round(a * 100) + Math.round(b * 100)) / 100;

/** Booking-cohort figures are gross snapshots, not cash, profit, or net of later refunds. */
export function summariseSales(data: SalesData, from: string, to: string) {
  const daily = new Map<string, { date: string; orders: number; sales: number }>();
  for (let day = from; day <= to; day = addDays(day, 1)) daily.set(day, { date: day, orders: 0, sales: 0 });
  const products = new Map<string, { id: string | null; name: string; vendor: string; units: number; sales: number }>();
  const vendors = new Map<string, { id: string; name: string; units: number; sales: number }>();
  const statuses: Record<string, number> = {};
  let sales = 0, discount = 0, tax = 0, delivery = 0, wrapping = 0, vendorAmount = 0, margin = 0, missingFinancials = 0, units = 0, cancelled = 0, discountedOrders = 0;
  for (const order of data.orders) {
    sales = addMoney(sales, order.total); discount = addMoney(discount, order.discount); tax = addMoney(tax, order.tax); delivery = addMoney(delivery, order.delivery); wrapping = addMoney(wrapping, order.wrapping);
    if (["cancelled", "refunded"].includes(order.status)) cancelled++;
    statuses[order.status] = (statuses[order.status] ?? 0) + 1;
    if (order.discount > 0) discountedOrders++;
    const day = daily.get(localDateIn("Asia/Kolkata", new Date(order.placedAt)));
    if (day) { day.orders++; day.sales = addMoney(day.sales, order.total); }
    // An order without item rows cannot support a reliable financial breakdown.
    if (order.items.length === 0) missingFinancials++;
    for (const item of order.items) {
      units += item.quantity;
      if (item.vendorAmount === null || item.margin === null) missingFinancials++;
      else { vendorAmount = addMoney(vendorAmount, item.vendorAmount); margin = addMoney(margin, item.margin); }
      const netItem = addMoney(item.total, -item.discount);
      const pk = item.productId ?? `${item.vendorId}:${item.productName}`;
      const p = products.get(pk) ?? { id: item.productId, name: item.productName, vendor: item.vendorName, units: 0, sales: 0 };
      p.units += item.quantity; p.sales = addMoney(p.sales, netItem); products.set(pk, p);
      const v = vendors.get(item.vendorId) ?? { id: item.vendorId, name: item.vendorName, units: 0, sales: 0 };
      v.units += item.quantity; v.sales = addMoney(v.sales, netItem); vendors.set(item.vendorId, v);
    }
  }
  const rank = <T extends { name: string; sales: number; units: number }>(items: Iterable<T>, by: "sales" | "units") => [...items].map((x) => ({ ...x, sales: round(x.sales) })).sort((a, b) => b[by] - a[by] || a.name.localeCompare(b.name)).slice(0, 20);
  return { orderCount: data.orders.length, sales: round(sales), average: data.orders.length ? round(sales / data.orders.length) : 0, units, cancelled, statuses, discountedOrders, discount: round(discount), tax: round(tax), delivery: round(delivery), wrapping: round(wrapping), vendorAmount: round(vendorAmount), margin: round(margin), missingFinancials, refunds: data.refunds.reduce((sum, r) => addMoney(sum, r.amount), 0), refundCount: data.refunds.length, payouts: data.settlements.reduce((sum, s) => addMoney(sum, s.amount), 0), payoutCount: data.settlements.length, daily: [...daily.values()].map((d) => ({ ...d, sales: round(d.sales) })), products: rank(products.values(), "sales"), productsByUnits: rank(products.values(), "units"), vendors: rank(vendors.values(), "sales"), vendorsByUnits: rank(vendors.values(), "units") };
}

export function salesDashboardCsv(summary: SalesSummary, from: string, to: string, previous?: SalesSummary | null) {
  const previousRange = previousSalesRange(from, to);
  const rows: (string | number)[][] = [
    ["GiftPing sales dashboard"], ["From (IST)", from], ["To (IST)", to], ["Basis", "Booked orders by placement date; includes orders later cancelled or refunded. Refunds and payouts by event date."], [],
    ["Metric", "Amount or count"], ["Paid orders booked", String(summary.orderCount)], ["Booked order value (INR)", summary.sales], ["Average booked order (INR)", summary.average], ["Units booked", String(summary.units)], ["Orders now cancelled or refunded", String(summary.cancelled)],
    ["Order discounts (INR)", summary.discount], ["Customer GST recorded (INR)", summary.tax], ["Delivery charges (INR)", summary.delivery], ["Gift wrap charges (INR)", summary.wrapping], ["Gross vendor amount booked (INR)", summary.missingFinancials ? "Unavailable - missing financial snapshots" : summary.vendorAmount], ["Gross product margin / legacy commission booked (INR)", summary.missingFinancials ? "Unavailable - missing financial snapshots" : summary.margin], ["Missing item or financial records", String(summary.missingFinancials)], ["Refunds recorded in period (INR)", summary.refunds], ["Settlements marked paid in period (INR)", summary.payouts],
    ...(summary.payoutPosition ? [["Current payable to vendors (all time) (INR)", summary.payoutPosition.payable], ["Current vendor payouts on hold (all time) (INR)", summary.payoutPosition.inHold]] : []), [],
    ["Previous comparable period (IST)", `${previousRange.from} to ${previousRange.to}`],
    ...(previous ? [["Previous paid orders booked", String(previous.orderCount)], ["Previous booked order value (INR)", previous.sales], ["Previous gross vendor amount (INR)", previous.missingFinancials ? "Unavailable - missing financial snapshots" : previous.vendorAmount], ["Previous gross product margin (INR)", previous.missingFinancials ? "Unavailable - missing financial snapshots" : previous.margin], ["Previous refunds recorded (INR)", previous.refunds], ["Previous settlements marked paid (INR)", previous.payouts]] : [["Comparison", "Unavailable"]]), [],
    ["Day (IST)", "Paid orders booked", "Booked order value (INR)"], ...summary.daily.map((d) => [d.date, String(d.orders), d.sales]),
    [], ["Top products by booked value (up to 20)"], ["Product", "Vendor", "Units booked", "Product sales after item discount (INR)"], ...summary.products.map((p) => [p.name, p.vendor, String(p.units), p.sales]),
    [], ["Top vendors by booked value (up to 20)"], ["Vendor", "Units booked", "Product sales after item discount (INR)"], ...summary.vendors.map((v) => [v.name, String(v.units), v.sales]),
  ];
  return "\ufeff" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
