import { describe, expect, it } from "vitest";
import { findChart } from "../src/tools/find";
import { getChart } from "../src/tools/get";

/**
 * 55-query search benchmark covering natural LLM questions, domain jargon,
 * exact/compound names, excluded-type redirects (pie, gauge, speedometer,
 * violin, waffle, battery), and tokenizer edge cases (A/B, p99, pass).
 */
const BENCHMARK_55: ReadonlyArray<readonly [query: string, expected: readonly string[]]> = [
  ["is it trending over time?", ["sparkline", "dual-sparkline"]],
  ["pie chart", ["segmented-bar", "micro-donut"]],
  ["speedometer", ["bullet", "tape-gauge"]],
  ["gauge", ["bullet", "tape-gauge", "thermometer", "progress-ring"]],
  ["battery indicator", ["progress", "segmented-bar"]],
  ["waffle chart", ["icon-array", "activity-grid", "pictogram-row"]],
  ["violin plot", ["micro-box", "histogram-strip", "rug-strip"]],
  ["boxplot", ["micro-box"]],
  ["box plot", ["micro-box"]],
  ["gantt", ["event-timeline", "trace-fold"]],
  ["p99", ["percentile-ladder", "percentile-trace", "micro-box"]],
  ["p50 p95 p99 latency", ["percentile-ladder", "percentile-trace", "micro-box"]],
  ["treemap", ["partition-strip", "segmented-bar"]],
  ["line chart", ["sparkline", "dual-sparkline"]],
  ["spark bar", ["sparkbar"]],
  ["A/B test", ["ab-strips", "shift-histogram"]],
  ["outliers in response time", ["micro-box", "control-strip", "change-point", "rug-strip"]],
  ["memory usage over time", ["sparkline", "horizon", "dual-sparkline"]],
  ["cumulative revenue breakdown", ["waterfall"]],
  ["ranking top 5 items", ["dot-plot", "mini-bar", "bump-strip"]],
  ["uptime", ["coverage-strip", "streak-spark", "event-timeline", "error-budget"]],
  ["error budget", ["error-budget"]],
  ["part to whole", ["segmented-bar", "stacked-area", "partition-strip", "micro-donut"]],
  ["compare two things", ["dumbbell", "slope", "paired-bars"]],
  ["before and after", ["dumbbell", "slope", "paired-bars"]],
  ["actual vs target with bands", ["bullet"]],
  ["candlestick stock price", ["ohlc"]],
  ["conversion funnel drop off", ["funnel"]],
  ["survey agree or disagree", ["likert-strip"]],
  ["cohort retention", ["retention-curve", "cohort-triangle"]],
  ["confusion matrix false positives", ["confusion-grid"]],
  ["model calibration predicted vs observed", ["calibration-strip"]],
  ["sprint burndown", ["burn-chart"]],
  ["backlog queue depth", ["queue-depth"]],
  ["distributed trace flamegraph", ["trace-fold"]],
  ["LLM token confidence hallucinations", ["token-confidence"]],
  ["github contribution heatmap", ["activity-grid", "calendar-strip"]],
  ["order book bid and ask", ["depth-wedge"]],
  ["radar chart multi-metric profile", ["star-spoke"]],
  ["win probability lead change", ["win-prob-worm"]],
  ["pareto 80/20", ["pareto-strip"]],
  ["forecast uncertainty cone", ["forecast-cone"]],
  ["signed kpi percent change", ["delta", "trend-arrow"]],
  ["health status dot", ["status-dot"]],
  ["progress bar percent complete", ["progress", "progress-ring"]],
  ["winning streak win loss", ["streak-spark", "sparkbar"]],
  ["composition over time", ["stacked-area"]],
  ["scatter plot correlation", ["micro-scatter", "phase-trace"]],
  ["histogram distribution skew", ["histogram-strip", "micro-box"]],
  ["audio waveform amplitude", ["waveform", "seismogram"]],
  ["time in range glucose corridor", ["time-in-range"]],
  ["state machine transitions hypnogram", ["hypnogram"]],
  ["inflow vs outflow cash flow", ["net-flow", "balance-beam"]],
  ["rank over time bump chart", ["bump-strip"]],
  ["pass fail streak", ["streak-spark", "sparkbar"]],
];

describe("find_microchart", () => {
  it("ranks sparkline for a trend question (stemmed match)", () => {
    const results = findChart("is it trending over time?");
    expect(results.length).toBeGreaterThan(0);
    expect(results.map((r) => r.slug)).toContain("sparkline");
    expect(results[0]?.why).toBeTruthy();
  });

  it("matches the docs 'compar' intent to comparison charts", () => {
    const results = findChart("compare two things");
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => ["dumbbell", "slope", "paired-bars"].includes(r.slug))).toBe(true);
  });

  it("respects limit and only returns stable slugs", () => {
    const results = findChart("distribution", { limit: 3 });
    expect(results.length).toBeLessThanOrEqual(3);
    for (const r of results) expect(getChart(r.slug)?.status).toBe("stable");
  });

  it("filters by dataShape with whitespace/case normalization and scalar alias", () => {
    const numeric = findChart("trend", { dataShape: "number[]" });
    expect(numeric.length).toBeGreaterThan(0);
    for (const r of numeric) expect(r.dataShape.toLowerCase()).toContain("number[]");

    // Whitespace-stripped `{label,value}[]` matches `{ label, value }[]`
    const labeled = findChart("compare", { dataShape: "{label,value}[]" });
    expect(labeled.length).toBeGreaterThan(0);
    for (const r of labeled)
      expect(r.dataShape.toLowerCase().replace(/\s+/g, "")).toContain("{label,value}[]");

    // `scalar` alias returns charts with no `data` prop
    const scalars = findChart("", { dataShape: "scalar", limit: 10 });
    expect(scalars.length).toBe(10);
    for (const r of scalars) {
      const detail = getChart(r.slug);
      expect(detail?.props.some((p) => p.name === "data")).toBe(false);
    }

    // Empty question + dataShape acts as a catalog filter
    const allNum = findChart("", { dataShape: "number[]", limit: 5 });
    expect(allNum.length).toBe(5);
  });

  it("returns empty for gibberish", () => {
    expect(findChart("zzxqq qwptl")).toEqual([]);
  });

  it("redirects excluded chart types with explanatory `why`", () => {
    const pie = findChart("pie chart");
    expect(pie[0]?.slug).toBe("segmented-bar");
    expect(pie.map((r) => r.slug)).toContain("micro-donut");
    expect(pie[0]?.why).toMatch(/pie/i);

    const speedo = findChart("speedometer");
    expect(speedo[0]?.slug).toBe("bullet");

    const violin = findChart("violin plot");
    expect(violin[0]?.slug).toBe("micro-box");

    const waffle = findChart("waffle chart");
    expect(waffle[0]?.slug).toBe("icon-array");

    const battery = findChart("battery indicator");
    expect(battery[0]?.slug).toBe("progress");
  });

  it("prevents false prefix hits (`treemap` ≠ `tree-rings`) and boosts exact normalized names", () => {
    const tree = findChart("treemap");
    expect(tree[0]?.slug).toBe("partition-strip");
    expect(tree[0]?.slug).not.toBe("tree-rings");

    expect(findChart("spark bar")[0]?.slug).toBe("sparkbar");
    expect(findChart("boxplot")[0]?.slug).toBe("micro-box");
    expect(findChart("A/B test")[0]?.slug).toBe("ab-strips");
  });

  it("clears the 55-query search benchmark (top-1 ≥ 85%, top-5 ≥ 96%, 0 zero-result queries)", () => {
    expect(BENCHMARK_55).toHaveLength(55);
    let top1 = 0;
    let top5 = 0;
    const zeros: string[] = [];
    const misses: string[] = [];

    for (const [q, expected] of BENCHMARK_55) {
      const results = findChart(q, { limit: 5 });
      if (results.length === 0) zeros.push(q);
      const slugs = results.map((r) => r.slug);
      if (slugs[0] && expected.includes(slugs[0])) top1++;
      else misses.push(`${q} → [${slugs.slice(0, 3).join(", ")}] (want ${expected.join("|")})`);
      if (slugs.some((s) => expected.includes(s))) top5++;
    }

    expect(zeros, `zero-result queries: ${zeros.join(", ")}`).toEqual([]);
    expect(
      top1 / BENCHMARK_55.length,
      `top-1 ${top1}/${BENCHMARK_55.length} misses: ${misses.join("; ")}`,
    ).toBeGreaterThanOrEqual(0.85);
    expect(
      top5 / BENCHMARK_55.length,
      `top-5 ${top5}/${BENCHMARK_55.length}`,
    ).toBeGreaterThanOrEqual(0.96);
  });
});

describe("get_microchart", () => {
  it("returns full wiring for sparkline", () => {
    const g = getChart("sparkline");
    expect(g).toBeDefined();
    expect(g?.staticImport).toBe("@microcharts/react/sparkline");
    expect(g?.props.some((p) => p.name === "data")).toBe(true);
    expect(g?.sharedProps.length).toBeGreaterThan(0);
    expect(g?.example.code).toContain("Sparkline");
  });

  it("normalizes PascalCase, underscores, spaces, and casing in slugs", () => {
    expect(getChart("Sparkline")?.slug).toBe("sparkline");
    expect(getChart("dot_plot")?.slug).toBe("dot-plot");
    expect(getChart("DotPlot")?.slug).toBe("dot-plot");
    expect(getChart(" sparkline ")?.slug).toBe("sparkline");
    expect(getChart("SparkBar")?.slug).toBe("sparkbar");
    expect(getChart("MicroBox")?.slug).toBe("micro-box");
  });

  it("prepends sample-data defs into a runnable example", () => {
    const g = getChart("waterfall");
    expect(g?.example.code).toContain("Waterfall");
  });

  it("returns undefined for an unknown slug", () => {
    expect(getChart("does-not-exist")).toBeUndefined();
  });
});
