"use client";

import { usePriceData } from "./DataProvider";

export function StatusPanels({ children }: { children: React.ReactNode }) {
  const { loading, error } = usePriceData();
  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-white px-5 py-10 text-center text-[var(--muted)]">
        Loading published price tables…
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-[var(--clay)] bg-white px-5 py-10 text-center text-[var(--clay)]">
        {error}
      </div>
    );
  }
  return <>{children}</>;
}
