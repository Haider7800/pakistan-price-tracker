import type { SpiPayload } from "./types";

export function cityIndex(data: SpiPayload, city: string): number {
  return data.cities.indexOf(city);
}

export function itemIndex(data: SpiPayload, itemNo: number): number {
  return data.items.findIndex((item) => item.item_no === itemNo);
}

export function seriesFor(
  data: SpiPayload,
  city: string,
  itemNo: number,
): { week: string; avg: number | null; min: number | null; max: number | null }[] {
  const c = cityIndex(data, city);
  const i = itemIndex(data, itemNo);
  if (c < 0 || i < 0) return [];
  return data.weeks.map((week, w) => ({
    week,
    avg: data.avg[w][c][i],
    min: data.min[w][c][i],
    max: data.max[w][c][i],
  }));
}

/** Insert a null point when two published weeks are more than 14 days apart, so charts do not draw across missing weeks. */
export function withGapBreaks<T extends { week: string }>(
  points: T[],
  maxGapDays = 14,
): Array<T | { week: string; gap: true }> {
  const out: Array<T | { week: string; gap: true }> = [];
  points.forEach((point, index) => {
    if (index > 0) {
      const prev = points[index - 1];
      const gap = Math.round(Math.abs(Date.parse(point.week) - Date.parse(prev.week)) / 86_400_000);
      if (gap > maxGapDays) out.push({ week: `${prev.week}-gap`, gap: true });
    }
    out.push(point);
  });
  return out;
}

export function latestPrice(
  data: SpiPayload,
  city: string,
  itemNo: number,
): number | null {
  const points = seriesFor(data, city, itemNo);
  for (let i = points.length - 1; i >= 0; i -= 1) {
    if (points[i].avg !== null) return points[i].avg;
  }
  return null;
}
