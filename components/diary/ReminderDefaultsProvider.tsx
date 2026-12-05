"use client";
import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_REMINDER_DAYS } from "@/lib/diary/reminder-settings";
const Context = createContext<number[]>(DEFAULT_REMINDER_DAYS);
export function ReminderDefaultsProvider({ days, children }: { days: number[]; children: ReactNode }) {
  return <Context.Provider value={days}>{children}</Context.Provider>;
}
export const useReminderDefaults = () => useContext(Context);
