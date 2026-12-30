// ParetoStrip: What should we fix
// first? Descending bars + a cumulative-share line on a FIXED 0–100% scale that
// spans the full plot height (never rescaled to steepen the curve). Bars up to
// the threshold crossing are "vital" (accent); the rest are muted — the chart's
// one job is to say where to stop reading. `Other` never participates in
// ranking. Coords 2-dp, integer viewBox.
import { chartSide, isFiniteValue, round2 } from "../../core/types.js";
import { clamp, maxOf } from "../../core/scale.js";

/** Documented defaults, shared by the geometry, the caption and the summary. */
export const DEFAULT_THRESHOLD = 80;
export const DEFAULT_MAX_ITEMS = 8;
export const DEFAULT_WIDTH = 80;
export const DEFAULT_HEIGHT = 20;

/**
 * The reference line, resolved once. A host computes this — a settings field, a
 * config fetch, `Number(input.value)` on a cleared input — so a non-finite or
 * out-of-range percent is ordinary, and every one of them used to paint:
 * `threshold={NaN}` emitted `<line y1="NaN">` while the accessible name quietly
 * dropped to the no-threshold "X leads at 36%", so the announced scale and the
 * painted scale disagreed; `threshold={Infinity}` emitted `y1="-Infinity"`; and
 * `threshold={150}` / `{-50}` put a hairline 6 units outside a 20-unit box,
 * which `.mc-root`'s `overflow: visible` paints onto the page rather than
 * clipping. A cumulative share lives in [0, 100], so anything outside it is
 * clamped to the edge rather than honoured off-box. `false` still means off.
 */
export function resolveThreshold(t?: number | false | undefined): number | null {
  if (t === false) return null;
  if (t === undefined) return DEFAULT_THRESHOLD;
  return isFiniteValue(t) ? clamp(t, 0, 100) : DEFAULT_THRESHOLD;
}

/**
 * Roll-up cap, resolved once. `Math.round(NaN)` is NaN and NaN survives both
 * `Math.min` and `Math.max`, so `maxItems={NaN}` sliced zero head rows and
 * rolled the whole dataset into a single "Other" bar announced as
 * "Other leads at 100%" — the ranking, which is the entire chart, gone.
 */
export function resolveMaxItems(n?: number | undefined): number {
  return isFiniteValue(n) ? clamp(Math.round(n), 1, 12) : DEFAULT_MAX_ITEMS;
}

interface ParetoBar {
  x: number;
  width: number;
  y: number;
  height: number;
  label: string;
  /** Raw magnitude for this bar (the rolled-up sum for "Other"). */
  value: number;
  share: number;
  cum: number;
  vital: boolean;
}

export interface ParetoGeometry {
  bars: ParetoBar[];
  /**
   * Indices of the bars that actually paint (height > 0). A zero-magnitude
   * category — or every category, on an all-zero dataset — draws nothing, so
   * this is also the set of navigable units: hover must not outline a bar the
   * reader cannot see.
   */
  painted: number[];
  line: { d: string };
  thresholdY: number | null;
  /** First bar whose cumulative share ≥ threshold. */
  crossing: { index: number; x: number } | null;
  other: { count: number; share: number } | null;
  /** Categories reaching the threshold + original category count. */
  vitalCount: number;
  n: number;
  cumAtCrossing: number;
  topLabel: string;
  topShare: number;
  degenerate: boolean;
  labelX: number;
  totalWidth: number;
}

export function paretoGeometry(opts: {
  width: number;
  height: number;
  data: readonly { label: string; value: number }[];
  threshold?: number | false | undefined;
  maxItems?: number | undefined;
  pad?: number | undefined;
  gutterCh?: number | undefined;
  fontSize?: number | undefined;
}): ParetoGeometry | null {
  // negatives are invalid for a composition — excluded (documented dev error)
  const valid = opts.data.filter((d) => Number.isFinite(d.value) && d.value >= 0);
  if (valid.length === 0) return null;

  // The box is a host input too (a CSS var read back, a collapsed flex
  // measurement): `Chart` clamps the FRAME, so a raw non-finite side left NaN
  // bar coords inside a valid viewBox. Resolve to the documented box instead.
  const width = chartSide(opts.width, DEFAULT_WIDTH);
  const height = chartSide(opts.height, DEFAULT_HEIGHT);
  const pad = opts.pad ?? 2;
  const gutterCh = opts.gutterCh ?? 0;
  const fontSize = opts.fontSize ?? 0;
  const gutter = gutterCh > 0 ? Math.ceil(gutterCh * fontSize * 0.72) + 4 : 0;
  const cap = resolveMaxItems(opts.maxItems);
  const threshold = resolveThreshold(opts.threshold);

  // stable descending sort (input order breaks ties)
  const sorted = valid.map((d, i) => ({ ...d, i })).sort((a, b) => b.value - a.value || a.i - b.i);
  const nOriginal = sorted.length;

  // roll everything beyond `maxItems` into Other (always last, never re-ranked)
  const head = sorted.slice(0, cap);
  const tail = sorted.slice(cap);
  const otherValue = tail.reduce((s, d) => s + d.value, 0);
  const rows: { label: string; value: number; isOther: boolean }[] = head.map((d) => ({
    label: d.label,
    value: d.value,
    isOther: false,
  }));
  if (tail.length > 0) rows.push({ label: "Other", value: otherValue, isOther: true });

  const total = valid.reduce((s, d) => s + d.value, 0);
  const degenerate = total === 0;

  const plotW = Math.max(0, width - 2 * pad);
  const plotH = Math.max(0, height - 2 * pad);
  const baseline = height - pad;
  // Bars are crispEdges fills (no stroke), so their floor seats flush with the
  // box bottom (y = height) — this removes the dead bottom pad so the strip
  // aligns on the text baseline when rendered inline. The cumulative line and
  // threshold are STROKED, so they keep the inset frame (baseline / plotH): a
  // stroke centred on `height` would bleed half its width past the viewBox.
  // Top pad is preserved for both — the max bar still tops at `pad`.
  const barFloor = height;
  const barPlotH = Math.max(0, height - pad);
  const k = rows.length;
  const colW = plotW / k;
  const maxVal = maxOf(
    rows.map((r) => r.value),
    0,
  );

  const thFrac = threshold === null ? null : threshold / 100;

  // cumulative shares + the crossing index (plain loop so it stays typed)
  const cums: number[] = [];
  let acc = 0;
  for (const r of rows) {
    acc += degenerate ? 0 : r.value / total;
    cums.push(acc);
  }
  let crossingIndex = -1;
  if (thFrac !== null) {
    for (let i = 0; i < k; i++) {
      if (!rows[i]!.isOther && cums[i]! >= thFrac - 1e-9) {
        crossingIndex = i;
        break;
      }
    }
  }
  const colCenter = (i: number) => round2(pad + i * colW + colW / 2);

  const bars: ParetoBar[] = rows.map((r, i) => {
    const h = maxVal > 0 ? round2((r.value / maxVal) * barPlotH) : 0;
    return {
      x: round2(pad + i * colW + colW * 0.1),
      width: round2(colW * 0.8),
      y: round2(barFloor - h),
      height: h,
      label: r.label,
      value: round2(r.value),
      share: round2(degenerate ? 0 : r.value / total),
      cum: round2(cums[i]!),
      // the accent stops at the crossing: every non-Other bar up to it is vital
      vital: crossingIndex >= 0 && i <= crossingIndex && !r.isOther,
    };
  });
  const painted: number[] = [];
  bars.forEach((b, i) => {
    if (b.height > 0) painted.push(i);
  });
  const crossing =
    crossingIndex >= 0 ? { index: crossingIndex, x: colCenter(crossingIndex) } : null;

  // cumulative line on the FIXED 0–100% scale (full height)
  const cumY = (c: number) => round2(baseline - Math.min(1, c) * plotH);
  const linePts = bars.map((b, i) => `${colCenter(i)} ${cumY(b.cum)}`);
  const line = { d: degenerate ? "" : "M" + linePts.join(" L") };

  const vitalCount = crossingIndex >= 0 ? crossingIndex + 1 : 0;

  return {
    bars,
    painted,
    line,
    thresholdY: thFrac === null ? null : round2(baseline - thFrac * plotH),
    crossing,
    other:
      tail.length > 0 ? { count: tail.length, share: round2(otherValue / (total || 1)) } : null,
    vitalCount,
    n: nOriginal,
    cumAtCrossing: crossingIndex >= 0 ? round2(bars[crossingIndex]!.cum) : 0,
    topLabel: rows[0]!.label,
    topShare: bars[0]!.share,
    degenerate,
    labelX: round2(width + 3),
    totalWidth: width + gutter,
  };
}
