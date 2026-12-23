import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildChanges } from "../src/lib/spikes";
import type { MetricsPayload, SpiPayload, WfpPayload } from "../src/lib/types";

const root = path.resolve(__dirname, "..");

function readJson<T>(relative: string): T {
  return JSON.parse(readFileSync(path.join(root, relative), "utf8")) as T;
}

describe("downloaded price snapshot", () => {
  const spi = readJson<SpiPayload>("public/data/spi.json");
  const wfp = readJson<WfpPayload>("public/data/wfp.json");
  const metrics = readJson<MetricsPayload>("public/data/metrics.json");

  it("keeps the verified Islamabad wheat-flour price from the 17 Dec 2026 annexure", () => {
    const week = spi.weeks.indexOf("2026-12-17");
    const city = spi.cities.indexOf("Islamabad");
    const item = spi.items.findIndex((entry) => entry.item_no === 1);
    expect(week).toBeGreaterThanOrEqual(0);
    expect(spi.avg[week][city][item]).toBe(3809.97);
    expect(spi.min[week][city][item]).toBe(3800);
    expect(spi.max[week][city][item]).toBe(3840);
  });

  it("matches inventory counts to the compact SPI payload", () => {
    expect(spi.weeks).toHaveLength(metrics.inventory.pbs.weeks);
    expect(spi.weeks[0]).toBe(metrics.inventory.pbs.first_week);
    expect(spi.weeks.at(-1)).toBe(metrics.inventory.pbs.last_week);
    expect(spi.items).toHaveLength(51);
    expect(spi.cities).toHaveLength(18);

    let priced = 0;
    let missing = 0;
    for (const week of spi.avg) {
      for (const city of week) {
        for (const price of city) {
          if (price === null) missing += 1;
          else {
            priced += 1;
            expect(price).toBeGreaterThan(0);
          }
        }
      }
    }
    expect(priced).toBe(metrics.inventory.pbs.rows_with_average_price);
    expect(missing).toBe(metrics.inventory.pbs.rows_missing_average_price);
    expect(priced + missing).toBe(metrics.inventory.pbs.parsed_rows);
  });

  it("recomputes the same latest-week spike count as the build inventory", () => {
    const changes = buildChanges(spi);
    const latest = spi.weeks[spi.weeks.length - 1];
    const flagged = changes.filter((row) => row.flagged);
    const latestFlagged = flagged.filter((row) => row.week_end === latest);
    expect(changes).toHaveLength(metrics.inventory.pbs.change_rows);
    expect(flagged).toHaveLength(metrics.inventory.pbs.flagged_changes);
    expect(latestFlagged).toHaveLength(metrics.inventory.pbs.latest_week_flagged_changes);
  });

  it("keeps WFP food rows inside the downloaded coverage", () => {
    expect(wfp.rows).toHaveLength(metrics.inventory.wfp.food_retail_rows_with_price);
    expect(wfp.markets).toEqual(metrics.inventory.wfp.markets_in_price_file);
    expect(wfp.dates[0]).toBe(metrics.inventory.wfp.first_date);
    expect(wfp.dates.at(-1)).toBe(metrics.inventory.wfp.last_date);
    const wheat = wfp.rows.find(
      (row) =>
        row.date === "2004-01-15" &&
        row.market === "Quetta" &&
        row.commodity === "Wheat flour",
    );
    expect(wheat?.price_pkr).toBe(13);
  });

  it("records held-out forecast metrics from the evaluation run", () => {
    expect(metrics.pbs_forecast.metrics.naive.n).toBe(256);
    expect(metrics.pbs_forecast.metrics.naive.mae_pkr).toBe(5.3012);
    expect(metrics.pbs_forecast.metrics.holt.mae_pkr).toBe(6.9511);
    expect(metrics.wfp_forecast.metrics.naive.n).toBe(780);
    expect(metrics.wfp_forecast.metrics.naive.mape_pct).toBe(3.1857);
    expect(metrics.pbs_forecast.metrics.naive.mae_pkr).toBeLessThan(
      metrics.pbs_forecast.metrics.holt.mae_pkr,
    );
  });
});
