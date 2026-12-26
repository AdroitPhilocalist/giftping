"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateVendorStockAction } from "@/lib/vendor/actions";

function StockRow({ productId, variantId, name, stock }: { productId: string; variantId: string | null; name: string; stock: number }) {
  const router = useRouter();
  const [value, setValue] = useState(String(stock));
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  function save() {
    const quantity = Number(value);
    if (!value.trim() || !Number.isInteger(quantity) || quantity < 0 || quantity > 2147483647) { setMessage("Enter a valid whole number of units."); return; }
    startTransition(async () => {
      const result = await updateVendorStockAction(productId, variantId, stock, quantity);
      setMessage(result.error ?? "Stock updated.");
      router.refresh();
    });
  }
  return <div className="flex flex-wrap items-end gap-3 border-t border-brand-dark/10 py-3">
    <label className="flex-1 min-w-36 text-sm font-medium text-brand-dark">{name}<input type="number" min="0" max="2147483647" step="1" value={value} onChange={(event) => setValue(event.target.value)} className="mt-1 block w-full rounded-lg border border-brand-dark/20 bg-brand-surface px-3 py-2" /></label>
    <button type="button" onClick={save} disabled={pending} className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{pending ? "Updating…" : "Update stock"}</button>
    {message && <p role="status" className="w-full text-sm text-brand-muted">{message}</p>}
  </div>;
}

export function StockEditor({ productId, stock, variants }: { productId: string; stock: number; variants: { id: string; name: string; value: string; stock_quantity: number }[] }) {
  return <section id="stock" className="rounded-2xl border border-brand-primary/20 bg-brand-surface p-5 shadow-sm">
    <h2 className="font-heading text-xl text-brand-dark">Quick stock update</h2>
    <p className="mb-4 mt-1 text-sm text-brand-muted">Set the available units here at any time. Stock changes take effect immediately and do not require review. Existing orders are unchanged.</p>
    <StockRow key={`product-${stock}`} productId={productId} variantId={null} name="Total product stock" stock={stock} />
    {variants.map((v) => <StockRow key={`${v.id}-${v.stock_quantity}`} productId={productId} variantId={v.id} name={`${v.name}: ${v.value}`} stock={v.stock_quantity} />)}
    {variants.length > 0 && <p className="text-xs text-brand-muted">Update both total product stock and the relevant option stock. Both limit availability.</p>}
  </section>;
}
