import { addDays, daysBetween, type ISODate } from "@/lib/diary/recurrence";
import { csvCell } from "@/lib/admin/settlement-csv";

/**
 * Product margin for fixed-price orders and commission for historical orders, before operating costs.
 * Refund reversals and the total amount returned to customers are shown separately.
 */
export interface RevenueReportOrder {
  total_amount: number | string;
  /** ISO timestamp */
  placed_at: string;
  items: { commission_amount: number | string; refunded_commission: number | string }[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function buildRevenueReportCsv(args: {
  from: ISODate;
  to: ISODate;
  orders: RevenueReportOrder[];
  /** total amount refunded to customers in the period (payments.amount + refunds.amount — the same figure the admin dashboard calls "Refunded") */
  refundsIssued: number;
  timeZone?: string;
}): string {
  const days = daysBetween(args.from, args.to) + 1;
  if (days < 1) throw new Error("`to` must be on or after `from`");
  const tz = args.timeZone ?? "Asia/Kolkata";
  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));

  const daily = new Map<ISODate, { orders: number; gmv: number; grossCommission: number; reversedCommission: number }>();
  for (let i = 0; i < days; i++) { const d = addDays(args.from, i); daily.set(d, { orders: 0, gmv: 0, grossCommission: 0, reversedCommission: 0 }); }

  let gmv = 0, grossCommission = 0, reversedCommission = 0;
  for (const order of args.orders) {
    const total = Number(order.total_amount);
    gmv += total;
    const orderGross = order.items.reduce((s, i) => s + Number(i.commission_amount), 0);
    const orderReversed = order.items.reduce((s, i) => s + Number(i.refunded_commission), 0);
    grossCommission += orderGross;
    reversedCommission += orderReversed;
    const bucket = daily.get(dayOf(order.placed_at));
    if (bucket) { bucket.orders += 1; bucket.gmv += total; bucket.grossCommission += orderGross; bucket.reversedCommission += orderReversed; }
  }
  const netCommission = grossCommission - reversedCommission;

  // Order counts are written as strings (like buildSettlementCsv's "Qty" column) — csvCell formats every
  // NUMBER as 2-decimal money, which would turn a count of 1 into "1.00".
  const lines: (string | number)[][] = [
    ["GiftPing — Platform Revenue Report"],
    ["From", args.from],
    ["To", args.to],
    ["Generated", new Date().toISOString()],
    [],
    ["Orders", String(args.orders.length)],
    ["Gross Merchandise Value (INR)", r2(gmv)],
    ["Product margin and historical commission (INR)", r2(grossCommission)],
    ["Margin and commission reversed by refunds (INR)", r2(reversedCommission)],
    ["Net product margin and historical commission (INR)", r2(netCommission)],
    ["Total refunds issued to customers (INR)", r2(args.refundsIssued)],
    [],
    ["Date", "Orders", "GMV (INR)", "Product margin / commission (INR)", "Net margin / commission (INR)"],
    ...[...daily.entries()].map(([date, d]) => [date, String(d.orders), r2(d.gmv), r2(d.grossCommission), r2(d.grossCommission - d.reversedCommission)]),
  ];
  // CRLF + BOM: opens cleanly in Excel, same as buildSettlementCsv.
  return "﻿" + lines.map((row) => row.map((c) => csvCell(c)).join(",")).join("\r\n") + "\r\n";
}
