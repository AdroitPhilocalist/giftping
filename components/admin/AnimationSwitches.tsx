"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";

export function AnimationSwitches<T extends Record<string, boolean>>({
  initial, loadError, options, title, description, savedMessage, saveAction,
}: {
  initial: T;
  loadError: boolean;
  options: { key: keyof T & string; label: string; description: string }[];
  title: string;
  description: string;
  savedMessage: string;
  saveAction: (values: T) => Promise<{ error?: string }>;
}) {
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function save() {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await saveAction(values);
        setMessage(result.error ?? savedMessage);
      } catch {
        setMessage("Could not save animation settings. Please try again.");
      }
    });
  }

  return <section className="rounded-card border border-brand-dark/[0.06] bg-brand-surface p-5 shadow-card">
    <h2 className="font-heading text-lg text-brand-dark">{title}</h2>
    <p className="mt-1 text-sm text-brand-muted">{description}</p>
    {loadError ? <p role="alert" className="mt-3 text-sm text-brand-secondary-dark">Could not load saved settings. Refresh before making changes.</p> : null}
    <div className="mt-4 divide-y divide-brand-dark/10">
      {options.map(({ key, label, description }) => <label key={key} className="flex cursor-pointer items-center justify-between gap-4 py-3">
        <span><span className="block text-sm font-medium text-brand-dark">{label}</span><span className="block text-xs text-brand-muted">{description}</span></span>
        <input type="checkbox" role="switch" checked={values[key]} disabled={pending || loadError} onChange={(event) => { setValues({ ...values, [key]: event.target.checked }); setMessage(""); }} className="h-5 w-5 shrink-0 accent-brand-primary" />
      </label>)}
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3"><Button type="button" onClick={save} disabled={pending || loadError}>{pending ? "Saving…" : "Save animations"}</Button><p role="status" className="text-sm text-brand-muted">{message}</p></div>
  </section>;
}
