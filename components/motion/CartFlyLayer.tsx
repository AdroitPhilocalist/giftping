"use client";

import { useEffect, useRef } from "react";
import { optimizedImageUrl, type AddedItem } from "@/lib/shop/basket";

export const ADD_TO_CART_FLY_EVENT = "gp:add-to-cart";
export const CART_FLIGHT_MS = 800;

export interface AddToCartFlyDetail {
  x: number;
  y: number;
  added?: AddedItem;
}

/** A product travels from the add button towards the shopping bag. */
export function CartFlyLayer() {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const root = layerRef.current;
    function onFly(event: Event) {
      const layer = root;
      if (!layer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const mobile = document.getElementById("gp-cart-icon-mobile");
      const mobileRect = mobile?.getBoundingClientRect();
      const cart = mobileRect?.width && mobileRect.height ? mobile : document.getElementById("gp-cart-icon");
      if (!cart) return;
      const detail = (event as CustomEvent<AddToCartFlyDetail>).detail;
      if (!detail || !Number.isFinite(detail.x) || !Number.isFinite(detail.y)) return;
      const target = cart.getBoundingClientRect();
      if (!target.width || !target.height) return;

      // An outer wrapper anchors the start point. The inner element's transform is free to animate.
      const origin = document.createElement("div");
      origin.className = "gp-cart-flight-origin";
      origin.style.left = `${detail.x}px`;
      origin.style.top = `${detail.y}px`;
      const flyer = document.createElement("div");
      flyer.className = "gp-cart-flight";
      flyer.style.setProperty("--fly-dx", `${target.left + target.width / 2 - detail.x}px`);
      flyer.style.setProperty("--fly-dy", `${target.top + target.height * .45 - detail.y}px`);
      if (detail.added?.imageUrl) {
        const img = document.createElement("img");
        img.src = optimizedImageUrl(detail.added.imageUrl);
        img.alt = "";
        img.onerror = () => { flyer.classList.add("gp-cart-flight-gift"); flyer.textContent = "✦"; };
        flyer.appendChild(img);
      } else {
        flyer.classList.add("gp-cart-flight-gift");
        flyer.textContent = "✦";
      }
      origin.appendChild(flyer);
      layer.appendChild(origin);
      const timer = setTimeout(() => {
        origin.remove();
        timers.delete(timer);
        cart.classList.remove("gp-cart-settle");
        void cart.offsetWidth;
        cart.classList.add("gp-cart-settle");
        cart.addEventListener("animationend", () => cart.classList.remove("gp-cart-settle"), { once: true });
      }, CART_FLIGHT_MS);
      timers.add(timer);
    }
    window.addEventListener(ADD_TO_CART_FLY_EVENT, onFly);
    return () => {
      window.removeEventListener(ADD_TO_CART_FLY_EVENT, onFly);
      timers.forEach(clearTimeout);
      root?.replaceChildren();
    };
  }, []);

  return <div ref={layerRef} aria-hidden="true" />;
}
