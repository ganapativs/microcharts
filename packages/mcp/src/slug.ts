import { STABLE_CHARTS } from "./catalog";

/** Normalize arbitrary chart name/slug input (`"Sparkline"`, `"dot_plot"`, `" MicroBox "`) → kebab-case. */
function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[\s_/]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Alphanumeric-only canonical key (`"SparkBar"`, `"spark-bar"`, `"spark_bar"` → `"sparkbar"`). */
function flatSlug(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

interface ExcludedRedirect {
  slugs: readonly string[];
  note: string;
}

const EXCLUDED_REDIRECTS: Record<string, ExcludedRedirect> = {
  pie: {
    slugs: ["segmented-bar", "micro-donut"],
    note: "Pie charts are intentionally excluded at micro scale — use segmented-bar (linear length) or micro-donut (capped icon size).",
  },
  piechart: {
    slugs: ["segmented-bar", "micro-donut"],
    note: "Pie charts are intentionally excluded at micro scale — use segmented-bar (linear length) or micro-donut (capped icon size).",
  },
  donut: {
    slugs: ["micro-donut", "segmented-bar"],
    note: "Use micro-donut (icon size) or segmented-bar (higher precision).",
  },
  gauge: {
    slugs: ["bullet", "tape-gauge", "progress-ring"],
    note: "Needle gauges are intentionally excluded at micro scale — use bullet, tape-gauge, or progress-ring.",
  },
  needlegauge: {
    slugs: ["bullet", "tape-gauge"],
    note: "Needle gauges are intentionally excluded at micro scale — use bullet or tape-gauge.",
  },
  speedometer: {
    slugs: ["bullet", "tape-gauge"],
    note: "Speedometers are intentionally excluded at micro scale — use bullet or tape-gauge.",
  },
  violin: {
    slugs: ["micro-box", "histogram-strip", "rug-strip"],
    note: "Violin plots are intentionally excluded at micro scale — use micro-box, histogram-strip, or rug-strip.",
  },
  violinplot: {
    slugs: ["micro-box", "histogram-strip", "rug-strip"],
    note: "Violin plots are intentionally excluded at micro scale — use micro-box, histogram-strip, or rug-strip.",
  },
  waffle: {
    slugs: ["icon-array", "activity-grid", "pictogram-row"],
    note: "Waffle charts are intentionally excluded at micro scale — use icon-array, activity-grid, or pictogram-row.",
  },
  wafflechart: {
    slugs: ["icon-array", "activity-grid", "pictogram-row"],
    note: "Waffle charts are intentionally excluded at micro scale — use icon-array, activity-grid, or pictogram-row.",
  },
  battery: {
    slugs: ["progress", "segmented-bar"],
    note: "Battery indicators are intentionally excluded at micro scale — use progress or segmented-bar.",
  },
  batteryindicator: {
    slugs: ["progress", "segmented-bar"],
    note: "Battery indicators are intentionally excluded at micro scale — use progress or segmented-bar.",
  },
  boxplot: {
    slugs: ["micro-box", "percentile-ladder"],
    note: "Use micro-box for a five-number summary.",
  },
  gantt: {
    slugs: ["event-timeline", "trace-fold"],
    note: "Use event-timeline for spans on a row or trace-fold for nested latency spans.",
  },
  ganttchart: {
    slugs: ["event-timeline", "trace-fold"],
    note: "Use event-timeline for spans on a row or trace-fold for nested latency spans.",
  },
  treemap: {
    slugs: ["partition-strip", "segmented-bar"],
    note: "Use partition-strip for two-level hierarchical proportions or segmented-bar for flat shares.",
  },
  candlestick: {
    slugs: ["ohlc"],
    note: "Use ohlc for open/high/low/close price action.",
  },
  radar: {
    slugs: ["star-spoke"],
    note: "Use star-spoke for a multi-metric entity profile.",
  },
  spider: {
    slugs: ["star-spoke"],
    note: "Use star-spoke for a multi-metric entity profile.",
  },
  heatmap: {
    slugs: ["activity-grid", "heat-strip", "heat-cell"],
    note: "Use activity-grid (2D), heat-strip (1D), or heat-cell (single cell).",
  },
  linechart: {
    slugs: ["sparkline", "dual-sparkline"],
    note: "Use sparkline or dual-sparkline.",
  },
  barchart: {
    slugs: ["sparkbar", "mini-bar"],
    note: "Use sparkbar (series) or mini-bar (labeled categories).",
  },
  scatter: {
    slugs: ["micro-scatter", "phase-trace"],
    note: "Use micro-scatter for unordered x/y pairs or phase-trace for coupled trajectories.",
  },
  scatterplot: {
    slugs: ["micro-scatter", "phase-trace"],
    note: "Use micro-scatter for unordered x/y pairs or phase-trace for coupled trajectories.",
  },
  histogram: {
    slugs: ["histogram-strip", "shift-histogram"],
    note: "Use histogram-strip for one distribution or shift-histogram for before/after.",
  },
};

/** Standard Levenshtein edit distance (small strings: chart slugs / prop names). */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = Array.from({ length: n + 1 }, () => 0);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n]!;
}

/** Suggest closest valid string from `candidates` (used for typo prop hints). */
export function closestName(raw: string, candidates: Iterable<string>): string | undefined {
  const target = raw.toLowerCase();
  let best: string | undefined;
  let bestScore = Infinity;
  for (const cand of candidates) {
    const low = cand.toLowerCase();
    // Substring / suffix match (e.g. `showDots` → `dots`, `strokeColor` → `color`)
    if (low.length >= 3 && (target.includes(low) || low.includes(target))) {
      const diff = Math.abs(target.length - low.length) * 0.4;
      if (diff < bestScore) {
        bestScore = diff;
        best = cand;
      }
      continue;
    }
    const dist = levenshtein(target, low);
    const maxAllowed = Math.max(2, Math.floor(Math.max(target.length, low.length) * 0.45));
    if (dist <= maxAllowed && dist < bestScore) {
      bestScore = dist;
      best = cand;
    }
  }
  return best;
}

interface SlugSuggestion {
  suggestions: string[];
  redirectNote?: string;
}

/** Return closest chart slugs (plus excluded-type redirect note when applicable). */
function suggestSlugs(raw: string, limit = 3): SlugSuggestion {
  const flat = flatSlug(raw);
  const redirect = EXCLUDED_REDIRECTS[flat];
  if (redirect) {
    return {
      suggestions: [...redirect.slugs].slice(0, limit),
      redirectNote: redirect.note,
    };
  }

  const norm = normalizeSlug(raw);
  const scored: { slug: string; score: number }[] = [];
  for (const c of STABLE_CHARTS) {
    const cFlat = flatSlug(c.slug);
    let score = Math.min(levenshtein(norm, c.slug), levenshtein(flat, cFlat));
    if (norm.length >= 3 && (c.slug.startsWith(norm) || cFlat.startsWith(flat))) score -= 2;
    else if (norm.length >= 3 && (c.slug.includes(norm) || norm.includes(c.slug))) score -= 1.2;
    scored.push({ slug: c.slug, score });
  }
  scored.sort((a, b) => a.score - b.score || a.slug.localeCompare(b.slug));
  // Only include genuinely close candidates when input isn't total noise,
  // but always surface at least the top few so the caller gets an actionable hint.
  return { suggestions: scored.slice(0, limit).map((s) => s.slug) };
}

/** Build a consistent, actionable unknown-chart error message. */
export function unknownChartMessage(raw: string, prefix = "Unknown chart"): string {
  const { suggestions, redirectNote } = suggestSlugs(raw);
  const parts = [`${prefix} "${raw}".`];
  if (redirectNote) parts.push(redirectNote);
  if (suggestions.length > 0) parts.push(`Did you mean: ${suggestions.join(", ")}?`);
  parts.push(`Call find_microchart(${JSON.stringify(raw)}) to search.`);
  return parts.join(" ");
}
