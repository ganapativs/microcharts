"use client";
// Interactive <Sparkline> — compose static + useActivePicker overlays; wrapper owns naming/live region.
import { memo, useMemo, useRef } from "react";
import { makeFormatter } from "../../core/format.js";
import {
  CHIP,
  joinName,
  named,
  fillFor,
  navOrder,
  useActivePicker,
  wrap,
  type PickerProps,
} from "../../shared/interactive.js";
import { useClientLayoutEffect, useEntrance } from "../../shared/motion-gate.js";
import { LiveRegion } from "../../shared/live-region.js";
import { describeSeries, EN_SERIES, type SeriesStrings } from "../../core/summary.js";
import { chartSide, isFiniteValue } from "../../core/types.js";
import { sparkLayout } from "./geometry.js";
import { Sparkline as StaticSparkline, type SparklineProps } from "./index.js";

const Static = memo(StaticSparkline);

// Selection ring + live pair (crosshair + dot) wrapped in one group.
// `data-mc-active` on the live group activates `--mc-rest-opacity` on hover as
// well as pin; removed on idle so nothing stays dimmed or flies across on re-entry.
const UI_GROUP =
  '<g data-mc-ui><circle r="3.2" fill="none" data-mc-active="" data-mc-w="tick"/>' +
  '<g data-mc-active=""><line data-mc-ink="muted"/><circle r="2.6" data-mc-ink="accent"/></g></g>';

export interface InteractiveSparklineProps extends SparklineProps, PickerProps {
  /** Swappable announcement strings (defaults to EN). */
  strings?: SeriesStrings;
  /**
   * Opt-in entrance motion (default `false`): the line draws on when the chart
   * first mounts client-side. Inert on the server and on hydrated server HTML;
   * `prefers-reduced-motion` always wins.
   */
  animate?: boolean;
}

export function Sparkline(props: InteractiveSparklineProps): React.ReactNode {
  const {
    title,
    summary,
    strings = EN_SERIES,
    animate = false,
    readout = true,
    className,
    style,
    onActive,
    onSelect,
    selectedIndex,
    defaultSelectedIndex,
    ...rest
  } = props;
  const { data, domain, fill = false, band, label = "none", format, locale } = rest;

  const width = chartSide(rest.width as number, 80);
  const height = chartSide(rest.height as number, 20);

  const hostRef = useRef<HTMLSpanElement>(null);
  useEntrance(hostRef, "draw", animate);

  const fmt = useMemo(() => makeFormatter(format, locale), [format, locale]);

  // Same geometry inputs as the static render via shared `sparkLayout`.
  const geo = useMemo(
    () =>
      sparkLayout(
        data,
        width,
        height,
        fmt,
        domain,
        fill,
        band,
        label,
        rest.labelSize,
        rest.maxPoints,
      ).geo,
    [data, width, height, fmt, domain, fill, band, label, rest.labelSize, rest.maxPoints],
  );

  // Indices with a finite value — the only navigable stops.
  const stops = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < data.length; i++) if (isFiniteValue(data[i])) out.push(i);
    return out;
  }, [data]);

  const { active, selected, bind } = useActivePicker({
    count: stops.length,
    width,
    height,
    locate: (x) => {
      let best: number | null = null;
      let bestDist = Infinity;
      for (const i of stops) {
        const p = geo.points[i];
        if (p && Math.abs(p[0] - x) < bestDist) {
          bestDist = Math.abs(p[0] - x);
          best = i;
        }
      }
      return best;
    },
    datum: (i) => ({ index: i, value: data[i] as number, formatted: fmt(data[i] as number) }),
    step: (cur, key) => navOrder(stops, cur, key),
    onActive,
    onSelect,
    selectedIndex,
    defaultSelectedIndex,
  });

  const accName =
    summary === false ? undefined : (summary ?? describeSeries(data, { format, locale, strings }));
  const shown = active ?? selected;
  const si = shown ?? -1;
  const shownPoint = geo.points[si] ?? null;
  const val = shownPoint ? fmt(data[si] as number) : "";
  const selPoint = geo.points[selected ?? -1] ?? null;
  const svgStyle = useMemo(() => fillFor(style), [style]);

  // Imperative scrub/selection marks so memo(Static) skips rebuilding the
  // series path on every scrub step. Removed when idle (zero lingering
  // `[data-mc-active]` dim and zero stale fly-across on fresh re-entry), and
  // mutated in place while active/pinned so continuous scrub glides smoothly.
  useClientLayoutEffect(() => {
    const svg = hostRef.current?.querySelector("svg");
    if (!svg) return;
    let g = svg.querySelector("g[data-mc-ui]");
    if (!shownPoint) {
      g?.remove();
      return;
    }
    if (!g) {
      svg.insertAdjacentHTML("beforeend", UI_GROUP);
      g = svg.lastElementChild!;
    }
    const [ring, live] = g.children as unknown as [SVGElement, SVGElement];
    const attr = (el: Element, k: string, v: number) => el.setAttribute(k, `${v}`);
    attr(ring, "opacity", selPoint ? 1 : 0);
    if (selPoint) {
      attr(ring, "cx", selPoint[0]);
      attr(ring, "cy", selPoint[1]);
    }
    live.style.transform = `translateX(${shownPoint[0]}px)`;
    const [line, dot] = live.children as unknown as [SVGElement, SVGElement];
    attr(line, "y1", geo.plot.y0);
    attr(line, "y2", geo.plot.y1);
    dot.style.transform = `translateY(${shownPoint[1]}px)`;
  }, [selPoint, shownPoint, geo.plot.y0, geo.plot.y1]);

  return (
    <span
      ref={hostRef}
      {...wrap("mc-spark-interactive", className, style)}
      {...named(joinName(title, accName))}
      {...bind}
    >
      <Static {...rest} width={width} height={height} summary={false} style={svgStyle} />
      <LiveRegion>
        {shownPoint ? strings.point(stops.indexOf(si) + 1, stops.length, val) : ""}
      </LiveRegion>
      {readout && shownPoint && !(label === "last" && shown === stops[stops.length - 1]) ? (
        <span className="mc-spark-readout" {...CHIP}>
          {val}
        </span>
      ) : null}
    </span>
  );
}
