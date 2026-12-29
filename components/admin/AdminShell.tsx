"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftToLine, ArrowRightToLine, ArrowUpRight, BarChart3, Building2,
  BellRing, ChevronDown, CircleDollarSign, Gift, GiftIcon, Image, LayoutDashboard, Mail,
  Menu, PackageSearch, Palette, RotateCcw, Search, Shapes, ShoppingBag,
  Sparkles, Store, Tag, Tags, Truck, Users, X, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

type NavItem = { label: string; href: string; icon: LucideIcon; keywords?: string };
type NavGroup = { label: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  { label: "Workspace", items: [
    { label: "Overview", href: "/admin/dashboard", icon: LayoutDashboard, keywords: "dashboard home analytics" },
    { label: "Sales", href: "/admin/sales", icon: BarChart3, keywords: "revenue economics reports margin refunds" },
    { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
    { label: "Delivery", href: "/admin/delivery", icon: Truck, keywords: "shipping courier shiprocket rates charges" },
    { label: "Returns", href: "/admin/returns", icon: RotateCcw, keywords: "refunds" },
    { label: "Payouts", href: "/admin/settlements", icon: CircleDollarSign, keywords: "settlements payments" },
  ] },
  { label: "Catalogue", items: [
    { label: "Products", href: "/admin/products", icon: PackageSearch, keywords: "inventory stock pricing review" },
    { label: "Vendors", href: "/admin/vendors", icon: Store, keywords: "boutiques applications" },
    { label: "Categories", href: "/admin/categories", icon: Tags, keywords: "occasions" },
    { label: "Product types", href: "/admin/product-types", icon: Shapes, keywords: "attributes" },
  ] },
  { label: "Customers & growth", items: [
    { label: "Users", href: "/admin/users", icon: Users, keywords: "customers accounts" },
    { label: "Diary reminders", href: "/admin/diary-reminders", icon: BellRing, keywords: "occasion birthday schedule notifications" },
    { label: "Corporate", href: "/admin/corporate-enquiries", icon: Building2, keywords: "enquiries business" },
    { label: "Coupons", href: "/admin/coupons", icon: Tag, keywords: "discounts offers" },
    { label: "GiftPing Score", href: "/admin/gift-score", icon: GiftIcon, keywords: "rewards loyalty" },
    { label: "Member games", href: "/admin/member-games", icon: Gift, keywords: "games discounts rewards memory robin" },
    { label: "Membership", href: "/admin/membership", icon: Sparkles, keywords: "annual subscription members renewals" },
    { label: "Campaigns", href: "/admin/campaigns", icon: Mail, keywords: "email marketing" },
  ] },
  { label: "Storefront", items: [
    { label: "Banners", href: "/admin/banners", icon: Image, keywords: "homepage" },
    { label: "Themes", href: "/admin/themes", icon: Palette, keywords: "animation appearance" },
    { label: "SEO", href: "/admin/seo", icon: BarChart3, keywords: "search engine" },
    { label: "Search terms", href: "/admin/search", icon: Search, keywords: "synonyms" },
  ] },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNavigation({ name, collapsed, onToggle }: { name: string; collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = GROUPS.flatMap((group) => group.items).find((item) => isActive(pathname, item.href));
  const groups = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return GROUPS;
    return GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => {
      const haystack = `${group.label} ${item.label} ${item.keywords ?? ""}`.toLocaleLowerCase();
      return terms.every((term) => haystack.includes(term));
    }) })).filter((group) => group.items.length);
  }, [query]);

  function onNavigate() {
    setMobileOpen(false);
    setQuery("");
  }

  const renderLinks = (compact: boolean, id: string) => <nav aria-label="Admin sections" id={id} className={cn("space-y-4", compact && "space-y-3")}>
    {groups.length ? groups.map((group) => <div key={group.label}>
      {compact ? <span className="mx-auto mb-2 block h-px w-7 bg-brand-dark/10" aria-hidden="true" /> : <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-brand-muted">{group.label}</p>}
      <ul className="space-y-0.5">{group.items.map(({ label, href, icon: Icon }) => {
        const active = isActive(pathname, href);
        return <li key={href}><Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} aria-label={compact ? label : undefined} title={compact ? label : undefined} className={cn("group relative flex min-h-10 items-center gap-3 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary/50", compact ? "justify-center px-2" : "px-3", active ? "bg-brand-primary text-brand-on-primary shadow-sm" : "text-brand-dark/80 hover:bg-brand-accent/55 hover:text-brand-primary")}>
          <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-brand-on-primary" : "text-brand-secondary-dark")} strokeWidth={1.7} aria-hidden="true" />{compact ? null : <span className="min-w-0 flex-1 truncate">{label}</span>}{active && !compact ? <span className="h-1.5 w-1.5 rounded-full bg-brand-on-primary" aria-hidden="true" /> : null}
        </Link></li>;
      })}</ul>
    </div>) : <p className="px-2 py-3 text-sm text-brand-muted">No sections match “{query}”.</p>}
  </nav>;

  const search = <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-brand-muted" aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a section" aria-label="Find an admin section" className="h-10 w-full rounded-xl border border-brand-dark/10 bg-brand-light pl-9 pr-3 text-sm text-brand-dark placeholder:text-brand-placeholder focus:border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-secondary/25" /></div>;

  return <>
    <div className="lg:hidden rounded-2xl border border-brand-dark/10 bg-brand-surface shadow-sm">
      <button type="button" aria-expanded={mobileOpen} aria-controls="admin-mobile-navigation" onClick={() => { setMobileOpen(!mobileOpen); setQuery(""); }} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary/40">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-primary text-brand-on-primary"><Menu className="h-[18px] w-[18px]" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold uppercase tracking-[.16em] text-brand-muted">Admin workspace</span><span className="mt-0.5 block truncate text-sm font-medium text-brand-dark">{current?.label ?? "Navigation"}</span></span><span className="text-xs text-brand-muted">{mobileOpen ? "Close" : "Menu"}</span>{mobileOpen ? <X className="h-4 w-4 text-brand-muted" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 text-brand-muted" aria-hidden="true" />}
      </button>
      <div id="admin-mobile-navigation" hidden={!mobileOpen} className="space-y-4 border-t border-brand-dark/10 p-4">{search}{renderLinks(false, "admin-mobile-sections")}<Link href="/" onClick={onNavigate} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-primary">Visit storefront <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link></div>
    </div>

    <aside aria-label="Admin navigation" className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
      <div className="flex max-h-[calc(100dvh-8rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-brand-dark/10 bg-brand-surface shadow-card">
        <div className={cn("border-b border-brand-dark/10", collapsed ? "px-2 py-3" : "px-4 py-4")}>
          <div className={cn("flex items-center gap-2.5", collapsed && "flex-col")}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-primary text-brand-on-primary"><Gift className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden="true" /></span>
            {!collapsed ? <div className="min-w-0 flex-1"><p className="font-heading text-lg leading-none text-brand-dark">GiftPing</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[.14em] text-brand-muted">Admin workspace</p></div> : null}
            <button type="button" onClick={() => { setQuery(""); onToggle(); }} aria-label={collapsed ? "Expand admin navigation" : "Collapse admin navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-brand-muted hover:bg-brand-accent/60 hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary/40">{collapsed ? <ArrowRightToLine className="h-4 w-4" aria-hidden="true" /> : <ArrowLeftToLine className="h-4 w-4" aria-hidden="true" />}</button>
          </div>
          {!collapsed ? <div className="mt-4">{search}</div> : null}
        </div>
        <div className={cn("min-h-0 overflow-y-auto py-4 [scrollbar-width:thin]", collapsed ? "px-2" : "px-3")}>{renderLinks(collapsed, "admin-desktop-sections")}</div>
        <div className={cn("border-t border-brand-dark/10", collapsed ? "p-2" : "px-4 py-3")}>
          {!collapsed ? <p className="mb-2 truncate text-xs text-brand-muted">Signed in as <span className="font-medium text-brand-dark">{name}</span></p> : null}
          <Link href="/" onClick={onNavigate} aria-label={collapsed ? "Visit storefront" : undefined} title={collapsed ? "Visit storefront" : undefined} className={cn("flex min-h-9 items-center gap-2 rounded-lg text-xs font-medium text-brand-primary hover:bg-brand-accent/55", collapsed ? "justify-center" : "px-2")}><ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />{!collapsed ? "Visit storefront" : null}</Link>
        </div>
      </div>
    </aside>
  </>;
}

export function AdminShell({ children, adminName }: { children: React.ReactNode; adminName: string }) {
  const [collapsed, setCollapsed] = useState(false);
  return <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
    <div className={cn("grid min-w-0 gap-5 lg:gap-7", collapsed ? "lg:grid-cols-[72px_minmax(0,1fr)]" : "lg:grid-cols-[256px_minmax(0,1fr)]")}>
      <AdminNavigation name={adminName} collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
      <div className="min-w-0">{children}</div>
    </div>
  </div>;
}
