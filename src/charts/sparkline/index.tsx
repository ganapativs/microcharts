// <Sparkline> — the load-bearing default.
// Line / smooth / step, optional area fill, normal-range band,
// endpoint / min-max dots, direct endpoint label, and an annotation-child
// layer. Interactivity lives in the separate `./interactive` entry.
import type { CSSProperties, ReactNode } from "react";
import { Chart } from "../../shared/Chart.js";
import { linePath, smoothPath, stepPath, areaPath, type Curve } from "../../core/path.js";
import { describeSeries, type SeriesStrings, resolveSummary } from "../../core/summary.js";
import { chartSide, type Value } from "../../core/types.js";
import { clamp, sparkLayout } from "./geometry.js";
import { resolveAnnotations, annotationFontSize } from "../../shared/annotations-host.js";
import { makeFormatter, type Format } from "../../core/format.js";

const CURVE: Record<Curve, (p: readonly (readonly [number, number] | null)[]) => string> = {
  linear: linePath,
  smooth: smoothPath,
  step: stepPath,
};

export interface SparklineProps {
  /** The series. `null`/`NaN`/`±Infinity` are gaps. `data` alone renders. */
  data: readonly Value[];
  /** Fixed y-domain `[min, max]`; auto-fit to the data when omitted. */
  domain?: readonly [number, number] | undefined;
  /** viewBox width/height in integer units. */
  width?: number | undefined;
  height?: number | undefined;
  /** Line shape. */
  curve?: Curve | undefined;
  /** Fill the area under the line; switches to a zero-anchored domain. */
  fill?: boolean | undefined;
  /** Constant normal-range `[lo, hi]` in data units, drawn lowest z. */
  band?: readonly [number, number] | undefined;
  /** Endpoint dot (`"auto"`, default), `+` min/max dots (`"minmax"`), or `"none"`. */
  dots?: "auto" | "minmax" | "none" | undefined;
  /** Direct value labels (no measurement): the endpoint (`"last"`) or the extremes (`"minmax"`). */
  label?: "none" | "last" | "minmax" | undefined;
  /** Series color override (any CSS color); `prop > CSS var > preset`. */
  color?: string | undefined;
  /** Accessible name. A string overrides the auto-summary; `false` = decorative. */
  /** Swappable summary strings (defaults to EN) — the accessible name is
   *  generated, so this is how a non-English host localizes it. */
  strings?: SeriesStrings | undefined;
  /** Minimum in-chart label size, in viewBox units. Geometry sizes labels from
   *  the mark and floors them at 7; this raises that floor and moves the
   *  reserved gutter with it. A label the box cannot seat at the raised floor
   *  drops rather than shrinking back under it. */
  labelSize?: number | undefined;
  title?: string | undefined;
  summary?: string | false | undefined;
  /** Number formatting for the label + summary (`Intl` options or a fn). */
  format?: Format | undefined;
  locale?: string | string[] | undefined;
  /** Line-drawing point cap: series longer than this (default 200) decimate to
   *  an index-preserving min/max envelope — spikes and gaps survive, summaries
   *  and dots still come from the raw data. `Infinity` opts out. */
  maxPoints?: number | undefined;
  /** Explicit id root (stable ids across hydration). */
  id?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  /** Annotation layer: `<Threshold>`, `<Marker>`, `<TargetZone>` …. */
  children?: ReactNode;
}

export function Sparkline(props: SparklineProps): ReactNode {
  const {
    data,
    domain,
    curve = "linear",
    fill = false,
    band,
    dots = "auto",
    label = "none",
    color,
    labelSize,
    title,
    summary,
    strings,
    format,
    locale,
    maxPoints,
    id,
    className,
    style,
    children,
  } = props;

  const width = chartSide(props.width as number, 80);
  const height = chartSide(props.height as number, 20);

  const fmt = makeFormatter(format, locale);
  const { geo, labelText, metrics, mmFont } = sparkLayout(
    data,
    width,
    height,
    fmt,
    domain,
    fill,
    band,
    label,
    labelSize,
    maxPoints,
  );
  const d = CURVE[curve](geo.linePoints);

  const ann = resolveAnnotations(children, {
    x: geo.xFor,
    y: geo.yScale,
    width,
    height,
    fontSize: annotationFontSize(height),
  });

  const accName = resolveSummary(summary, () => describeSeries(data, { format, locale, strings }));

  const strokeStyle = color ? { stroke: color } : undefined;
  const fillStyle = color ? { fill: color } : undefined;

  const showMinMax = dots === "minmax";
  const showEndpoint = dots !== "none";

  // Pin the label size in viewBox units. `styles.css` sets `font-size` on
  // `.mc-root text`, and a CSS declaration outranks the SVG presentation
  // attribute, so `fontSize={...}` alone is inert and the reserved gutters would
  // be sized for a font the browser never paints (see label-containment tests).
  // …and `minmax` paints text too: pinning only the `last` size left the two
  // extremum labels laid out at `mmFont` (5–9) but PAINTED at the inherited
  // `0.75em` (~12 units against 16px prose), which is how they escaped the top
  // of the viewBox. One pin, whichever mode is painting — the two are mutually
  // exclusive (`label` is a single enum).
  const pinFont = metrics?.fontSize ?? (mmFont || undefined);
  const rootStyle = pinFont
    ? { ...style, "--mc-label-px": `${pinFont}px` }
    : (style as CSSProperties);

  return (
    <Chart
      width={width}
      height={height}
      title={title}
      summary={accName}
      id={id}
      // A trace over a value range reads as standing on its own floor, so the
      // plot's bottom edge lands on the text baseline. `geo.plot.y1` — not the
      // viewBox — because a `label="minmax"` gutter lifts that floor, and the
      // seat has to follow the frame the line is actually drawn in.
      seat={{ mode: "floor", bottom: geo.plot.y1 }}
      className={className ? `mc-spark ${className}` : "mc-spark"}
      style={rootStyle}
    >
      {geo.band ? <rect {...geo.band} data-mc-ink="band" /> : null}
      {ann.under}
      {fill && d ? (
        <path
          d={areaPath(geo.linePoints, geo.baselineY, curve)}
          data-mc-ink="fill"
          style={fillStyle}
        />
      ) : null}
      {d ? <path d={d} data-mc-ink="data" style={strokeStyle} /> : null}
      {showMinMax && geo.min && geo.max && geo.min.index !== geo.max.index
        ? [geo.min, geo.max].map((m) =>
            showEndpoint && geo.last && m.index === geo.last.index ? null : (
              <circle key={m.index} cx={m.x} cy={m.y} r={1.5} data-mc-ink="point" />
            ),
          )
        : null}
      {showEndpoint && geo.last ? (
        <circle cx={geo.last.x} cy={geo.last.y} r={2} data-mc-ink="accent" />
      ) : null}
      {mmFont && geo.min && geo.max
        ? /* a flat series has one extreme — labelling it twice is noise */
          (geo.min.index === geo.max.index ? [geo.max] : [geo.max, geo.min]).map((m, i) => {
            const text = fmt(m.value);
            const half = (text.length * mmFont * 0.62) / 2;
            // central + clamp = containment; if clamp lands on the mark, sit beside
            const hl = mmFont / 2 + 0.5,
              c = hl + 2;
            let y = clamp(m.y + (i ? c : -c), hl, height - hl);
            let x = clamp(m.x, half + 1, width - half - 1);
            if (Math.abs(y - m.y) < c) {
              const side = half + c;
              x = clamp(m.x + (m.x + side <= width - 1 ? side : -side), half + 1, width - half - 1);
              y = clamp(m.y, hl, height - hl);
            }
            return (
              <text
                key={i ? "min" : "max"}
                x={x}
                y={y}
                fontSize={mmFont}
                textAnchor="middle"
                dominantBaseline="central"
                data-mc-ink="label"
              >
                {text}
              </text>
            );
          })
        : null}
      {labelText !== undefined && metrics && geo.last ? (
        <text
          x={geo.last.x + 6}
          /* `dominant-baseline: central` straddles y by HALF a font each way, so
             the clamp is symmetric — 0.55 reserved more than the box had and,
             with `min` applied last, pushed the figure off the TOP of a short
             viewBox. `metrics` above guarantees a valid range here. */
          y={clamp(geo.last.y, metrics.fontSize * 0.5, height - metrics.fontSize * 0.5)}
          fontSize={metrics.fontSize}
          dominantBaseline="central"
          textAnchor="start"
          data-mc-ink="accent"
        >
          {labelText}
        </text>
      ) : null}
      {ann.over}
      {ann.rest}
    </Chart>
  );
}
