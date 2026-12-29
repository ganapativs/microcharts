"use client";
// Interactive <MinimapStrip>. Drag or click to move the viewport
// window; ←/→ nudge 5% (Shift 20%). The window maps linearly to the domain — no
// fisheye. Hover/focus/drag floats the window's own range as a chip, so
// edges the slider reports to assistive tech are visible too.
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { makeFormatter, makePercentFormatter } from "../../core/format.js";
import { CHIP, fillFor, wrap } from "../../shared/interactive.js";
import { useEntrance } from "../../shared/motion-gate.js";
import { LiveRegion, useAnnounceOnChange } from "../../shared/live-region.js";
import { EN_MINIMAP } from "../../core/strings-minimap.js";
import {
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  minimapDomain,
  minimapFog,
  minimapWindow,
} from "./geometry.js";
import { chartSide } from "../../core/types.js";
import {
  MinimapStrip as StaticMinimapStrip,
  minimapSummary,
  type MinimapStripProps,
} from "./index.js";

export interface InteractiveMinimapProps extends MinimapStripProps {
  onWindowChange?: (window: [number, number]) => void;
  /**
   * Show the floating window-range chip on hover/focus/drag (default `true`).
   * `false` suppresses only the chip — `aria-valuetext` and `onWindowChange`
   * are untouched, so the range can be rendered elsewhere.
   */
  readout?: boolean;
  /**
   * Opt-in entrance motion (default `false`): the strip wipes in left to
   * right on first client-side mount. Inert on the server and on hydrated
   * server HTML; `prefers-reduced-motion` always wins.
   */
  animate?: boolean;
}

export function MinimapStrip(props: InteractiveMinimapProps): React.ReactNode {
  const {
    data,
    domain: domainProp,
    width: widthProp = DEFAULT_WIDTH,
    height: heightProp = DEFAULT_HEIGHT,
    format,
    locale,
    strings = EN_MINIMAP,
    title,
    summary,
    onWindowChange,
    animate = false,
    readout = true,
    className,
    style,
    ...rest
  } = props;

  // Same resolution the static entry makes, for the same reason: the chip's x
  // is computed here, and a non-finite `width` put it at `NaN%`.
  const width = chartSide(widthProp, DEFAULT_WIDTH);
  const height = chartSide(heightProp, DEFAULT_HEIGHT);

  const hostRef = useRef<HTMLSpanElement>(null);
  useEntrance(hostRef, "wipe", animate);
  const [open, setOpen] = useState(false);
  const grabOffsetRef = useRef<number | null>(null);

  const domain = useMemo(() => minimapDomain(data, domainProp), [domainProp, data]);
  const fmt = useMemo(() => makeFormatter(format, locale), [format, locale]);
  // Viewed share — a percent of its own, so `locale` but never `format`.
  const pctFmt = useMemo(() => makePercentFormatter(locale), [locale]);
  // A slider always has a position: an unmeasurable window starts as the whole
  // domain, so drag/keys have something real to move.
  const propWin = minimapWindow(data.window);
  const propKey = propWin ? `${propWin[0]}:${propWin[1]}` : "";
  const [win, setWin] = useState<[number, number]>(() => propWin ?? [domain[0], domain[1]]);
  const [prevKey, setPrevKey] = useState(propKey);
  if (prevKey !== propKey) {
    setPrevKey(propKey);
    setWin(propWin ?? [domain[0], domain[1]]);
  }

  const span = domain[1] - domain[0] || 1;
  const winSpan = win[1] - win[0];

  const setCenter = (center: number) => {
    const lo = Math.max(domain[0], Math.min(domain[1] - winSpan, center - winSpan / 2));
    const next: [number, number] = [lo, lo + winSpan];
    setWin(next);
    onWindowChange?.(next);
  };

  const ptrVal = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return r.width ? domain[0] + ((e.clientX - r.left) / r.width) * span : null;
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const v = ptrVal(e);
    if (v === null) return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    // Preserve grab offset inside the window; outside clicks jump center to v.
    if (v >= win[0] && v <= win[1]) grabOffsetRef.current = v - (win[0] + win[1]) / 2;
    else {
      grabOffsetRef.current = 0;
      setCenter(v);
    }
    setOpen(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (grabOffsetRef.current === null && e.buttons !== 1) return;
    const v = ptrVal(e);
    if (v !== null) setCenter(v - (grabOffsetRef.current ?? 0));
  };

  const onPointerEnd = (e: PointerEvent<HTMLElement>) => {
    grabOffsetRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId))
        e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = span * (e.shiftKey ? 0.2 : 0.05);
    const mid = (win[0] + win[1]) / 2;
    const k = e.key;
    if (k === "ArrowRight" || k === "ArrowUp") setCenter(mid + step);
    else if (k === "ArrowLeft" || k === "ArrowDown") setCenter(mid - step);
    else if (k === "Home") setCenter(domain[0] + winSpan / 2);
    else if (k === "End") setCenter(domain[1] - winSpan / 2);
    else if (k === "Escape") setOpen(false);
    else return;
    e.preventDefault();
  };

  const liveData = { ...data, window: win };
  // The fog is painted by the composed static from the same `known`, but the
  // name here passed a flat 0 — the interactive strip showed 8% of itself
  // hatched as unknown and told a screen reader nothing about it.
  const unknownShare = useMemo(() => minimapFog(data.known, domain).unknownShare, [data, domain]);
  const accName =
    summary === false
      ? undefined
      : typeof summary === "string"
        ? summary
        : minimapSummary(liveData, domain, unknownShare, strings, fmt, pctFmt);
  const viewText = strings.minimapView(fmt(win[0]), fmt(win[1]), fmt(span));
  const announced = useAnnounceOnChange(`${win[0]}:${win[1]}`, viewText, true);
  // `label` doubles as the aria-label fallback below: a slider must always have
  // a name, even when the summary is opted out and no title is given.
  const label = [title, viewText].filter(Boolean).join(". ");

  return (
    <span
      ref={hostRef}
      {...wrap("mc-minimap-live", className, style)}
      tabIndex={0}
      role="slider"
      aria-label={[title, accName].filter(Boolean).join(". ") || label}
      aria-valuemin={domain[0]}
      aria-valuemax={domain[1]}
      aria-valuenow={Math.round((win[0] + win[1]) / 2)}
      aria-valuetext={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={onKeyDown}
    >
      <StaticMinimapStrip
        {...rest}
        data={liveData}
        domain={domain}
        width={width}
        height={height}
        format={format}
        locale={locale}
        strings={strings}
        summary={false}
        style={fillFor(style)}
      />
      <LiveRegion>{announced}</LiveRegion>
      {/* The window edges are the whole point of the control, and until now
          only `aria-valuetext` carried them — a sighted reader dragging saw a
          rectangle and no numbers. The chip rides over the window's centre. */}
      {readout && open ? (
        <span className="mc-spark-readout" {...CHIP}>
          {`${fmt(win[0])}–${fmt(win[1])}`}
        </span>
      ) : null}
    </span>
  );
}
