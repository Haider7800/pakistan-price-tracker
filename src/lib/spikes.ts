import type { PriceChange, SpiPayload } from "./types";

/** Transparent spike rule used by the UI and the tests. */
export const SPIKE_RULE = {
  percentThreshold: 8,
  zscoreThreshold: 2.5,
  fallbackPercent: 12,
  minHistory: 6,
  window: 12,
  maxGapDays: 14,
} as const;

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function sampleZScore(value: number, history: number[]): number | null {
  if (history.length < 2) return null;
  const mean = history.reduce((sum, item) => sum + item, 0) / history.length;
  const variance =
    history.reduce((sum, item) => sum + (item - mean) ** 2, 0) / (history.length - 1);
  if (variance <= 0) return null;
  return (value - mean) / Math.sqrt(variance);
}

export function daysBetween(a: string, b: string): number {
  const ms = Math.abs(Date.parse(a) - Date.parse(b));
  return Math.round(ms / 86_400_000);
}

export function flagChange(input: {
  changePct: number;
  zscore: number | null;
  historyN: number;
  gapDays: number;
}): { flagged: boolean; reason: PriceChange["flag_reason"] } {
  const comparable = input.gapDays <= SPIKE_RULE.maxGapDays;
  if (!comparable || Math.abs(input.changePct) < SPIKE_RULE.percentThreshold) {
    return { flagged: false, reason: null };
  }
  if (
    input.zscore !== null &&
    input.historyN >= SPIKE_RULE.minHistory &&
    Math.abs(input.zscore) >= SPIKE_RULE.zscoreThreshold
  ) {
    return { flagged: true, reason: "pct_and_zscore" };
  }
  if (
    input.historyN < SPIKE_RULE.minHistory &&
    Math.abs(input.changePct) >= SPIKE_RULE.fallbackPercent
  ) {
    return { flagged: true, reason: "pct_fallback_short_history" };
  }
  return { flagged: false, reason: null };
}

export function buildChanges(data: SpiPayload): PriceChange[] {
  const changes: PriceChange[] = [];

  data.cities.forEach((city, cityIndex) => {
    data.items.forEach((item, itemIndex) => {
      const points: { week: string; price: number }[] = [];
      data.weeks.forEach((week, weekIndex) => {
        const price = data.avg[weekIndex][cityIndex][itemIndex];
        if (price !== null) points.push({ week, price });
      });

      const history: number[] = [];
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const cur = points[i];
        const changePct = percentChange(cur.price, prev.price);
        if (changePct === null) continue;
        const gapDays = daysBetween(cur.week, prev.week);
        const window = history.slice(-SPIKE_RULE.window);
        const zscore = sampleZScore(changePct, window);
        const decision = flagChange({
          changePct,
          zscore,
          historyN: window.length,
          gapDays,
        });
        changes.push({
          week_end: cur.week,
          previous_week: prev.week,
          gap_days: gapDays,
          city,
          item_no: item.item_no,
          item: item.item,
          unit: item.unit,
          previous_avg_pkr: prev.price,
          avg_pkr: cur.price,
          change_pkr: cur.price - prev.price,
          change_pct: changePct,
          zscore,
          history_n: window.length,
          comparable_week: gapDays <= SPIKE_RULE.maxGapDays,
          flagged: decision.flagged,
          flag_reason: decision.reason,
        });
        history.push(changePct);
      }
    });
  });

  return changes;
}
