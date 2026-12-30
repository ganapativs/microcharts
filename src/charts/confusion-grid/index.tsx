// <ConfusionGrid> — where do the errors go, the one thing accuracy-as-a-number
// hides. A k×k agreement
// matrix (rows = actual, columns = predicted); cell ink = row-normalized share,
// the diagonal accented by SHAPE (an inset stroke). never color-alone. Accuracy
// is off by default and never leaves the grid.
import type { CSSProperties, ReactNode } from "react";
import { Chart } from "../../shared/Chart.js";
import { labelFont } from "../../core/labels.js";
import { devWarn } from "../../core/dev.js";
import { makePercentFormatter, makeUnitFormatter, type Format } from "../../core/format.js";
import { EN_CONFUSION, type ConfusionStrings } from "../../core/strings-confusion.js";
import { chartSide, round2 } from "../../core/types.js";
import { confusionGridGeometry } from "./geometry.js";
import { resolveSummary } from "../../core/summary.js";

export interface ConfusionGridDatum {
  labels: readonly string[];
  counts: readonly (readonly number[])[];
}

export interface ConfusionGridProps {
  data: ConfusionGridDatum;
  /** `"row"` = recall view (of the actual X, where did predictions go?). */
  normalize?: "row" | "none" | undefined;
  /** `"errors"` accents the largest off-diagonal cell instead of the diagonal. */
  accent?: "diagonal" | "errors" | undefined;
  /** Overall accuracy % in the gutter — off by default (opt-in). */
  label?: "accuracy" | "none" | undefined;
  /** Cell shape (shared vocabulary). */
  shape?: "square" | "round" | undefined;
  color?: string | undefined;
  size?: number | undefined;
  format?: Format | undefined;
  locale?: string | string[] | undefined;
  strings?: ConfusionStrings | undefined;
  /** Minimum in-chart label size, in viewBox units. Geometry sizes labels from
   *  the mark and floors them at 7; this raises that floor and moves the
   *  reserved gutter with it. A label the box cannot seat at the raised floor
   *  drops rather than shrinking back under it. */
  labelSize?: number | undefined;
  title?: string | undefined;
  summary?: string | false | undefined;
  id?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  children?: ReactNode | undefined;
}

/** Shared summary — accuracy + the worst confusion (row-normalized phrasing).
 *  Clamps to the same k ≤ 4 the visual renders (see the component's `kk`) —
 *  otherwise a k > 4 matrix would announce an accuracy/confusion the grid
 * itself never shows, a real accessible-name/visual mismatch. */
export function confusionSummary(
  data: ConfusionGridDatum,
  strings: ConfusionStrings,
  /** Percent formatter (FRACTION in) for accuracy + the worst-confusion share.
   *  Pass the same one the accuracy label renders with — a literal `${n}%` left
   *  the accessible name in en-US while the painted label followed `locale`. */
  pct: (fraction: number) => string = makePercentFormatter(undefined),
): string {
  const { labels, counts } = data;
  const k = Math.max(2, Math.min(4, labels.length));
  if (labels.length < 2 || counts.length === 0) return strings.noData;
  const geo = confusionGridGeometry({ size: 48, k, counts, normalize: "row", gutterCh: 6 });
  // The RAW trace/total fraction, the one the painted label formats — rounding
  // it would move the announced percent off the painted one at a .xx5 boundary
  // (58% vs 57%).
  const acc = pct(confGeoAccuracy(counts, k));
  const emptyRows = geo.rowTotals
    .map((t, i) => (t === 0 ? labels[i]! : null))
    .filter((x): x is string => x != null);
  let s: string;
  if (geo.maxErrorCell) {
    const { row, col } = geo.maxErrorCell;
    const cell = geo.cells.find((c) => c.row === row && c.col === col)!;
    s = strings.confusion(acc, labels[row]!, labels[col]!, pct(cell.share ?? 0));
  } else {
    s = strings.confusionPerfect(acc);
  }
  if (emptyRows.length > 0) {
    s += ` ${emptyRows.map((cls) => cap(strings.confusionEmpty(cls))).join(". ")}.`;
  }
  return s;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function ConfusionGrid(props: ConfusionGridProps): ReactNode {
  const {
    data,
    normalize = "row",
    accent = "diagonal",
    label = "none",
    shape = "square",
    color,
    format,
    locale,
    strings = EN_CONFUSION,
    labelSize,
    title,
    summary,
    id,
    className,
    style,
    children,
  } = props;

  const { labels, counts } = data;
  const k = labels.length;
  if (k < 2) devWarn("<ConfusionGrid> needs at least a 2×2 matrix (k ≥ 2).");
  if (k > 4) devWarn("<ConfusionGrid> k > 4 rejected — legibility bar (use a full-size heatmap).");
  if (counts.some((row) => row.length !== k))
    devWarn("<ConfusionGrid> counts must be a square k×k matrix.");
  const kk = Math.max(2, Math.min(4, k));

  const size = chartSide(props.size ?? 54 + (kk - 2) * 8, 54 + (kk - 2) * 8);
  const fontSize = labelFont(size, 0.16, labelSize);
  const gutterCh = fontSize + 1;
  // Percent formatting goes through the shared cached formatter (never a
  // hand-rolled Math.round), so `format`/`locale` reach the one number this
  // chart renders. The gutter is measured off the produced string, so a
  // locale that widens it (e.g. a non-breaking space before "%") still fits.
  const accFmt = makeUnitFormatter(format, locale, { style: "percent", maximumFractionDigits: 0 });
  const accLabel = label === "accuracy" ? accFmt(confGeoAccuracy(counts, kk)) : undefined;
  const rightGutter = accLabel ? accLabel.length * fontSize * 0.62 + 2 : 0;

  const geo = confusionGridGeometry({
    size: size - rightGutter,
    k: kk,
    counts,
    normalize,
    gutterCh,
  });
  const accName = resolveSummary(summary, () => confusionSummary(data, strings, accFmt));

  return (
    <Chart
      width={size}
      height={size}
      title={title}
      summary={accName}
      id={id}
      // Seat the matrix, not the viewBox: the predicted-class labels sit in a
      // gutter above the grid, and centring the whole frame would hang that
      // gutter off the line. The block itself is symmetric with no floor.
      seat={{ mode: "center", top: geo.y0, bottom: geo.y1 }}
      className={className ? `mc-confusion ${className}` : "mc-confusion"}
      style={{ ...style, "--mc-label-px": `${fontSize}px` } as CSSProperties}
    >
      {/* flat siblings, plain attributes — the k² cell list + axis labels are
          this chart's SSR hot path (bench floor); no per-cell <g> wrappers */}
      {geo.cells.flatMap((c) => {
        const emphasized =
          accent === "errors"
            ? geo.maxErrorCell?.row === c.row && geo.maxErrorCell?.col === c.col
            : c.diagonal;
        const rx = shape === "round" ? round2(c.w / 2) : 0.5;
        const key = `${c.row}-${c.col}`;
        const cellX = round2(c.x + 0.4);
        const cellY = round2(c.y + 0.4);
        const cellW = Math.max(0, round2(c.w - 0.8));
        if (c.share == null) {
          // empty row → hollow "measured nothing here" cell
          return [
            <rect
              key={key}
              x={cellX}
              y={cellY}
              width={cellW}
              height={cellW}
              rx={rx}
              data-mc-ink="unit-off"
            />,
          ];
        }
        const nodes = [
          <rect
            key={key}
            x={cellX}
            y={cellY}
            width={cellW}
            height={cellW}
            rx={rx}
            data-mc-ink="cell"
            fillOpacity={c.count > 0 ? Math.max(0.08, c.share) : 0}
            style={color ? { fill: color } : undefined}
          />,
        ];
        if (emphasized) {
          const ringW = Math.max(0, round2(c.w - 2));
          nodes.push(
            <rect
              key={`ring-${key}`}
              x={round2(c.x + 1)}
              y={round2(c.y + 1)}
              width={ringW}
              height={ringW}
              rx={shape === "round" ? round2(ringW / 2) : 0.5}
              fill="none"
              // rect isn't covered by the accent ink-role's path/line/polyline
              // element-split, so a plain data-mc-ink="accent" would have its
              // fill="none" beaten by the role's `fill: var(--mc-accent)` and
              // paint a solid square instead of the documented inset stroke —
              // stroke directly, keep a role-free marker for the ring's identity
              stroke="var(--mc-accent)"
              data-mc-w="support"
              data-mc-ring="accent"
            />,
          );
        }
        return nodes;
      })}

      {/* Axis initials: predicted on top, actual on left. */}
      {labels.slice(0, kk).flatMap((lab, i) => {
        const c = geo.colCenters[i]!;
        // Code POINT, not code unit: `labels` is caller data, and charAt(0) on
        // an astral first character ("🐱 cat", "𝐀 class") emits a lone
        // surrogate, which paints as the replacement glyph on both axes.
        const initial = [...lab][0] ?? "";
        return [
          <text
            key={`col-${i}`}
            x={c}
            y={round2(gutterCh * 0.55)}
            dominantBaseline="central"
            textAnchor="middle"
            fontSize={fontSize}
            data-mc-ink="label"
          >
            {initial}
          </text>,
          <text
            key={`row-${i}`}
            x={round2(gutterCh * 0.5)}
            y={c}
            dominantBaseline="central"
            textAnchor="middle"
            fontSize={fontSize}
            data-mc-ink="label"
          >
            {initial}
          </text>,
        ];
      })}
      {accLabel ? (
        <text
          x={round2(size - 1)}
          y={round2(size / 2)}
          dominantBaseline="central"
          textAnchor="end"
          fontSize={fontSize}
          data-mc-ink="label"
        >
          {accLabel}
        </text>
      ) : null}
      {children}
    </Chart>
  );
}

/** Overall accuracy (trace / total). Used by both entries for identical gutters. */
export function confGeoAccuracy(counts: readonly (readonly number[])[], k: number): number {
  let trace = 0;
  let total = 0;
  for (let r = 0; r < k; r++)
    for (let c = 0; c < k; c++) {
      const v = counts[r]?.[c] ?? 0;
      const n = Number.isFinite(v) && v > 0 ? v : 0;
      total += n;
      if (r === c) trace += n;
    }
  return total > 0 ? trace / total : 0;
}
