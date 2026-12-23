"use client";

import { useMemo, useState } from "react";
import { StatusPanels } from "@/components/StatusPanels";
import { usePriceData } from "@/components/DataProvider";
import { formatPct, formatPkr, formatWeek } from "@/lib/format";
import { SPIKE_RULE } from "@/lib/spikes";

export default function SpikesPage() {
  return (
    <StatusPanels>
      <Spikes />
    </StatusPanels>
  );
}

function Spikes() {
  const { spi, changes, metrics } = usePriceData();
  const [week, setWeek] = useState("latest");
  const [foodOnly, setFoodOnly] = useState(true);
  const [city, setCity] = useState("all");

  const rows = useMemo(() => {
    if (!spi) return [];
    const target = week === "latest" ? spi.weeks[spi.weeks.length - 1] : week;
    return changes
      .filter((row) => row.flagged)
      .filter((row) => (week === "all" ? true : row.week_end === target))
      .filter((row) => (city === "all" ? true : row.city === city))
      .filter((row) => {
        if (!foodOnly) return true;
        return spi.items.find((item) => item.item_no === row.item_no)?.is_food;
      })
      .sort((a, b) => Math.abs(b.change_pct) - Math.abs(a.change_pct));
  }, [spi, changes, week, foodOnly, city]);

  if (!spi || !metrics) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl">Spike watch</h1>
        <p className="mt-2 max-w-3xl text-[var(--muted)]">
          A flag is a transparent screen, not an official PBS alert. It uses only the
          published average price for the same city and item.
        </p>
      </div>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">The rule</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-6">
          <li>
            Compare the average price with the previous published price for that city and
            item. If either price is missing, no change is computed.
          </li>
          <li>
            The two publications must be at most {SPIKE_RULE.maxGapDays} days apart. Wider
            gaps are shown as changes elsewhere, but they are not treated as weekly spikes.
          </li>
          <li>
            The absolute change must be at least {SPIKE_RULE.percentThreshold}%.
          </li>
          <li>
            If at least {SPIKE_RULE.minHistory} earlier week-to-week percent changes exist,
            the absolute z-score of this change against up to the previous{" "}
            {SPIKE_RULE.window} changes must be at least {SPIKE_RULE.zscoreThreshold}. The
            z-score uses the sample standard deviation.
          </li>
          <li>
            If fewer than {SPIKE_RULE.minHistory} earlier changes exist, the flag instead
            requires an absolute change of at least {SPIKE_RULE.fallbackPercent}%.
          </li>
        </ol>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Across the downloaded weeks this rule flagged{" "}
          {metrics.inventory.pbs.flagged_changes.toLocaleString("en-PK")} changes. PBS
          annexure zeros are treated as missing prices, not as zero-rupee goods.
        </p>
      </section>

      <div className="card grid gap-4 p-4 md:grid-cols-3">
        <label className="text-sm">
          Week
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={week}
            onChange={(event) => setWeek(event.target.value)}
          >
            <option value="latest">Latest week</option>
            <option value="all">All downloaded weeks</option>
            {[...spi.weeks].reverse().map((value) => (
              <option key={value} value={value}>
                {formatWeek(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          City
          <select
            className="mt-1 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          >
            <option value="all">All cities</option>
            {spi.cities.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={foodOnly}
            onChange={(event) => setFoodOnly(event.target.checked)}
          />
          Food and crop items only
        </label>
      </div>

      <section className="card p-5">
        <h2 className="font-serif text-2xl">{rows.length} flagged changes</h2>
        <div className="table-wrap mt-3">
          <table className="data">
            <thead>
              <tr>
                <th>Week</th>
                <th>City</th>
                <th>Item</th>
                <th>Previous</th>
                <th>Price</th>
                <th>Change</th>
                <th>Z-score</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 200).map((row) => (
                <tr key={`${row.week_end}-${row.city}-${row.item_no}`}>
                  <td>{formatWeek(row.week_end)}</td>
                  <td>{row.city}</td>
                  <td>{row.item}</td>
                  <td>{formatPkr(row.previous_avg_pkr)}</td>
                  <td>{formatPkr(row.avg_pkr)}</td>
                  <td className={row.change_pct > 0 ? "up" : "down"}>{formatPct(row.change_pct)}</td>
                  <td>{row.zscore === null ? "—" : row.zscore.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 200 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            Showing the 200 largest absolute changes in this filter.
          </p>
        ) : null}
      </section>
    </div>
  );
}
