"use client";
// Interactive <TrendArrow>. No pointer math — there is nothing to
// point at. `live` mode announces direction changes through a polite region and
// gives the glyph a one-shot pulse (CSS, reduced-motion-gated). Keyboard:
// wrapper is focusable, nothing more.
import { memo, useRef } from "react";
import { joinName, named, useScalarActive, type MicroDatum } from "../../shared/interactive.js";
import { useEntrance } from "../../shared/motion-gate.js";
import { usePulseOnChange } from "../../shared/motion.js";
import { LiveRegion, useAnnounceOnChange } from "../../shared/live-region.js";
import type { ScalarStrings } from "../../core/strings-scalar.js";
import { TrendArrow as StaticTrendArrow, trendArrowModel, type TrendArrowProps } from "./index.js";

// Memoized: hover only flips wrapper state, so the static SVG must not re-render.
const Static = memo(StaticTrendArrow);

export interface InteractiveTrendArrowProps extends TrendArrowProps {
  /** Announce + pulse when the direction changes (default true). */
  live?: boolean;
  strings?: ScalarStrings;
  /**
   * Opt-in entrance motion (default `false`): the glyph lifts and scales in
   * (a subtle `pop`) when the chart first mounts client-side. The pop is a
   * one-shot at mount; the direction-change pulse (CSS `transform` on this same
   * `.mc-root` svg) only fires on a later value change, so the two never run at
   * once. Inert on the server and on hydrated server HTML;
   * `prefers-reduced-motion` always wins.
   */
  animate?: boolean;
  /**
   * The active (hovered / keyboard-focused) unit changed. One glyph = one unit, so
   * this fires once with `{ index: 0, … }` on pointer enter or focus and once
   * with `null` when that clears — never repeatedly while the pointer moves
   * inside the glyph, and never twice when hover and focus overlap.
   */
  onActive?: ((datum: MicroDatum | null) => void) | undefined;
  /** Click/tap or Enter/Space — `{ index: 0, value: the signed change, label: direction }`. */
  onSelect?: ((datum: MicroDatum | null) => void) | undefined;
}

export function TrendArrow(props: InteractiveTrendArrowProps): React.ReactNode {
  const { live = true, animate = false, title, summary, onActive, onSelect, ...rest } = props;
  const { direction, summary: auto } = trendArrowModel(rest);
  const pulse = usePulseOnChange(direction, live);
  const announced = useAnnounceOnChange(direction, auto, live);
  const hostRef = useRef<HTMLSpanElement>(null);
  useEntrance(hostRef, "pop", animate);

  const muted = summary === false;
  const { bind } = useScalarActive(
    () => ({
      index: 0,
      value: Number.isFinite(rest.value) ? rest.value : null,
      label: direction,
    }),
    onActive,
    onSelect,
  );

  return (
    <span
      ref={hostRef}
      className="mc-trend-live"
      data-mc-host=""
      data-pulse={pulse ? 1 : undefined}
      {...named(joinName(title, muted ? undefined : (summary ?? auto)))}
      {...bind}
    >
      <Static {...rest} summary={false} />
      <LiveRegion>{live && !muted ? announced : ""}</LiveRegion>
    </span>
  );
}
