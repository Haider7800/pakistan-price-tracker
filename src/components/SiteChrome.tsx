"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/explore", label: "Explore" },
  { href: "/spikes", label: "Spike watch" },
  { href: "/forecast", label: "Forecast" },
  { href: "/history", label: "Long run" },
  { href: "/sources", label: "Sources" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="border-b border-[var(--line)] bg-[var(--paper)]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--green)]">
            Pakistan retail prices
          </p>
          <Link href="/" className="font-serif text-2xl text-[var(--ink)] sm:text-3xl">
            Price Ledger
          </Link>
        </div>
        <nav className="flex flex-wrap gap-1" aria-label="Primary">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3 py-1.5 text-sm ${
                  active
                    ? "bg-[var(--green)] text-white"
                    : "text-[var(--ink)] hover:bg-[var(--sand)]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-[var(--sand)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          Built by Hafiz Haider Ali, BS AI student and AI Engineer.{" "}
          <a className="underline" href="https://github.com/Haider7800">
            GitHub @Haider7800
          </a>
        </p>
        <p>Prices are official published observations, not estimates.</p>
      </div>
    </footer>
  );
}
