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
          <stop stopColor="var(--gp-primary)" /><stop offset="0.55" stopColor="var(--gp-primary)" /><stop offset="1" stopColor="var(--gp-secondary-dark)" />
        </linearGradient>
        <linearGradient id={`${uid}-side`} x1="0" x2="1"><stop stopColor="var(--gp-ink)" stopOpacity=".4" /><stop offset="1" stopColor="var(--gp-primary)" stopOpacity=".12" /></linearGradient>
        <linearGradient id={`${uid}-opening`} x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--gp-ink)" /><stop offset="1" stopColor="var(--gp-secondary-dark)" /></linearGradient>
        <clipPath id={`${uid}-photo`}><rect x="79" y="28" width="42" height="48" rx="4" /></clipPath>
      </defs>
      <ellipse cx="100" cy="179" rx="64" ry="6" fill="var(--gp-ink)" opacity=".12" />
      {/* The back handle and dark interior sit behind the incoming product. */}
      <path d="M70 82V62c0-23 11-38 30-38s30 15 30 38v20" fill="none" stroke="var(--gp-copper-dark)" strokeWidth="5" strokeLinecap="round" />
      <path d="M38 80 50 70h100l12 10-7 13H45Z" fill={`url(#${uid}-opening)`} />
      <path d="M48 80Q100 70 152 80" fill="none" stroke="var(--gp-copper)" strokeOpacity=".45" strokeWidth="2" />
      {seen.fresh.map((item, index) => (
        <g key={`${seen.generation}-${item.id}`} className="gp-bag-product-drop" style={{ animationDelay: `${index * 150}ms` }}>
          <rect x="76" y="25" width="48" height="54" rx="7" fill="var(--gp-surface)" stroke="var(--gp-copper)" strokeOpacity=".35" />
          {item.imageUrl ? <image href={optimizedImageUrl(item.imageUrl)} x="79" y="28" width="42" height="48" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${uid}-photo)`} /> : <g transform="translate(78 29) scale(.39)"><GiftBoxShape tone="copper" /></g>}
        </g>
      ))}
      {/* The foreground covers the product as it passes below the bag's opening. */}
      <path d="M38 80Q100 92 162 80l-9 88q-1 9-10 9H57q-9 0-10-9Z" fill={`url(#${uid}-front)`} />
      <path d="M38 80 49 86l8 91q-9 0-10-9Z" fill={`url(#${uid}-side)`} />
      <path d="M162 80 151 86l-8 91q9 0 10-9Z" fill="var(--gp-ink)" opacity=".12" />
      <path d="M38 80Q100 92 162 80" fill="none" stroke="var(--gp-copper)" strokeWidth="2.5" />
      <path d="M73 96v-8c0-19 10-30 27-30s27 11 27 30v8" fill="none" stroke="var(--gp-copper-dark)" strokeWidth="5" strokeLinecap="round" />
      <path d="M73 95v-7c0-19 10-30 27-30s27 11 27 30v7" fill="none" stroke="var(--gp-hero-gold-light)" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" />
      <circle cx="73" cy="98" r="3.5" fill="var(--gp-copper)" /><circle cx="127" cy="98" r="3.5" fill="var(--gp-copper)" />
      <text x="100" y="139" textAnchor="middle" fontFamily="Georgia, serif" fontSize="20" fill="var(--gp-hero-gold-light)" opacity=".9">GP</text>
      <path d="M85 147h30" stroke="var(--gp-copper)" strokeWidth="1" opacity=".7" />
    </svg>
  );
}
