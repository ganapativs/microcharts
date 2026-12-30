import type { ChartEntry } from "./types";

/**
 * Scorer for `find_microchart` — pre-indexed IDF scorer + curated domain
 * synonyms + excluded-type redirects (pie → segmented-bar/micro-donut,
 * gauge/speedometer → bullet, violin → micro-box, waffle → icon-array,
 * battery → progress).
 *
 * Per-chart field tokens and document frequencies are computed ONCE per corpus
 * and cached in a WeakMap, keeping warm `findChart` latency well under 0.1 ms.
 */

const STOP = new Set([
  "a",
  "an",
  "the",
  "is",
  "it",
  "of",
  "to",
  "for",
  "in",
  "on",
  "and",
  "or",
  "my",
  "how",
  "what",
  "which",
  "where",
  "does",
  "do",
  "show",
  "me",
  "chart",
  "charts",
  "plot",
  "plots",
  "graph",
  "graphs",
  "microchart",
  "microcharts",
  "with",
  "by",
  "that",
  "this",
  "i",
  "want",
  "need",
  "over",
  "vs",
  "versus",
  "am",
  "are",
  "be",
  "can",
  "many",
  "much",
  "indicator",
  "visualization",
  "viz",
  "display",
]);

/** Context nouns that appear across many unrelated prompts — dampened so domain terms lead. */
const GENERIC_DAMPENED = new Set(["time", "data", "value", "metric", "number", "usag", "respons"]);

const SUFFIXES = [
  "ations",
  "ation",
  "ions",
  "ence",
  "ance",
  "ing",
  "ion",
  "ent",
  "ant",
  "ly",
  "es",
  "ed",
  "s",
];

function stem(word: string): string {
  if (word.includes("/")) return word;
  for (const suffix of SUFFIXES) {
    if (word.length - suffix.length < 3 || !word.endsWith(suffix)) continue;
    // Never strip trailing `s` from double-s (`pass`, `loss`, `class`, `progress`)
    // or Latin/Greek singular nouns (`status`, `bias`, `axis`, `series`, `focus`).
    if (
      suffix === "s" &&
      (word.endsWith("ss") || word.endsWith("us") || word.endsWith("is") || word.endsWith("as"))
    ) {
      continue;
    }
    return word.slice(0, word.length - suffix.length);
  }
  return word;
}

function split(text: string): string[] {
  // Preserve `a/b` (e.g. "A/B test") as an intact token before splitting on punctuation.
  const preserved = text
    .replace(/\b([a-zA-Z])\/([a-zA-Z])\b/g, "$1__SLASH__$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase();
  return preserved
    .split(/[^a-z0-9_]+/)
    .filter(Boolean)
    .map((t) => t.replace(/__slash__/g, "/"));
}

function words(text: string): string[] {
  return split(text).map(stem);
}

export function tokenize(text: string): string[] {
  return [
    ...new Set(
      split(text)
        .filter((t) => (t.length > 1 || t.includes("/")) && !STOP.has(t))
        .map(stem),
    ),
  ];
}

/**
 * Asymmetric prefix match:
 * - Exact match always passes.
 * - Query term as prefix of indexed word (`"compar"` → `"comparison"`) when len ≥ 4.
 * - Indexed word as prefix of query term ONLY for tight morphological variants
 *   (`word.length >= 5` and ≤ 3 extra chars) — prevents `"tree"` matching `"treemap"`.
 */
function wordMatch(term: string, word: string): boolean {
  if (term === word) return true;
  if (term.length >= 4 && word.startsWith(term)) return true;
  if (word.length >= 5 && term.startsWith(word) && term.length - word.length <= 3) return true;
  return false;
}

interface ConceptRule {
  /** Phrase or token regex tested against the normalized lowercase question. */
  match: RegExp;
  /** Ranked chart slugs to boost (earlier entries get slightly higher weight). */
  slugs: readonly string[];
  /** Base boost score added for the #1 slug (decays slightly per rank). */
  boost: number;
  /** Optional explanatory `why` (especially for excluded-type redirects). */
  why?: string;
}

/**
 * Curated synonym, domain-jargon, and excluded-type redirect rules.
 * Keeps `find_microchart` accurate on real LLM prompts without needing embeddings.
 */
const CONCEPTS: readonly ConceptRule[] = [
  // Excluded types (CLAUDE.md "Not shipped by design") — explicit honest redirects
  {
    match: /\bpie\b/,
    slugs: ["segmented-bar", "micro-donut"],
    boost: 22,
    why: "Replaces pie charts at micro scale (honest linear length or capped icon donut)",
  },
  {
    match: /\b(speedometer|needle\s*gauge|dial\s*gauge)\b/,
    slugs: ["bullet", "tape-gauge", "progress-ring"],
    boost: 22,
    why: "Replaces needle gauges/speedometers at micro scale (value vs target & qualitative bands)",
  },
  {
    match: /\bgauge\b/,
    slugs: ["bullet", "tape-gauge", "thermometer", "progress-ring"],
    boost: 16,
    why: "Replaces needle gauges at micro scale (value against target and bands)",
  },
  {
    match: /\bviolin\b/,
    slugs: ["micro-box", "histogram-strip", "rug-strip"],
    boost: 22,
    why: "Replaces violin plots at micro scale (five-number summary or compact distribution)",
  },
  {
    match: /\bwaffle\b/,
    slugs: ["icon-array", "activity-grid", "pictogram-row"],
    boost: 22,
    why: "Replaces waffle charts at micro scale (countable unit grid)",
  },
  {
    match: /\bbattery\b/,
    slugs: ["progress", "segmented-bar", "thermometer"],
    boost: 22,
    why: "Replaces battery indicators at micro scale (exact fill level + percent)",
  },

  // Compound & domain synonyms
  {
    match: /\b(box\s*plot|boxplot|whisker|five[\s-]number|iqr|interquartile)\b/,
    slugs: ["micro-box", "percentile-ladder"],
    boost: 20,
    why: "Five-number summary (min, Q1, median, Q3, max)",
  },
  {
    match: /\bgantt\b/,
    slugs: ["event-timeline", "trace-fold"],
    boost: 20,
    why: "Spans and durations along a timeline (micro Gantt)",
  },
  {
    match: /\b(tree\s*map|treemap|hierarch(?:y|ical)\s*(?:proportion|share|breakdown|part))\b/,
    slugs: ["partition-strip", "segmented-bar"],
    boost: 22,
    why: "Two-level hierarchical proportions (micro treemap)",
  },
  {
    match: /\b(p50|p90|p95|p99|p999|p99\.9|tail\s+latency|percentiles?)\b/,
    slugs: ["percentile-ladder", "percentile-trace", "micro-box"],
    boost: 18,
    why: "Tail percentiles (p50/p95/p99) on one strip",
  },
  {
    match: /\b(uptime|downtime|availability|outages?)\b/,
    slugs: ["coverage-strip", "streak-spark", "event-timeline", "error-budget"],
    boost: 16,
    why: "Uptime, gaps, and incident spans over time",
  },
  {
    match: /\b(sla|slo|error\s*budget|burn\s*rate)\b/,
    slugs: ["error-budget", "coverage-strip", "dual-window-meter"],
    boost: 18,
  },
  {
    match:
      /\b(cumulative\s+(?:revenue\s+)?breakdown|p&l|pnl|profit\s+and\s+loss|bridge\s+chart|running\s+total)\b/,
    slugs: ["waterfall"],
    boost: 20,
    why: "How signed deltas compose into a cumulative total",
  },
  {
    match: /\b(outliers?|anomal(?:y|ies)|control\s*limits?|spc|shewhart)\b/,
    slugs: ["micro-box", "control-strip", "change-point", "rug-strip"],
    boost: 16,
    why: "Spots outliers, control-limit breaches, and regime shifts",
  },
  {
    match: /\b(regime\s*shift|step\s*change|change[\s-]point|breakpoint)\b/,
    slugs: ["change-point", "control-strip"],
    boost: 18,
  },
  {
    match: /\b(rank(?:ing|s)?|top\s+\d+|leaderboard|standings?)\b/,
    slugs: ["dot-plot", "mini-bar", "bump-strip"],
    boost: 15,
    why: "Ranks named items on a shared scale (or rank trajectory over time)",
  },
  {
    match: /\b(rank\s+over\s+time|position\s+over\s+time|bump\s+chart)\b/,
    slugs: ["bump-strip", "percentile-trace"],
    boost: 19,
  },
  {
    match: /\b(line\s*chart|line\s*graph|time\s*series|over\s+time|trend(?:ing|s)?)\b/,
    slugs: ["sparkline", "dual-sparkline", "horizon"],
    boost: 10,
  },
  {
    match: /\b(memory|cpu|disk|bandwidth|traffic)\s+(?:usage\s+)?over\s+time\b/,
    slugs: ["sparkline", "horizon", "dual-sparkline"],
    boost: 15,
    why: "Inline trend over ordered time samples",
  },
  {
    match: /\b(bar\s*chart|column\s*chart)\b/,
    slugs: ["sparkbar", "mini-bar"],
    boost: 14,
  },
  {
    match:
      /\b(a\/b|ab\s*test|experiment|treatment\s+(?:vs|and)\s+control|control\s+(?:vs|and)\s+treatment)\b/,
    slugs: ["ab-strips", "shift-histogram", "dumbbell"],
    boost: 20,
    why: "Compares control vs treatment distributions side by side",
  },
  {
    match: /\b(candlestick|ohlc|stock\s*price|price\s*action|open\s+high\s+low\s+close)\b/,
    slugs: ["ohlc"],
    boost: 20,
  },
  {
    match: /\b(radar|spider\s*(?:chart|plot)|star\s*plot|multi[\s-]metric\s+profile)\b/,
    slugs: ["star-spoke"],
    boost: 20,
  },
  {
    match: /\b(heat\s*map|heatmap|contribution\s*graph|github\s*grid)\b/,
    slugs: ["activity-grid", "heat-strip", "heat-cell", "calendar-strip"],
    boost: 16,
  },
  {
    match: /\b(funnel|conversion|pipeline\s+leak|drop[\s-]?off|checkout\s+stages?)\b/,
    slugs: ["funnel"],
    boost: 18,
  },
  {
    match: /\b(likert|survey|nps|agree\s*(?:or|\/)\s*disagree|sentiment\s*scale)\b/,
    slugs: ["likert-strip"],
    boost: 18,
  },
  {
    match: /\b(cohort|retention|churn)\b/,
    slugs: ["retention-curve", "cohort-triangle"],
    boost: 18,
  },
  {
    match: /\b(forecast|prediction\s+interval|confidence\s+(?:band|interval)|uncertainty)\b/,
    slugs: ["forecast-cone", "graded-band", "quantile-dots"],
    boost: 16,
  },
  {
    match: /\b(scatter|correlation|x\s*(?:vs|and)\s*y|two\s+variables)\b/,
    slugs: ["micro-scatter", "phase-trace"],
    boost: 16,
  },
  {
    match:
      /\b(confusion\s*matrix|false\s*positive|precision\s*(?:and|\/)\s*recall|classifier\s+errors?)\b/,
    slugs: ["confusion-grid", "calibration-strip"],
    boost: 20,
  },
  {
    match: /\b(calibrat(?:ed|ion)|brier|predicted\s+(?:vs|against)\s+observed)\b/,
    slugs: ["calibration-strip"],
    boost: 20,
  },
  {
    match: /\b(burn\s*down|burndown|burn\s*up|burnup|sprint\s+progress|plan\s+vs\s+actual)\b/,
    slugs: ["burn-chart"],
    boost: 18,
  },
  {
    match: /\b(backlog|queue\s*depth|draining|growing\s+queue)\b/,
    slugs: ["queue-depth"],
    boost: 18,
  },
  {
    match: /\b(flame\s*graph|flamegraph|distributed\s+trace|trace\s+spans?|critical\s+path)\b/,
    slugs: ["trace-fold", "event-timeline"],
    boost: 20,
  },
  {
    match: /\b(token\s+confidence|logprob|hallucinat(?:ion|ing)|llm\s+(?:output|confidence))\b/,
    slugs: ["token-confidence"],
    boost: 20,
  },
  {
    match: /\b(kpi\s+change|percent\s+change|delta|up\s+or\s+down|signed\s+change)\b/,
    slugs: ["delta", "trend-arrow"],
    boost: 16,
  },
  {
    match:
      /\b(before\s+(?:and|vs|to)\s+after|start\s+(?:and|to)\s+end|two\s+(?:periods|moments))\b/,
    slugs: ["dumbbell", "slope", "paired-bars"],
    boost: 16,
  },
  {
    match: /\bcompar(?:e|ing|ison|isons)\b/,
    slugs: ["dumbbell", "slope", "paired-bars", "dot-plot", "mini-bar"],
    boost: 8,
  },
  {
    match:
      /\b(part\s+to\s+whole|parts\s+of\s+a\s+whole|proportions?|breakdown|composition|share\s+of)\b/,
    slugs: ["segmented-bar", "stacked-area", "partition-strip", "micro-donut"],
    boost: 14,
  },
  {
    match: /\b(composition\s+over\s+time|mix\s+shift|stacked\s+area)\b/,
    slugs: ["stacked-area"],
    boost: 20,
  },
  {
    match: /\b(actual\s+(?:vs|against)\s+(?:target|goal|quota|budget)|target\s+and\s+bands)\b/,
    slugs: ["bullet", "dual-window-meter", "progress"],
    boost: 16,
  },
  {
    match: /\b(actual\s+(?:vs|against)\s+(?:expected|planned|budget)\s+(?:by|per)\s+categor)\b/,
    slugs: ["paired-bars"],
    boost: 18,
  },
  {
    match: /\b(pareto|80\s*\/\s*20|vital\s+few)\b/,
    slugs: ["pareto-strip"],
    boost: 20,
  },
  {
    match: /\b(win\s*loss|win[\s-]loss|streaks?|winning\s+streak)\b/,
    slugs: ["streak-spark", "sparkbar"],
    boost: 16,
  },
  {
    match: /\b(win\s+prob(?:ability)?|lead\s+(?:change|flip)|match\s+momentum)\b/,
    slugs: ["win-prob-worm"],
    boost: 20,
  },
  {
    match:
      /\b(order\s*book|orderbook|bid\s*(?:and|\/)\s*ask|supply\s+(?:and|vs)\s+demand|market\s+depth)\b/,
    slugs: ["depth-wedge"],
    boost: 20,
  },
  {
    match: /\b(audio|waveform|sound\s*wave|amplitude)\b/,
    slugs: ["waveform", "seismogram"],
    boost: 18,
  },
  {
    match: /\b(seasonality|seasonal|cyclic|day\s+of\s+week|diurnal)\b/,
    slugs: ["cycle-plot", "folded-day-band", "spiral-year"],
    boost: 16,
  },
  {
    match: /\b(inflow\s+(?:vs|and)\s+outflow|in\s+vs\s+out|net\s+flow|cash\s*flow)\b/,
    slugs: ["net-flow", "balance-beam"],
    boost: 18,
  },
  {
    match: /\b(health\s+status|service\s+status|online\s+offline|status\s+dot)\b/,
    slugs: ["status-dot", "heartbeat-blip", "orbit-status"],
    boost: 16,
  },
  {
    match: /\b(eta|time\s+remaining|estimated\s+time)\b/,
    slugs: ["eta-bar", "hourglass"],
    boost: 18,
  },
  {
    match: /\b(progress\s+bar|completion|percent\s+complete)\b/,
    slugs: ["progress", "progress-ring", "eta-bar"],
    boost: 16,
  },
  {
    match: /\b(distribution|histogram|spread|skew)\b/,
    slugs: ["histogram-strip", "micro-box", "rug-strip", "quantile-dots"],
    boost: 10,
  },
  {
    match: /\b(state\s+(?:machine|timeline|transitions?)|sleep\s+stages?|hypnogram)\b/,
    slugs: ["hypnogram"],
    boost: 20,
  },
  {
    match: /\b(time\s+in\s+range|glucose|corridor|in[\s-]range)\b/,
    slugs: ["time-in-range"],
    boost: 18,
  },
  {
    match: /\b(diff|added\s+(?:and|vs)\s+removed|insertions?\s+(?:and|vs)\s+deletions?)\b/,
    slugs: ["data-diff"],
    boost: 18,
  },
  {
    match: /\b(rubric|weighted\s+score|criteria\s+score)\b/,
    slugs: ["rubric-strip"],
    boost: 18,
  },
  {
    match: /\b(benchmark|peer\s+group|compared\s+to\s+peers)\b/,
    slugs: ["benchmark-strip", "dual-sparkline"],
    boost: 16,
  },
  {
    match: /\b(elevation|route\s+profile|climb\s+grade)\b/,
    slugs: ["grade-profile"],
    boost: 20,
  },
  {
    match: /\b(weather|metar|wind\s+direction|wind\s+speed)\b/,
    slugs: ["station-glyph", "wind-barb", "thermometer"],
    boost: 16,
  },
  {
    match: /\b(rate\s+(?:and|vs|with)\s+volume|sample\s+size)\b/,
    slugs: ["rate-volume"],
    boost: 18,
  },
  {
    match: /\b(spread\s+between|two\s+series\s+lead|gap\s+between\s+two\s+series)\b/,
    slugs: ["spread-band", "dual-sparkline"],
    boost: 18,
  },
  {
    match: /\b(measurement\s+bias|bland[\s-]altman|systematic\s+disagree)\b/,
    slugs: ["bias-strip"],
    boost: 20,
  },
];

interface IndexedField {
  words: string[];
  wordSet: Set<string>;
  weight: number;
}

interface IndexedChart {
  chart: ChartEntry;
  normSlug: string;
  normName: string;
  fields: IndexedField[];
  bestForWords: { text: string; words: string[] }[];
}

interface CorpusIndex {
  size: number;
  df: Map<string, number>;
  idfCache: Map<string, number>;
  byChart: Map<ChartEntry, IndexedChart>;
}

const indexCache = new WeakMap<ChartEntry[], CorpusIndex>();

function mkField(ws: string[], weight: number): IndexedField {
  return { words: ws, wordSet: new Set(ws), weight };
}

function indexChart(c: ChartEntry): IndexedChart {
  return {
    chart: c,
    normSlug: c.slug.replace(/-/g, ""),
    normName: c.name.toLowerCase().replace(/[^a-z0-9]/g, ""),
    fields: [
      mkField([...words(c.name), ...words(c.slug)], 3.5),
      mkField(words(c.tagline), 3),
      mkField(c.bestFor.flatMap(words), 4),
      mkField(words(c.dataShape), 1),
      mkField(words(c.encoding.channel), 1),
      mkField(words(c.collection), 1),
    ],
    bestForWords: c.bestFor.map((text) => ({ text, words: words(text) })),
  };
}

function getIndex(corpus: ChartEntry[]): CorpusIndex {
  const existing = indexCache.get(corpus);
  if (existing && existing.size === corpus.length) return existing;

  const df = new Map<string, number>();
  const byChart = new Map<ChartEntry, IndexedChart>();
  for (const c of corpus) {
    const ic = indexChart(c);
    byChart.set(c, ic);
    const seen = new Set<string>();
    for (const f of ic.fields) for (const w of f.wordSet) seen.add(w);
    for (const w of seen) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const idx: CorpusIndex = { size: corpus.length, df, idfCache: new Map(), byChart };
  indexCache.set(corpus, idx);
  return idx;
}

function idf(term: string, idx: CorpusIndex): number {
  const cached = idx.idfCache.get(term);
  if (cached !== undefined) return cached;
  let n = idx.df.get(term) ?? 0;
  if (n === 0) {
    for (const [w, count] of idx.df) {
      if (wordMatch(term, w)) n = Math.max(n, count);
    }
  }
  const base = n === 0 ? 1 : Math.max(0.2, Math.log(idx.size / n));
  const value = GENERIC_DAMPENED.has(term) ? base * 0.35 : base;
  if (idx.idfCache.size < 2048) idx.idfCache.set(term, value);
  return value;
}

function fieldMatchesTerm(f: IndexedField, term: string): boolean {
  if (f.wordSet.has(term)) return true;
  if (term.length < 4) return false;
  for (const w of f.words) {
    if (wordMatch(term, w)) return true;
  }
  return false;
}

export interface ConceptBoosts {
  scores: Map<string, number>;
  reasons: Map<string, string>;
}

/** Pre-compute concept/synonym/excluded-type boosts once per query. */
export function matchConcepts(question: string): ConceptBoosts {
  const scores = new Map<string, number>();
  const reasons = new Map<string, string>();
  const lower = question.toLowerCase();

  for (const rule of CONCEPTS) {
    if (!rule.match.test(lower)) continue;
    for (let i = 0; i < rule.slugs.length; i++) {
      const slug = rule.slugs[i]!;
      const bonus = rule.boost - i * 1.75;
      const prev = scores.get(slug) ?? 0;
      if (bonus > prev) scores.set(slug, bonus);
      if (rule.why && !reasons.has(slug)) reasons.set(slug, rule.why);
    }
  }
  return { scores, reasons };
}

/** Normalized alphanumeric core of a query with trailing filler words removed. */
export function normalizeQueryCore(question: string): string {
  const stripped = question
    .toLowerCase()
    .replace(/\b(chart|charts|plot|plots|graph|graphs|microchart|indicator)\b/g, " ")
    .replace(/[^a-z0-9]/g, "");
  return stripped;
}

export function score(
  c: ChartEntry,
  terms: string[],
  corpus: ChartEntry[] = [c],
  concepts?: ConceptBoosts,
  queryCore?: string,
): { score: number; why: string } {
  const idx = getIndex(corpus);
  const ic = idx.byChart.get(c) ?? indexChart(c);

  let total = 0;
  for (const f of ic.fields) {
    for (const term of terms) {
      if (fieldMatchesTerm(f, term)) total += f.weight * idf(term, idx);
    }
  }

  // Exact normalized slug/name boost ("spark bar" → `sparkbar` #1, "dot plot" → `dot-plot` #1).
  if (
    queryCore &&
    queryCore.length >= 3 &&
    (queryCore === ic.normSlug || queryCore === ic.normName)
  ) {
    total += 35;
  }

  const conceptBonus = concepts?.scores.get(c.slug) ?? 0;
  total += conceptBonus;

  const conceptWhy = concepts?.reasons.get(c.slug);
  const matchedBestFor = ic.bestForWords.find((b) =>
    b.words.some((w) => terms.some((t) => wordMatch(t, w))),
  )?.text;

  // Prefer the explicit redirect/concept reason when a concept rule drove the match
  // with no direct lexical bestFor hit (e.g. "pie chart" → segmented-bar).
  const why =
    (conceptBonus >= 18 && conceptWhy ? conceptWhy : (matchedBestFor ?? conceptWhy)) ?? c.tagline;
  return { score: total, why };
}
