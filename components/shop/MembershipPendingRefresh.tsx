"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function MembershipPendingRefresh() {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => {
      router.refresh();
      if (++count >= 10) clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);
  return <p role="status" className="mt-3 text-xs text-brand-muted">Checking for payment confirmation. If you paid, do not pay again; contact GiftPing if confirmation does not appear.</p>;
}
