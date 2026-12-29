"use client";
// Interactive <Hourglass>. Sand levels cross-fade on change (opacity
// swap — not d: interpolation); announces at documented thresholds (50 / 90 /
// 100%). not on every tick. Hover/focus reveals the elapsed percent the sand
// only approximates.
import { useEffect, useRef, useState } from "react";
import { useInViewport } from "../../shared/motion.js";
import { MC_EASE_ENTER, useEntrance } from "../../shared/motion-gate.js";
import { EN_HOURGLASS, type HourglassStrings } from "../../core/strings-hourglass.js";
import { LiveRegion } from "../../shared/live-region.js";
import {
  CHIP,
  named,
  fillFor,
  useScalarActive,
  wrap as wrapAttrs,
} from "../../shared/interactive.js";
import type { MicroDatum } from "../../shared/interactive.js";
import {
  Hourglass as StaticHourglass,
  hourglassPct,
  hourglassSummary,
  type HourglassProps,
} from "./index.js";

export interface InteractiveHourglassProps extends HourglassProps {
  live?: boolean;
  strings?: HourglassStrings;
  /**
   * Opt-in entrance motion (default `false`): the glyph pops in (fade + scale)
   * when the chart first mounts client-side — a whole-svg animation, so it
   * never collides with the per-change sand settle this entry already drives.
   * Inert on the server and on hydrated server HTML; `prefers-reduced-motion`
   * always wins.
   */
  animate?: boolean;
  /**
   * Show the floating percent chip on hover/focus (default `true`). `false`
   * suppresses only the chip. Inert when `label` already prints a percent.
   */
  readout?: boolean;
  /**
   * The active (hovered / keyboard-focused) unit changed. One glyph = one unit, so
   * this fires once with `{ index: 0, … }` on pointer enter or focus and once
   * with `null` when that clears — never repeatedly while the pointer moves
   * inside the glyph, and never twice when hover and focus overlap.
   */
  onActive?: ((datum: MicroDatum | null) => void) | undefined;
  /** The glyph was activated (click, tap, Enter or Space): `{ index: 0, value }`. */
  onSelect?: ((datum: MicroDatum | null) => void) | undefined;
}

const THRESHOLDS = [0.5, 0.9, 1];

export function Hourglass(props: InteractiveHourglassProps): React.ReactNode {
  const {
    live = true,
    strings = EN_HOURGLASS,
    title,
    value,
    locale,
    animate = false,
    readout = true,
    onActive,
    onSelect,
    summary,
    className,
    style,
    ...rest
  } = props;
  const generated = hourglassSummary(value, strings, locale);
  const accName = summary === false ? undefined : typeof summary === "string" ? summary : generated;
  const [wrap, inView] = useInViewport<HTMLSpanElement>();
  useEntrance(wrap, "pop", animate);
  const prev = useRef(value);
  const animsRef = useRef<Animation[]>([]);
  const [announced, setAnnounced] = useState("");
  // The elapsed percent the sand encodes — the same number `label="elapsed"`
  // prints, so hovering and labelling never disagree.
  const elapsedPct = Number.isFinite(value)
    ? Math.round(Math.min(1, Math.max(0, value)) * 100)
    : null;
  const readoutText = elapsedPct === null ? "—" : hourglassPct(elapsedPct, locale);

  useEffect(() => {
    const before = prev.current;
    if (Object.is(before, value)) return;
    prev.current = value;
    for (const a of animsRef.current) a.cancel();
    animsRef.current = [];
    // announce only when a documented threshold was crossed. Every relational
    // test against NaN is false, so an unguarded XOR reads a dropout as a
    // crossing and speaks the same sentence a real drain to 0% does.
    const crossed =
      Number.isFinite(before) &&
      Number.isFinite(value) &&
      THRESHOLDS.some((t) => before < t !== value < t);
    if (live && crossed) setAnnounced(generated);
    if (!inView || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // Sand moves with direction: draining lowers the top chamber and fills the
    // bottom; refilling reverses both. Origin is set in styles.css.
    const drain = Number.isFinite(before) && Number.isFinite(value) ? value > before : true;
    const active: Animation[] = [];
    wrap.current?.querySelectorAll<SVGPathElement>("path.mc-hourglass-sand").forEach((p, i) => {
      const from = i === 0 ? (drain ? 1.08 : 0.92) : drain ? 0.92 : 1.08;
      active.push(
        p.animate(
          [
            { opacity: 0.4, transform: `scaleY(${from})` },
            { opacity: 1, transform: "scaleY(1)" },
          ],
          { duration: 200, easing: MC_EASE_ENTER },
        ),
      );
    });
    animsRef.current = active;
    return () => {
      for (const a of active) a.cancel();
      if (animsRef.current === active) animsRef.current = [];
    };
  }, [value, generated, live, inView, wrap]);

  const label = [title, accName].filter(Boolean).join(". ") || undefined;

  // Clamped elapsed fraction the sand encodes. One datum builder — callbacks match the chip.
  const datum = (): MicroDatum => ({
    index: 0,
    value: Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null,
    formatted: readoutText,
  });
  const { active: hover, bind } = useScalarActive(datum, onActive, onSelect);

  return (
    <span
      ref={wrap}
      {...wrapAttrs("mc-hourglass-live", className, style)}
      {...named(label)}
      {...bind}
    >
      <StaticHourglass
        {...rest}
        style={fillFor(style)}
        value={value}
        locale={locale}
        strings={strings}
        summary={false}
      />
      <LiveRegion>{live && props.summary !== false ? announced : ""}</LiveRegion>
      {/* The sand is a rough gauge; the number behind it is invisible unless
          `label` prints it. Hover/focus reveals the elapsed percent. */}
      {readout && hover && (props.label ?? "none") === "none" ? (
        <span className="mc-spark-readout" {...CHIP}>
          {readoutText}
        </span>
      ) : null}
    </span>
  );
}
