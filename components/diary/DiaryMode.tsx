"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
const membershipHref = "/membership?diary=members";

interface DiaryModeValue {
  /** true only inside the public sample at /diary/preview — every write action links to membership. */
  preview: boolean;
  signInHref: string;
}

const DiaryModeContext = createContext<DiaryModeValue>({ preview: false, signInHref: membershipHref });

/**
 * The real diary and the guest preview render the same book. This is the one switch between them:
 * in preview mode, components that would call a server action (add, edit, remove, plan, wishlist)
 * link to membership instead. It is deliberately a client context — only the interactive leaves
 * need it; the page structure is built on the server from sample rows.
 */
export function DiaryModeProvider({ preview = false, children }: { preview?: boolean; children: ReactNode }) {
  const value = useMemo(() => ({ preview, signInHref: membershipHref }), [preview]);
  return <DiaryModeContext.Provider value={value}>{children}</DiaryModeContext.Provider>;
}

export function useDiaryMode() {
  return useContext(DiaryModeContext);
}
