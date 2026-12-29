"use client";
import { MetricInfo } from "@/components/ui/MetricInfo";

import { useMemo, useState } from "react";
import { formatCurrency } from "@/lib/utils/format";

type Day = { date: string; sales: number; orders: number };
type Bucket = { start: string; end: string; sales: number; orders: number };
const label = (b: Bucket) => b.start === b.end ? b.start : `${b.start} – ${b.end}`;
export function SalesTrend({ daily }: { daily: Day[] }) {
  const [metric, setMetric] = useState<"sales" | "orders">("sales");
  const [group, setGroup] = useState<1 | 7 | 30>(daily.length > 100 ? 7 : 1);
  const [selected, setSelected] = useState<number | null>(null);
  const buckets = useMemo(() => {
    const all: Bucket[] = [];
    for (let i = 0; i < daily.length; i += group) {
      const items = daily.slice(i, i + group);
      all.push({ start: items[0].date, end: items[items.length - 1].date, sales: items.reduce((a, d) => a + Math.round(d.sales * 100), 0) / 100, orders: items.reduce((a, d) => a + d.orders, 0) });
    }
    return all;
  }, [daily, group]);
  const peak = Math.max(1, ...buckets.map((b) => b[metric]));
  const active = selected === null ? null : buckets[selected] ?? null;
  const button = (isActive: boolean) => `rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${isActive ? "bg-brand-primary text-brand-on-primary shadow-sm" : "text-brand-muted hover:bg-brand-accent/60 hover:text-brand-dark"}`;
  return <div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><div className="inline-flex rounded-full bg-brand-accent/35 p-1" role="group" aria-label="Chart metric"><button type="button" aria-pressed={metric === "sales"} onClick={() => setMetric("sales")} className={button(metric === "sales")}>Order value</button><button type="button" aria-pressed={metric === "orders"} onClick={() => setMetric("orders")} className={button(metric === "orders")}>Orders</button></div><div className="inline-flex rounded-full bg-brand-accent/35 p-1" role="group" aria-label="Chart grouping">{([1, 7, 30] as const).map((n) => <button key={n} type="button" aria-pressed={group === n} onClick={() => { setGroup(n); setSelected(null); }} className={button(group === n)}>{n === 1 ? "Daily" : `${n} days`}</button>)}</div></div>
    <div className="mt-5 overflow-x-auto pb-1"><div className="flex h-40 items-end gap-1 border-b border-brand-dark/10" style={{ minWidth: `${Math.max(0, buckets.length * 14)}px` }}>{buckets.map((b, i) => { const value = b[metric]; const description = `${label(b)}: ${formatCurrency(b.sales)}, ${b.orders} ${b.orders === 1 ? "order" : "orders"}`; return <button key={b.start} type="button" aria-label={description} aria-pressed={selected === i} title={description} onClick={() => setSelected(i)} className={`min-w-[10px] flex-1 rounded-t transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary ${selected === i ? "bg-brand-primary" : "bg-brand-secondary/65 hover:bg-brand-secondary-dark"}`} style={{ height: `${Math.max(value ? 3 : 0.7, value / peak * 100)}%` }} />; })}</div></div>
    <div className="mt-2 flex justify-between gap-2 text-xs text-brand-muted"><span>{daily[0]?.date}</span><span>{daily.at(-1)?.date}</span></div>
    <p className="mt-4 min-h-5 text-sm text-brand-muted" aria-live="polite">{active ? <><span className="font-medium text-brand-dark">{label(active)}</span> · {formatCurrency(active.sales)} · {active.orders} {active.orders === 1 ? "order" : "orders"}</> : "Select a bar to explore that period."}</p>
    <details className="mt-3 border-t border-brand-dark/10 pt-3"><summary className="cursor-pointer text-xs font-medium text-brand-primary">View chart data</summary><div className="mt-3 max-h-60 overflow-auto"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-brand-surface text-brand-muted"><tr><th scope="col" className="py-2">Period</th><th scope="col" className="py-2 text-right">Orders</th><th scope="col" className="py-2 text-right">Booked value <MetricInfo term="Booked order value" /></th></tr></thead><tbody className="divide-y divide-brand-dark/10">{buckets.map((b) => <tr key={b.start}><td className="py-2">{label(b)}</td><td className="py-2 text-right tabular-nums">{b.orders}</td><td className="py-2 text-right tabular-nums">{formatCurrency(b.sales)}</td></tr>)}</tbody></table></div></details>
  </div>;
}
