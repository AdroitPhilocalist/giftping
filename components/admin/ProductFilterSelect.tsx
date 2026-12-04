"use client";

import { ArrowDownUp, Boxes, CalendarDays, CircleDollarSign, Image, ListFilter, Shapes, Store, Tag, Ticket, Users } from "lucide-react";
import { Select } from "@/components/ui/Select";

const ICONS = { status: ListFilter, stock: Boxes, vendor: Store, category: Tag, sort: ArrowDownUp, type: Shapes, occasion: CalendarDays, recipient: Users, pricing: CircleDollarSign, image: Image, tax: Ticket } as const;

type FilterOption = { value: string; label: string };

/** A labelled, form-compatible menu. The existing Select keeps keyboard and touch behaviour. */
export function ProductFilterSelect({ id, name, label, value, options, icon, baselineValue }: {
  id: string; name: string; label: string; value: string; options: FilterOption[]; icon: keyof typeof ICONS; baselineValue?: string;
}) {
  const Icon = ICONS[icon];
  const isFiltered = Boolean(value && value !== (baselineValue ?? (name === "sort" ? "updated" : "")));
  return <div className="min-w-0">
    <label htmlFor={id} className="mb-1.5 flex items-center gap-2 text-xs font-medium text-brand-dark/80">{label}{isFiltered ? <span className="h-1.5 w-1.5 rounded-full bg-brand-secondary" aria-hidden="true" /> : null}</label>
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-brand-secondary-dark" strokeWidth={1.7} aria-hidden="true" />
      <Select id={id} name={name} defaultValue={value} aria-label={label} includeSelectionInLabel
        triggerClassName={`min-h-11 rounded-xl pl-10 pr-2.5 ${isFiltered ? "border-brand-secondary/45 bg-brand-accent/25" : "border-brand-dark/10 bg-brand-light/55"}`}
        contentClassName="max-h-[min(20rem,var(--radix-dropdown-menu-content-available-height))] min-w-[max(15rem,var(--radix-dropdown-menu-trigger-width))] rounded-2xl border-brand-dark/10 bg-brand-surface p-2 shadow-lift"
        itemClassName="min-h-11 rounded-xl py-2.5 pl-10 pr-3.5 leading-snug">
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </Select>
    </div>
  </div>;
}
