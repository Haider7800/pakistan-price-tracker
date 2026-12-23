"use client";

import { useMemo, useState } from "react";
import { PriceChart } from "@/components/PriceChart";
import { StatusPanels } from "@/components/StatusPanels";
import { usePriceData } from "@/components/DataProvider";
import { formatPkr, formatWeek } from "@/lib/format";
import { seriesFor, withGapBreaks } from "@/lib/series";

export default function ForecastPage() {
  return (
    <StatusPanels>
      <Forecast />
    </StatusPanels>
  );
}

function Forecast() {
  const { spi, metrics } = usePriceData();
  const [itemName, setItemName] = useState("Wheat Flour Bag");

  const chart = useMemo(() => {
    if (!spi || !metrics) return [];
    const item = spi.items.find((entry) => entry.item === itemName);
    if (!item) return [];
    const holdout = new Set(metrics.pbs_forecast.holdout_weeks);
    const points = seriesFor(spi, "National Average", item.item_no)
      .filter((point) => holdout.has(point.week) || point.week < metrics.pbs_forecast.holdout_weeks[0])
      .slice(-16);
    return withGapBreaks(points).map((point) => ({
      label: "gap" in point ? "" : formatWeek(point.week),
      actual: "gap" in point ? null : point.avg,
    }));
  }, [spi, metrics, itemName]);

  if (!spi || !metrics) return null;
  const pbs = metrics.pbs_forecast;
  const wfp = metrics.wfp_forecast;
  const selected = pbs.latest_forecasts.find((row) => row.item === itemName);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Forecast check</h1>
        <p className="mt-2 max-w-3xl text-[var(--muted)]">
          The contribution here is a short-horizon forecast scored on held-out published
          prices. The models are simple on purpose, and the naive baseline is reported
          beside them.
        </p>
      </div>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">PBS national food prices, one week ahead</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{pbs.holdout_rule}</p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Held-out weeks: {pbs.holdout_weeks.map(formatWeek).join(", ")}. Scored
          item-weeks: {pbs.scored_item_weeks}. Items scored: {pbs.items_scored}.
        </p>
        <MetricTable metrics={pbs.metrics} />
        <p className="mt-3 text-sm leading-6">
          On this held-out slice, the naive forecast — repeat the last national average —
          had the lowest mean absolute error. Holt beat naive on {pbs.holt_beats_naive_items}{" "}
          of {pbs.items_scored} items. The moving average beat naive on{" "}
          {pbs.moving_average_beats_naive_items} items. Weekly staple prices in this window
          were persistent, so the last price was hard to beat.
        </p>
      </section>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">WFP retail food prices, one month ahead</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{wfp.holdout_rule}</p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Series scored: {wfp.series_scored}. Points scored: {wfp.scored_points}.
        </p>
        <MetricTable metrics={wfp.metrics} />
        <p className="mt-3 text-sm leading-6">
          The same ranking held on the monthly WFP slice: naive had the lowest MAE, then
          the three-month moving average, then Holt.
        </p>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl">Latest national path</h2>
            <p className="text-sm text-[var(--muted)]">
              The chart shows published national averages only. Forecasts are listed below
              and are not drawn as if they were observations.
            </p>
          </div>
          <label className="block w-full min-w-0 text-sm sm:w-80">
            Item
            <select
              className="mt-1 block w-full max-w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
              value={itemName}
              onChange={(event) => setItemName(event.target.value)}
            >
              {pbs.latest_forecasts.map((row) => (
                <option key={row.item}>{row.item}</option>
              ))}
            </select>
          </label>
        </div>
        <PriceChart data={chart} series={[{ key: "actual", name: "Published national average" }]} />
        {selected ? (
          <dl className="mt-4 grid gap-3 sm:grid-cols-4 text-sm">
            <div>
              <dt className="text-[var(--muted)]">Last published</dt>
              <dd className="font-serif text-xl">{formatPkr(selected.last_price_pkr)}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Naive next week</dt>
              <dd className="font-serif text-xl">{formatPkr(selected.naive_pkr)}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">4-week average</dt>
              <dd className="font-serif text-xl">{formatPkr(selected.moving_average_pkr)}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Holt next week</dt>
              <dd className="font-serif text-xl">{formatPkr(selected.holt_pkr)}</dd>
            </div>
          </dl>
        ) : null}
      </section>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">Item-level holdout MAE</h2>
        <div className="table-wrap mt-3">
          <table className="data">
            <thead>
              <tr>
                <th>Item</th>
                <th>Weeks</th>
                <th>Naive</th>
                <th>Moving average</th>
                <th>Holt</th>
              </tr>
            </thead>
            <tbody>
              {pbs.per_item.map((row) => (
                <tr key={row.item}>
                  <td>{row.item}</td>
                  <td>{row.n}</td>
                  <td>{formatPkr(row.mae_naive)}</td>
                  <td>{formatPkr(row.mae_moving_average)}</td>
                  <td>{formatPkr(row.mae_holt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function MetricTable({
  metrics,
}: {
  metrics: Record<string, { n: number; mae_pkr: number; rmse_pkr: number; mape_pct: number }>;
}) {
  return (
    <div className="table-wrap mt-4">
      <table className="data">
        <thead>
          <tr>
            <th>Model</th>
            <th>N</th>
            <th>MAE (PKR)</th>
            <th>RMSE (PKR)</th>
            <th>MAPE</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(metrics).map(([name, row]) => (
            <tr key={name}>
              <td>{name.replace("_", " ")}</td>
              <td>{row.n}</td>
              <td>{formatPkr(row.mae_pkr, 4)}</td>
              <td>{formatPkr(row.rmse_pkr, 4)}</td>
              <td>{row.mape_pct.toFixed(4)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
