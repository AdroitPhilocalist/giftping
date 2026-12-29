"use client";

import { useRef, useState } from "react";
import { Info, Sparkles } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { metricExplanation } from "@/lib/metrics/explanations";

/** A single explanation for a metric or table column; safe in forms and server-rendered pages. */
export function MetricInfo({ term, description, example }: { term: string; description?: string; example?: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const info = description ? { description, example } : metricExplanation(term);
  if (!info) return null;
  return <span className="inline-flex align-middle normal-case tracking-normal print:hidden">
    <button ref={trigger} type="button" aria-label={`Explain ${term}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpen(true); }} className="inline-grid h-6 w-6 shrink-0 place-items-center rounded-full text-brand-secondary-dark transition-colors hover:bg-brand-accent hover:text-brand-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"><Info className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" /></button>
    <Modal open={open} onOpenChange={setOpen} title={term} description="A simple explanation" className="max-h-[calc(100dvh-2rem)] max-w-sm overflow-y-auto" onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}>
      <div className="rounded-2xl border border-brand-secondary/20 bg-brand-accent/25 p-4"><p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.16em] text-brand-secondary-dark"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> What this means</p><p className="mt-2 text-sm leading-6 text-brand-dark">{info.description}</p></div>
      {info.example && <div className="mt-3 rounded-2xl border border-brand-dark/10 bg-brand-light p-4"><p className="text-xs font-semibold text-brand-primary">For example</p><p className="mt-1 text-sm leading-6 text-brand-muted">{info.example}</p></div>}
    </Modal>
  </span>;
}
