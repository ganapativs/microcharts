"use client";
// Interactive <ControlStrip>. One pointer listener + nearest-x. ←/→ step all
// points; Home/End jump ends; Enter/Space/click pins a point (onSelect). (Tab is
import { useCallback, useMemo, useRef, type CSSProperties } from "react";
import { makeFormatter } from "../../core/format.js";
import {
  CHIP,
  named,
  fillFor,
  useActivePicker,
  wrap,
  type PickerProps,
} from "../../shared/interactive.js";
import { useEntrance } from "../../shared/motion-gate.js";
import { LiveRegion } from "../../shared/live-region.js";
import { EN_CONTROL, type ControlStrings } from "../../core/strings-control.js";
import { isFiniteValue } from "../../core/types.js";
import { controlGeometry } from "./geometry.js";
import {
  ControlStrip as StaticControlStrip,
  controlSummary,
  type ControlStripProps,
} from "./index.js";

/** Ring ink for a point outside the limits — module-level so it is one object. */
const OUT_INK = { "--mc-active-stroke": "var(--mc-negative)" } as CSSProperties;

export interface InteractiveControlStripProps extends ControlStripProps, PickerProps {
  strings?: ControlStrings;
  /**
   * Opt-in entrance motion (default `false`): the process line draws on first
   * client-side mount. Inert on the server and on hydrated server HTML;
   * `prefers-reduced-motion` always wins.
   */
  animate?: boolean;
}

export function ControlStrip(props: InteractiveControlStripProps): React.ReactNode {
  const {
    data,
    baseline,
    rules = "none",
    width = 80,
    height = 16,
    format,
    locale,
    strings = EN_CONTROL,
    title,
    summary,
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

  const hostRef = useRef<HTMLSpanElement>(null);
  useEntrance(hostRef, "draw", animate);

  const geo = useMemo(
    () => controlGeometry({ width, height, data, baseline, rules, domain: props.domain }),
    [width, height, data, baseline, rules, props.domain],
  );
  // Plotted points are the finite subset (geometry filters non-finite); the
  // navigable index runs over these, so values line up with geo.points 1:1.
  const finite = useMemo(() => data.filter(isFiniteValue), [data]);
  const fmt = useMemo(() => makeFormatter(format, locale), [format, locale]);

  const count = geo?.points.length ?? 0;

  const locate = useCallback(
    (x: number) => {
      if (!geo || count === 0) return null;
      let best = 0;
      let bestDist = Infinity;
      geo.points.forEach((p, i) => {
        const d = Math.abs(p.x - x);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      return best;
    },
    [geo, count],
  );
  // index = plotted-point index (finite points, in order); value = its measurement.
  const datum = useCallback(
    (i: number) => {
      const v = finite[i];
      if (v === undefined || !geo) return { index: i, value: null };
      const s = geo.points[i]?.out ? (v > geo.band.hi ? "upper" : "lower") : null;
      return {
        index: i,
        value: v,
        formatted: strings.controlChip(
          fmt(v),
          s,
          s ? fmt(s === "upper" ? geo.band.hi : geo.band.lo) : "",
        ),
      };
    },
    [finite, geo, fmt, strings],
  );

  const { active, selected, bind } = useActivePicker({
    count,
    width,
    height,
    locate,
    datum,
    onActive,
    onSelect,
    selectedIndex,
    defaultSelectedIndex,
  });

  const accName =
    summary === false
      ? undefined
      : typeof summary === "string"
        ? summary
        : geo === null
          ? strings.noData
          : controlSummary(geo, fmt, strings);
  const ariaLabel = [title, accName].filter(Boolean).join(". ") || undefined;

  // The point shown by the crosshair + readout: live focus, falling back to a
  // pinned selection when the pointer has left.
  const shown = active ?? selected;
  const p = shown !== null && geo ? geo.points[shown] : undefined;
  const value = shown !== null ? finite[shown] : undefined;
  const side = p?.out && value !== undefined ? (value > geo!.band.hi ? "upper" : "lower") : null;
  const announced =
    p && value !== undefined
      ? strings.controlAt(
          shown! + 1,
          count,
          fmt(value),
          side,
          side === "upper" ? fmt(geo!.band.hi) : side === "lower" ? fmt(geo!.band.lo) : "",
        )
      : "";

  const mark = (i: number, pinned: boolean) => {
    const pt = geo?.points[i];
    if (!pt) return null;
    if (pinned) {
      return (
        <>
          <line
            x1={pt.x}
            y1={0.5}
            x2={pt.x}
            y2={height - 0.5}
            data-mc-ink="muted"
            data-mc-w="tick"
          />
          <circle
            cx={pt.x}
            cy={pt.y}
            r={2.4}
            fill="none"
            data-mc-active=""
            style={pt.out ? OUT_INK : undefined}
            data-mc-w="support"
          />
        </>
      );
    }
    return (
      <g data-mc-ui="" style={{ transform: `translateX(${pt.x}px)` }}>
        <line
          x1={0}
          y1={0.5}
          x2={0}
          y2={height - 0.5}
          data-mc-ink="muted"
          data-mc-w="support"
          strokeDasharray="1.5 2"
        />
        {/* The ring's stroke is state-dependent — an out-of-control point rings
            in the negative token — so this one overrides the shared active ink
            per point instead of taking the catalog default. It stays on the
            channel: a host retargeting `--mc-active-stroke` still moves every
            in-control ring, and only the exception is spoken for here. */}
        <circle
          cx={0}
          cy={0}
          r={2.4}
          fill="none"
          data-mc-active=""
          style={
            pt.out
              ? { ...OUT_INK, transform: `translateY(${pt.y}px)` }
              : { transform: `translateY(${pt.y}px)` }
          }
          data-mc-w="support"
        />
      </g>
    );
  };

  return (
    <span
      ref={hostRef}
      {...wrap("mc-control-strip-live", className, style)}
      {...named(ariaLabel)}
      {...bind}
    >
      <StaticControlStrip
        {...rest}
        style={fillFor(style)}
        data={data}
        baseline={baseline}
        rules={rules}
        width={width}
        height={height}
        format={format}
        locale={locale}
        strings={strings}
        summary={false}
      >
        {selected !== null && selected !== active ? mark(selected, true) : null}
        {active !== null ? mark(active, false) : null}
        {rest.children}
      </StaticControlStrip>
      {readout && p && value !== undefined ? (
        <span className="mc-control-readout mc-spark-readout" {...CHIP}>
          {strings.controlChip(
            fmt(value),
            side,
            side ? fmt(side === "upper" ? geo!.band.hi : geo!.band.lo) : "",
          )}
        </span>
      ) : null}
      <LiveRegion>{announced}</LiveRegion>
    </span>
  );
}
