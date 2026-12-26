"use client";

import { useId, useState } from "react";
import { GiftBoxShape } from "@/components/art/GiftBoxArt";
import { optimizedImageUrl, type BasketItem } from "@/lib/shop/basket";
import { cn } from "@/lib/utils/cn";

/** A layered shopping bag: new product photos pass behind its front, through the opening. */
export function LiveBasket({ items, className, animateOnMount = false, highlightId, label }: { items: BasketItem[]; className?: string; animateOnMount?: boolean; highlightId?: string; label?: string }) {
  const uid = useId().replace(/:/g, "");
  const key = items.map((i) => `${i.id}:${i.quantity}`).join("|");
  const units = items.reduce((total, item) => total + Math.max(0, item.quantity), 0);
  const [seen, setSeen] = useState(() => ({ key, quantities: new Map(items.map((i) => [i.id, i.quantity])), fresh: animateOnMount ? items.slice(-3) : items.filter((i) => i.id === highlightId), generation: 0 }));
  if (seen.key !== key) {
    const added = items.filter((item) => item.quantity > (seen.quantities.get(item.id) ?? 0));
    setSeen({ key, quantities: new Map(items.map((i) => [i.id, i.quantity])), fresh: added.slice(-3), generation: seen.generation + 1 });
  }

  return (
    <svg viewBox="0 0 200 190" className={cn("h-auto w-full overflow-visible", className)} role="img" aria-label={label ?? `Your shopping bag: ${units} ${units === 1 ? "item" : "items"}`} focusable="false">
      <defs>
        <linearGradient id={`${uid}-front`} x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="var(--gp-surface)" stopOpacity=".38" /><stop offset=".27" stopColor="var(--gp-surface)" stopOpacity=".12" /><stop offset=".7" stopColor="var(--gp-primary)" stopOpacity=".19" /><stop offset="1" stopColor="var(--gp-primary)" stopOpacity=".43" />
        </linearGradient>
        <linearGradient id={`${uid}-trim`} x1="0" x2="1" y1="0" y2="0"><stop stopColor="var(--gp-copper-dark)" /><stop offset=".27" stopColor="var(--gp-hero-gold-light)" /><stop offset=".55" stopColor="var(--gp-copper)" /><stop offset=".8" stopColor="var(--gp-hero-gold-light)" /><stop offset="1" stopColor="var(--gp-copper-dark)" /></linearGradient>
        <linearGradient id={`${uid}-sheen`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="white" stopOpacity=".48" /><stop offset=".42" stopColor="white" stopOpacity=".05" /><stop offset="1" stopColor="white" stopOpacity=".2" /></linearGradient>
        <linearGradient id={`${uid}-side`} x1="0" x2="1"><stop stopColor="var(--gp-ink)" stopOpacity=".4" /><stop offset="1" stopColor="var(--gp-primary)" stopOpacity=".12" /></linearGradient>
        <linearGradient id={`${uid}-opening`} x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--gp-ink)" /><stop offset="1" stopColor="var(--gp-secondary-dark)" /></linearGradient>
        <clipPath id={`${uid}-photo`}><rect x="79" y="28" width="42" height="48" rx="4" /></clipPath>
        <clipPath id={`${uid}-inside`}><path d="M40 82Q100 94 160 82l-9 84q-1 8-9 8H58q-8 0-9-8Z" /></clipPath>
      </defs>
      <ellipse cx="100" cy="179" rx="64" ry="6" fill="var(--gp-ink)" opacity=".12" />
      {/* The back handle and dark interior sit behind the incoming product. */}
      <path d="M70 82V62c0-23 11-38 30-38s30 15 30 38v20" fill="none" stroke="var(--gp-copper-dark)" strokeWidth="6" strokeLinecap="round" />
      <path d="M70 82V62c0-23 11-38 30-38s30 15 30 38v20" fill="none" stroke={`url(#${uid}-trim)`} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M38 80 50 70h100l12 10-7 13H45Z" fill={`url(#${uid}-opening)`} />
      <path d="M48 80Q100 70 152 80" fill="none" stroke="var(--gp-copper)" strokeOpacity=".45" strokeWidth="2" />
      {/* A softly lit back panel gives the transparent bag depth. */}
      <path d="M38 80Q100 92 162 80l-9 88q-1 9-10 9H57q-9 0-10-9Z" fill="var(--gp-surface)" opacity=".75" />
      <g clipPath={`url(#${uid}-inside)`}>
        {items.slice(-3).map((item, index, visible) => {
          const x = 55 + index * (visible.length === 1 ? 0 : 29) + (visible.length === 1 ? 21 : visible.length === 2 ? 12 : 0);
          const freshIndex = seen.fresh.findIndex((entry) => entry.id === item.id);
          return <g key={item.id} className={freshIndex >= 0 ? "gp-bag-product-inside" : undefined} style={freshIndex >= 0 ? { animationDelay: `${freshIndex * 150}ms` } : undefined}>
            <rect x={x - 2} y="106" width="46" height="55" rx="5" fill="var(--gp-surface)" stroke="var(--gp-copper)" strokeOpacity=".35" />
            {item.imageUrl ? <image href={optimizedImageUrl(item.imageUrl)} x={x} y="108" width="42" height="51" preserveAspectRatio="xMidYMid slice" /> : <g transform={`translate(${x} 108) scale(.39)`}><GiftBoxShape tone="copper" /></g>}
          </g>;
        })}
      </g>
      {seen.fresh.map((item, index) => (
        <g key={`${seen.generation}-${item.id}`} className="gp-bag-product-drop" style={{ animationDelay: `${index * 150}ms` }}>
          <rect x="76" y="25" width="48" height="54" rx="7" fill="var(--gp-surface)" stroke="var(--gp-copper)" strokeOpacity=".35" />
          {item.imageUrl ? <image href={optimizedImageUrl(item.imageUrl)} x="79" y="28" width="42" height="48" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${uid}-photo)`} /> : <g transform="translate(78 29) scale(.39)"><GiftBoxShape tone="copper" /></g>}
        </g>
      ))}
      {/* The foreground covers the product as it passes below the bag's opening. */}
      <path d="M38 80Q100 92 162 80l-9 88q-1 9-10 9H57q-9 0-10-9Z" fill={`url(#${uid}-front)`} />
      <path d="M38 80Q100 92 162 80l-9 88q-1 9-10 9H57q-9 0-10-9Z" fill="none" stroke={`url(#${uid}-trim)`} strokeOpacity=".85" strokeWidth="1.5" />
      <path d="M38 80 49 86l8 91q-9 0-10-9Z" fill={`url(#${uid}-side)`} />
      <path d="M162 80 151 86l-8 91q9 0 10-9Z" fill="var(--gp-ink)" opacity=".12" />
      <path d="M49 87Q64 90 77 91l-19 75-7-1Z" fill={`url(#${uid}-sheen)`} opacity=".55" />
      <path d="M38 80Q100 92 162 80" fill="none" stroke={`url(#${uid}-trim)`} strokeWidth="3" />
      <path d="M43 84Q100 95 157 84" fill="none" stroke="white" strokeOpacity=".48" strokeWidth=".8" />
      <path d="M73 96v-8c0-19 10-30 27-30s27 11 27 30v8" fill="none" stroke="var(--gp-copper-dark)" strokeWidth="5" strokeLinecap="round" />
      <path d="M73 95v-7c0-19 10-30 27-30s27 11 27 30v7" fill="none" stroke="var(--gp-hero-gold-light)" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" />
      <circle cx="73" cy="98" r="4" fill={`url(#${uid}-trim)`} /><circle cx="127" cy="98" r="4" fill={`url(#${uid}-trim)`} />
      <circle cx="73" cy="98" r="1.3" fill="var(--gp-copper-dark)" /><circle cx="127" cy="98" r="1.3" fill="var(--gp-copper-dark)" />
      <path d="M53 94 58 157M145 94l-5 63" fill="none" stroke="white" strokeOpacity=".42" strokeWidth="1.4" />
      <path d="M57 171Q100 176 143 171" fill="none" stroke={`url(#${uid}-trim)`} strokeWidth="2" />
      {/* The label sits just inside the upper-right edge, above the gifts. */}
      <rect x="137" y="88" width="18" height="16" rx="3" fill="var(--gp-surface)" fillOpacity=".95" stroke={`url(#${uid}-trim)`} strokeWidth=".8" />
      <image href="/images/logo-gp.webp" x="138" y="89" width="16" height="14" preserveAspectRatio="xMidYMid meet" />
    </svg>
  );
}
