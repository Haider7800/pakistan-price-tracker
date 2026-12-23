"use client";

import Link from "next/link";
import { PriceChart } from "@/components/PriceChart";
import { StatusPanels } from "@/components/StatusPanels";
import { usePriceData } from "@/components/DataProvider";
import { formatPct, formatPkr, formatWeek } from "@/lib/format";
import { seriesFor, withGapBreaks } from "@/lib/series";

const STAPLES = [
  { itemNo: 1, label: "Wheat flour" },
  { itemNo: 22, label: "Onions" },
  { itemNo: 23, label: "Tomatoes" },
  { itemNo: 24, label: "Sugar" },
  { itemNo: 11, label: "Eggs" },
  { itemNo: 8, label: "Milk" },
];

export default function OverviewPage() {
  return (
    <StatusPanels>
      <Overview />
    </StatusPanels>
  );
}

function Overview() {
  const { spi, metrics, changes } = usePriceData();
  if (!spi || !metrics) return null;

  const latest = spi.weeks[spi.weeks.length - 1];
  const national = "National Average";
  const latestFlags = changes.filter((row) => row.week_end === latest && row.flagged);
  const foodFlags = latestFlags.filter((row) => {
    const item = spi.items.find((entry) => entry.item_no === row.item_no);
    return item?.is_food;
  });

  const movers = changes
    .filter((row) => row.week_end === latest && row.city === national)
    .filter((row) => spi.items.find((item) => item.item_no === row.item_no)?.is_food)
    .sort((a, b) => Math.abs(b.change_pct) - Math.abs(a.change_pct))
    .slice(0, 8);

  const wheat = withGapBreaks(seriesFor(spi, national, 1)).map((point) => ({
    label: "gap" in point ? "" : formatWeek(point.week),
    wheat: "gap" in point ? null : point.avg,
  }));

  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--green)]">
            Week ended {formatWeek(latest)}
          </p>
          <h1 className="mt-2 max-w-3xl font-serif text-4xl leading-tight text-[var(--ink)] sm:text-5xl">
            Crop and food prices across Pakistani cities
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-7 text-[var(--muted)]">
            This ledger charts official weekly retail prices from the Pakistan Bureau of
            Statistics Sensitive Price Indicator, then flags unusual jumps with a published
            rule. A longer monthly series from the World Food Programme sits on the long-run
            page.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/explore"
              className="rounded-full bg-[var(--green)] px-4 py-2 text-sm font-semibold text-white"
            >
              Chart a city and commodity
            </Link>
            <Link
              href="/spikes"
              className="rounded-full border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold"
            >
              Review spike flags
            </Link>
          </div>
        </div>
        <aside className="card p-5">
          <p className="text-sm text-[var(--muted)]">Downloaded SPI coverage</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-[var(--muted)]">Weeks</dt>
              <dd className="font-serif text-2xl">{metrics.inventory.pbs.weeks}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Cities</dt>
              <dd className="font-serif text-2xl">17</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Items</dt>
              <dd className="font-serif text-2xl">{metrics.inventory.pbs.items}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Priced rows</dt>
              <dd className="font-serif text-2xl">
                {metrics.inventory.pbs.rows_with_average_price.toLocaleString("en-PK")}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-6 text-[var(--muted)]">
            {formatWeek(metrics.inventory.pbs.first_week)} to{" "}
            {formatWeek(metrics.inventory.pbs.last_week)}. Some weeks in that span were not
            available as Excel annexures and are left as gaps.
          </p>
        </aside>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STAPLES.map((staple) => {
          const item = spi.items.find((entry) => entry.item_no === staple.itemNo);
          const change = changes.find(
            (row) =>
              row.week_end === latest &&
              row.city === national &&
              row.item_no === staple.itemNo,
          );
          const price = change?.avg_pkr ?? null;
          return (
            <article key={staple.itemNo} className="card p-4">
              <p className="text-sm text-[var(--muted)]">National average · {item?.unit}</p>
              <h2 className="mt-1 font-serif text-xl">{staple.label}</h2>
              <p className="mt-3 font-serif text-3xl">{formatPkr(price)} <span className="text-base">PKR</span></p>
              <p className={`mt-1 text-sm ${change && change.change_pct > 0 ? "up" : "down"}`}>
                {change ? `${formatPct(change.change_pct)} vs previous published week` : "No comparable change"}
              </p>
            </article>
          );
        })}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl">National wheat flour, 20 kg bag</h2>
            <p className="text-sm text-[var(--muted)]">
              PBS SPI national average. Missing weeks are not interpolated.
            </p>
          </div>
          <Link href="/explore" className="text-sm font-semibold text-[var(--green)] underline">
            Open the explorer
          </Link>
        </div>
        <PriceChart data={wheat} series={[{ key: "wheat", name: "National average" }]} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="card p-5">
          <h2 className="font-serif text-2xl">Largest national food moves</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Change from the previous published week for the national average.
          </p>
          <div className="table-wrap mt-4">
            <table className="data">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Price</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {movers.map((row) => (
                  <tr key={row.item_no}>
                    <td>{row.item}</td>
                    <td>{formatPkr(row.avg_pkr)}</td>
                    <td className={row.change_pct > 0 ? "up" : "down"}>{formatPct(row.change_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <article className="card p-5">
          <h2 className="font-serif text-2xl">Spike flags this week</h2>
          <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
            {latestFlags.length} city-item changes met the spike rule in the latest week,{" "}
            {foodFlags.length} of them food items. The rule is explained on the spike page.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {latestFlags.slice(0, 6).map((row) => (
              <li key={`${row.city}-${row.item_no}`} className="flex justify-between gap-3 border-b border-[var(--line)] pb-2">
                <span>
                  {row.city} · {row.item}
                </span>
                <span className={row.change_pct > 0 ? "up" : "down"}>{formatPct(row.change_pct)}</span>
              </li>
            ))}
          </ul>
          <Link href="/spikes" className="mt-4 inline-block text-sm font-semibold text-[var(--green)] underline">
            See every flag
          </Link>
        </article>
      </section>
    </div>
  );
}
