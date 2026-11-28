"use client";

import { Eye, Gift, MapPin } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { VendorOrder } from "@/lib/db/vendor-portal";
import { personalizationSummary } from "@/lib/commerce/personalization";
import { WRAP_STYLES, wrapStyleLabel } from "@/lib/commerce/wrap-styles";

/** The queue stays focused on fulfilment; customer-sensitive details are one deliberate click away. */
export function VendorOrderDetails({ order }: { order: VendorOrder }) {
  const [open, setOpen] = useState(false);
  const a = order.address;
  return (
    <>
      <Button size="sm" variant="ghost" className="h-auto min-h-0 px-0 py-1 text-brand-secondary-dark" onClick={() => setOpen(true)}>
        <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View order details
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={order.orderNumber} description={`${order.items.length} ${order.items.length === 1 ? "item" : "items"} for fulfilment`} className="max-h-[calc(100vh-2rem)] max-w-3xl overflow-y-auto">
        <section>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Items to pack</p>
          <ul className="mt-2 divide-y divide-brand-dark/10 overflow-hidden rounded-xl border border-brand-dark/10 bg-brand-surface">
            {order.items.map((item) => {
              const p = (item.personalization ?? {}) as Record<string, string>;
              return (
                <li key={item.id} className="p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium text-brand-dark">{item.product_name} × {item.quantity}</p>{item.variant_label ? <p className="text-xs text-brand-muted">{item.variant_label}</p> : null}</div><Badge>{item.fulfilment_status}</Badge></div>
                  {p.engraving ? <p className="mt-2 inline-block rounded-lg bg-brand-secondary/15 px-2 py-1 text-sm font-semibold text-brand-secondary-dark">Engrave exactly: “{p.engraving}”</p> : null}
                  {personalizationSummary({ ...p, engraving: undefined }) ? <p className="mt-2 text-xs text-brand-muted">{personalizationSummary({ ...p, engraving: undefined })}</p> : null}
                </li>
              );
            })}
          </ul>
        </section>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <section><p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-brand-muted"><MapPin className="h-3.5 w-3.5" /> Deliver to</p><div className="mt-2 rounded-xl border border-brand-dark/10 bg-brand-surface p-3 text-sm leading-relaxed text-brand-dark/80"><p className="font-medium text-brand-dark">{a.recipient_name}</p><p>{[a.address_line1, a.address_line2, a.landmark].filter(Boolean).join(", ")}</p><p>{a.city}, {a.state} - {a.pincode}</p><p className="mt-1 text-brand-muted">Mobile: {a.phone}</p></div></section>
          <section><p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-brand-muted"><Gift className="h-3.5 w-3.5" /> Gift instructions</p><div className="mt-2 rounded-xl border border-brand-dark/10 bg-brand-surface p-3 text-sm leading-relaxed text-brand-dark/80">{order.giftWrap ? <p>Gift-wrap this parcel{wrapStyleLabel(order.giftWrapStyle) ? ` in ${wrapStyleLabel(order.giftWrapStyle)} (${WRAP_STYLES.find((w) => w.id === order.giftWrapStyle)?.detail?.toLowerCase()})` : ""}.</p> : null}{order.giftMessage ? <p className={order.giftWrap ? "mt-2 italic" : "italic"}>Card: “{order.giftMessage}”</p> : null}{!order.giftWrap && !order.giftMessage ? <p className="text-brand-muted">No gift wrap or message requested.</p> : null}</div></section>
        </div>
      </Modal>
    </>
  );
}
