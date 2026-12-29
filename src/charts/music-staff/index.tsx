// <MusicStaff> — the shape of a short series read as melody.
// Pitch (vertical position on a 5-line staff) is the only channel; time is the
// x order. Reuses describeSeries verbatim (same S1 pipeline as Sparkline) — no
// new summary template.
import type { CSSProperties, ReactNode } from "react";
import { Chart } from "../../shared/Chart.js";
import { describeSeries, type SeriesStrings, resolveSummary } from "../../core/summary.js";
import { makeFormatter, type Format } from "../../core/format.js";
import { lastFinite } from "../../core/stats.js";
import { round2, type Value } from "../../core/types.js";
import { DEFAULT_HEIGHT, DEFAULT_WIDTH, musicStaffFrame, musicStaffGeometry } from "./geometry.js";

export interface MusicStaffProps {
  data: readonly Value[];
  /** `ledger` (default, ±2 ledger positions) or `staff` (clamp on-staff). */
  mode?: "staff" | "ledger" | undefined;
  /** `last` prints the final value after the last note. */
  label?: "none" | "last" | undefined;
  domain?: readonly [number, number] | undefined;
  color?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  fontSize?: number | undefined;
  format?: Format | undefined;
  locale?: string | string[] | undefined;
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
  id?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  children?: ReactNode | undefined;
}

export function MusicStaff(props: MusicStaffProps): ReactNode {
  const {
    data,
    mode = "ledger",
    label = "none",
    domain,
    color,
    width: widthProp = DEFAULT_WIDTH,
    height: heightProp = DEFAULT_HEIGHT,
    format,
    locale,
    labelSize,
    title,
    summary,
    strings,
    id,
    className,
    style,
    children,
  } = props;

  const fmt = makeFormatter(format, locale);
  const last = lastFinite(data);
  const labelText = label === "last" && last !== undefined ? fmt(last) : undefined;
  // One resolution of the box + label metrics, shared with ./client so the two
  // entries cannot disagree about where a note sits.
  const { width, height, fontSize, gutter } = musicStaffFrame({
    width: widthProp,
    height: heightProp,
    fontSize: props.fontSize,
    labelSize,
    labelText,
  });
  const showLabel = labelText !== undefined && gutter > 0;
  const geo = musicStaffGeometry({
    values: data,
    domain,
    width: width - gutter,
    height,
    mode,
    pad: 2,
  });
  const accName = resolveSummary(summary, () => describeSeries(data, { format, locale, strings }));
  const r = geo.notes[0]?.rx ?? 0;
  const d = round2(r * 2);
  const headD =
    geo.notes.length > 60
      ? geo.notes
          .slice(0, -1)
          .map((n) => `M${round2(n.cx - r)} ${n.cy}a${r} ${r} 0 1 0 ${d} 0a${r} ${r} 0 1 0 ${-d} 0`)
          .join("")
      : "";
  const tail = headD ? geo.notes.slice(-1) : geo.notes;
  const fill = color ? { fill: color } : undefined;

  return (
    <Chart
      width={width}
      height={height}
      title={title}
      summary={accName}
      id={id}
      // A staff is a band, not a column: nothing rests on its lowest line, so it
      // centres on the cap band. The note band is inset by an equal pad top and
      // bottom and the five lines are symmetric about its middle in both `mode`
      // settings, so the frame's midpoint IS the staff's — no need to carry the
      // band out of geometry.
      seat={{ mode: "center", top: 0, bottom: height }}
      className={className ? `mc-staff ${className}` : "mc-staff"}
      style={{ ...style, "--mc-label-px": `${fontSize}px` } as CSSProperties}
    >
      {/* Staff + ledger opacity is a presentation ATTRIBUTE, not inline style:
          `.mc-root` sets `forced-color-adjust: none`, so an inline declaration
          survives verbatim into High Contrast Mode and no stylesheet rule can
          lift it back to a legible weight (compare the `unit-off`/`gap` roles,
          whose forced-colors mapping resets stroke-opacity to 1). */}
      <path
        d={geo.staffYs.map((y) => `M2 ${y}H${width - gutter - 2}`).join("")}
        data-mc-ink="muted"
        strokeOpacity={0.4}
      />
      {geo.ledger[0] ? (
        <path
          d={geo.ledger.map((l) => `M${l.x1} ${l.y}H${l.x2}`).join("")}
          data-mc-ink="muted"
          strokeOpacity={0.7}
        />
      ) : null}
      {geo.notes[1] ? (
        <path
          d={geo.notes
            .map(
              (nt, i) =>
                `${i && nt.index === geo.notes[i - 1]!.index + 1 ? "L" : "M"}${nt.cx} ${nt.cy}`,
            )
            .join("")}
          fill="none"
          data-mc-ink="ghost"
          data-mc-w="tick"
          style={color ? { stroke: color } : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {headD ? <path d={headD} data-mc-ink="point" style={fill} /> : null}
      {tail.map((nt, i) => (
        <ellipse
          key={nt.index}
          cx={nt.cx}
          cy={nt.cy}
          rx={r}
          ry={r}
          data-mc-ink={i === tail.length - 1 && !color ? "accent" : "point"}
          style={fill}
        />
      ))}
      {showLabel && geo.lastX !== null ? (
        <text
          x={width - gutter + 1}
          y={height / 2}
          fontSize={fontSize}
          dominantBaseline="central"
          data-mc-ink="label"
        >
          {labelText}
        </text>
      ) : null}
      {children}
    </Chart>
  );
}
