"use client";

import { useMemo, useState } from "react";
import { PriceChart } from "@/components/PriceChart";
import { StatusPanels } from "@/components/StatusPanels";
import { usePriceData } from "@/components/DataProvider";
import { formatPct, formatPkr, formatWeek } from "@/lib/format";
import { seriesFor, withGapBreaks } from "@/lib/series";

export default function ExplorePage() {
  return (
    <StatusPanels>
      <Explore />
    </StatusPanels>
  );
}

function Explore() {
  const { spi, changes } = usePriceData();
  const [city, setCity] = useState("Lahore");
  const [compare, setCompare] = useState("Karachi");
  const [itemNo, setItemNo] = useState(1);
  const [foodOnly, setFoodOnly] = useState(true);

  const items = useMemo(() => {
    if (!spi) return [];
    return foodOnly ? spi.items.filter((item) => item.is_food) : spi.items;
  }, [spi, foodOnly]);

  if (!spi) return null;

  const item = spi.items.find((entry) => entry.item_no === itemNo) ?? spi.items[0];
  const primary = seriesFor(spi, city, item.item_no);
  const secondary = seriesFor(spi, compare, item.item_no);
  const chart = withGapBreaks(primary).map((point) => {
    if ("gap" in point) {
      return { label: "", primary: null, compare: null, min: null, max: null };
    }
    const comparePoint = secondary.find((entry) => entry.week === point.week);
    return {
      label: formatWeek(point.week),
      primary: point.avg,
      compare: comparePoint?.avg ?? null,
      min: point.min,
      max: point.max,
    };
  });

  const recent = [...primary].reverse().slice(0, 12);
  const latestChange = changes.find(
    (row) =>
      row.city === city &&
      row.item_no === item.item_no &&
      row.week_end === spi.weeks[spi.weeks.length - 1],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Explore prices</h1>
        <p className="mt-2 max-w-3xl text-[var(--muted)]">
          Choose a city and commodity. The chart uses the PBS average retail price. The
          table also shows the published minimum and maximum for the selected city.
        </p>
      </div>

      <div className="card grid gap-4 p-4 md:grid-cols-4">
        <label className="text-sm">
          City
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          >
            {spi.cities.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Compare with
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={compare}
            onChange={(event) => setCompare(event.target.value)}
          >
            {spi.cities.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm md:col-span-2">
          Commodity
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={item.item_no}
            onChange={(event) => setItemNo(Number(event.target.value))}
          >
            {items.map((entry) => (
              <option key={entry.item_no} value={entry.item_no}>
                {entry.item} ({entry.unit})
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-4">
          <input
            type="checkbox"
            checked={foodOnly}
            onChange={(event) => setFoodOnly(event.target.checked)}
          />
          Show food and crop items only
        </label>
      </div>

      <section className="card p-5">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl">
              {item.item} in {city}
            </h2>
            <p className="text-sm text-[var(--muted)]">
              Unit: {item.unit}. Latest change:{" "}
              {latestChange ? formatPct(latestChange.change_pct) : "not available"}
            </p>
          </div>
        </div>
        <PriceChart
          data={chart}
          series={[
            { key: "primary", name: city },
            { key: "compare", name: compare },
          ]}
        />
      </section>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">Recent published weeks</h2>
        <div className="table-wrap mt-3">
          <table className="data">
            <thead>
              <tr>
                <th>Week ended</th>
                <th>Min</th>
                <th>Average</th>
                <th>Max</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((point) => {
                const change = changes.find(
                  (row) =>
                    row.city === city &&
                    row.item_no === item.item_no &&
                    row.week_end === point.week,
                );
                return (
                  <tr key={point.week}>
                    <td>{formatWeek(point.week)}</td>
                    <td>{formatPkr(point.min)}</td>
                    <td>{formatPkr(point.avg)}</td>
                    <td>{formatPkr(point.max)}</td>
                    <td className={change && change.change_pct > 0 ? "up" : "down"}>
                      {change ? formatPct(change.change_pct) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
