"use client";

import { useMemo, useState } from "react";
import { PriceChart } from "@/components/PriceChart";
import { StatusPanels } from "@/components/StatusPanels";
import { usePriceData } from "@/components/DataProvider";
import { formatMonth, formatPkr } from "@/lib/format";

export default function HistoryPage() {
  return (
    <StatusPanels>
      <History />
    </StatusPanels>
  );
}

function History() {
  const { wfp, metrics } = usePriceData();
  const [market, setMarket] = useState("Lahore");
  const [commodity, setCommodity] = useState("Wheat flour");

  const chart = useMemo(() => {
    if (!wfp) return [];
    return wfp.rows
      .filter((row) => row.market === market && row.commodity === commodity)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((row) => ({
        label: formatMonth(row.date),
        price: row.price_pkr,
      }));
  }, [wfp, market, commodity]);

  if (!wfp || !metrics) return null;
  const latest = chart.length ? chart[chart.length - 1] : null;
  const unit = wfp.rows.find((row) => row.commodity === commodity)?.unit ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Long-run monthly prices</h1>
        <p className="mt-2 max-w-3xl text-[var(--muted)]">
          The weekly SPI annexures in this project start in April 2025. For a longer view,
          this page charts World Food Programme retail prices published on HDX. Those
          observations are monthly, cover five markets in the downloaded price file, and
          run from {formatMonth(metrics.inventory.wfp.first_date)} to{" "}
          {formatMonth(metrics.inventory.wfp.last_date)}.
        </p>
      </div>

      <div className="card grid gap-4 p-4 md:grid-cols-2">
        <label className="text-sm">
          Market
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={market}
            onChange={(event) => setMarket(event.target.value)}
          >
            {wfp.markets.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Commodity
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={commodity}
            onChange={(event) => setCommodity(event.target.value)}
          >
            {wfp.commodities.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">
          {commodity} in {market}
        </h2>
        <p className="text-sm text-[var(--muted)]">
          {chart.length} monthly observations
          {latest ? ` · latest ${formatPkr(latest.price)} PKR per ${unit}` : ""}
        </p>
        <div className="mt-3">
          <PriceChart data={chart} series={[{ key: "price", name: `${market} retail` }]} />
        </div>
      </section>

      <section className="card p-5 text-sm leading-6 text-[var(--muted)]">
        <p>
          Downloaded price rows: {metrics.inventory.wfp.source_price_rows.toLocaleString("en-PK")}.
          Food retail rows with a price:{" "}
          {metrics.inventory.wfp.food_retail_rows_with_price.toLocaleString("en-PK")}. The
          separate markets file lists {metrics.inventory.wfp.markets_listed_in_markets_file}{" "}
          markets, while the price observations in this download cover{" "}
          {metrics.inventory.wfp.markets_in_price_file.join(", ")}.
        </p>
      </section>
    </div>
  );
}
