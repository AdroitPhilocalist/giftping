"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftToLine, ArrowRightToLine, ArrowUpRight, ChevronDown, CircleDollarSign, LayoutDashboard, Menu, PackageSearch, RotateCcw, Search, Settings, ShoppingBag, Store, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const groups = [
  { name: "Workspace", links: [
    { label: "Dashboard", href: "/vendor/dashboard", icon: LayoutDashboard, keywords: "overview home" },
    { label: "Products", href: "/vendor/products", icon: PackageSearch, keywords: "catalogue stock inventory" },
    { label: "Orders", href: "/vendor/orders", icon: ShoppingBag, keywords: "shipping" },
    { label: "Returns", href: "/vendor/returns", icon: RotateCcw, keywords: "refund" },
    { label: "Payouts", href: "/vendor/payouts", icon: CircleDollarSign, keywords: "payments settlement" },
  ] },
  { name: "Your boutique", links: [{ label: "Settings", href: "/vendor/settings", icon: Settings, keywords: "profile address account" }] },
];

export function VendorShell({ name, children }: { name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = groups.flatMap((g) => g.links).find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = groups.map((g) => ({ ...g, links: g.links.filter((item) => terms.every((term) => `${g.name} ${item.label} ${item.keywords}`.toLowerCase().includes(term))) })).filter((g) => g.links.length);
  const search = <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-brand-muted" aria-hidden="true" /><input type="search" aria-label="Find a vendor section" placeholder="Find a section" value={query} onChange={(event) => setQuery(event.target.value)} className="h-10 w-full rounded-xl border border-brand-dark/10 bg-brand-light pl-9 pr-3 text-sm text-brand-dark placeholder:text-brand-placeholder focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/25" /></div>;
  const links = (compact: boolean) => <nav aria-label="Vendor sections" className="space-y-4">{filtered.length ? filtered.map((group) => <div key={group.name}>{compact ? <span className="mx-auto mb-2 block h-px w-7 bg-brand-dark/10" aria-hidden="true" /> : <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-brand-muted">{group.name}</p>}<ul className="space-y-0.5">{group.links.map(({ label, href, icon: Icon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return <li key={href}><Link href={href} onClick={() => { setOpen(false); setQuery(""); }} aria-current={active ? "page" : undefined} aria-label={compact ? label : undefined} title={compact ? label : undefined} className={cn("flex min-h-10 items-center gap-3 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary/50", compact ? "justify-center px-2" : "px-3", active ? "bg-brand-primary text-brand-on-primary shadow-sm" : "text-brand-dark/80 hover:bg-brand-accent/55 hover:text-brand-primary")}><Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-brand-on-primary" : "text-brand-secondary-dark")} strokeWidth={1.7} aria-hidden="true" />{!compact && <span className="min-w-0 flex-1 truncate">{label}</span>}{active && !compact && <span className="h-1.5 w-1.5 rounded-full bg-brand-on-primary" aria-hidden="true" />}</Link></li>;
  })}</ul></div>) : <p className="px-2 py-3 text-sm text-brand-muted">No sections match “{query}”.</p>}</nav>;
  return <div className={cn("grid min-w-0 gap-5 lg:gap-7", collapsed ? "lg:grid-cols-[72px_minmax(0,1fr)]" : "lg:grid-cols-[256px_minmax(0,1fr)]")}>
    <div className="lg:hidden rounded-2xl border border-brand-dark/10 bg-brand-surface shadow-sm"><button type="button" aria-expanded={open} aria-controls="vendor-mobile-nav" onClick={() => { setOpen(!open); setQuery(""); }} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-primary text-brand-on-primary"><Menu className="h-[18px] w-[18px]" /></span><span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold uppercase tracking-[.16em] text-brand-muted">Vendor workspace</span><span className="block truncate text-sm font-medium text-brand-dark">{current?.label ?? "Navigation"}</span></span><span className="text-xs text-brand-muted">{open ? "Close" : "Menu"}</span>{open ? <X className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button><div id="vendor-mobile-nav" hidden={!open} className="space-y-4 border-t border-brand-dark/10 p-4">{search}{links(false)}<Link href="/" onClick={() => setOpen(false)} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-primary">Visit storefront <ArrowUpRight className="h-4 w-4" /></Link></div></div>
    <aside aria-label="Vendor navigation" className="hidden lg:sticky lg:top-28 lg:block lg:self-start"><div className="flex max-h-[calc(100dvh-8rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface shadow-card"><div className={cn("border-b border-brand-dark/10", collapsed ? "px-2 py-3" : "px-4 py-4")}><div className={cn("flex items-center gap-2.5", collapsed && "flex-col")}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-primary text-brand-on-primary"><Store className="h-[18px] w-[18px]" aria-hidden="true" /></span>{!collapsed && <div className="min-w-0 flex-1"><p className="truncate font-heading text-lg leading-none text-brand-dark" title={name}>{name}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.14em] text-brand-muted">Vendor workspace</p></div>}<button type="button" onClick={() => { setQuery(""); setCollapsed(!collapsed); }} aria-label={collapsed ? "Expand vendor navigation" : "Collapse vendor navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-brand-muted hover:bg-brand-accent/60 focus-visible:ring-2 focus-visible:ring-brand-secondary/40">{collapsed ? <ArrowRightToLine className="h-4 w-4" /> : <ArrowLeftToLine className="h-4 w-4" />}</button></div>{!collapsed && <div className="mt-4">{search}</div>}</div><div className={cn("min-h-0 overflow-y-auto py-4 [scrollbar-width:thin]", collapsed ? "px-2" : "px-3")}>{links(collapsed)}</div><div className={cn("border-t border-brand-dark/10", collapsed ? "p-2" : "px-4 py-3")}><Link href="/" aria-label={collapsed ? "Visit storefront" : undefined} title={collapsed ? "Visit storefront" : undefined} className={cn("flex min-h-9 items-center gap-2 rounded-lg text-xs font-medium text-brand-primary hover:bg-brand-accent/55", collapsed ? "justify-center" : "px-2")}><ArrowUpRight className="h-4 w-4 shrink-0" />{!collapsed && "Visit storefront"}</Link></div></div></aside>
    <div className="min-w-0">{children}</div>
  </div>;
}
