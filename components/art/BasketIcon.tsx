import type { SVGProps } from "react";

/** Shopping bag outline shared by the desktop and mobile cart links. */
export function BasketIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      <path d="M4.5 8.5h15l-1 11.2a1.5 1.5 0 0 1-1.5 1.3H7a1.5 1.5 0 0 1-1.5-1.3z" />
      <path d="M8.5 10V7a3.5 3.5 0 1 1 7 0v3" />
    </svg>
  );
}
