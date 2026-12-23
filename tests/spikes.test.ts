import { describe, expect, it } from "vitest";
import { flagChange, percentChange, sampleZScore, SPIKE_RULE } from "../src/lib/spikes";
import { withGapBreaks } from "../src/lib/series";

describe("spike rule", () => {
  it("computes percent change from two published prices", () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(90, 100)).toBeCloseTo(-10);
    expect(percentChange(10, 0)).toBeNull();
  });

  it("flags a large move whose z-score clears the threshold", () => {
    const history = [0.4, -0.2, 0.1, 0.3, -0.5, 0.2, 0.0, 0.1];
    const change = 12;
    const z = sampleZScore(change, history);
    expect(z).not.toBeNull();
    const decision = flagChange({
      changePct: change,
      zscore: z,
      historyN: history.length,
      gapDays: 7,
    });
    expect(decision.flagged).toBe(true);
    expect(decision.reason).toBe("pct_and_zscore");
  });

  it("does not flag a change below the percent threshold", () => {
    const decision = flagChange({
      changePct: SPIKE_RULE.percentThreshold - 0.1,
      zscore: 4,
      historyN: 12,
      gapDays: 7,
    });
    expect(decision.flagged).toBe(false);
  });

  it("does not flag a weekly spike when the publication gap is too wide", () => {
    const decision = flagChange({
      changePct: 20,
      zscore: 5,
      historyN: 12,
      gapDays: SPIKE_RULE.maxGapDays + 1,
    });
    expect(decision.flagged).toBe(false);
  });

  it("uses the short-history fallback when too few prior changes exist", () => {
    const decision = flagChange({
      changePct: SPIKE_RULE.fallbackPercent,
      zscore: null,
      historyN: 3,
      gapDays: 7,
    });
    expect(decision).toEqual({
      flagged: true,
      reason: "pct_fallback_short_history",
    });
  });
});

describe("chart gaps", () => {
  it("inserts a break when published weeks are more than 14 days apart", () => {
    const points = withGapBreaks([
      { week: "2025-07-31", avg: 1474.42 },
      { week: "2025-10-16", avg: 2180.64 },
    ]);
    expect(points).toHaveLength(3);
    expect(points[1]).toEqual({ week: "2025-07-31-gap", gap: true });
  });
});
