"use client";
// Interactive <Delta>. The static glyph+value plus a
// `live` mode: when the value changes it re-announces the new figure through a
// polite region (for updating KPI cards) and gives a one-shot pulse. Motion is
// gated on reduced-motion in CSS; the announcement always fires.
import { memo, useRef } from "react";
import { useScalarActive, type MicroDatum } from "../../shared/interactive.js";
import { useEntrance, useHydrated } from "../../shared/motion-gate.js";
import { usePulseOnChange } from "../../shared/motion.js";
import { LiveRegion, useAnnounceOnChange } from "../../shared/live-region.js";
import { Delta as StaticDelta, deltaModel, type DeltaProps } from "./index.js";

// Memoized like the other chip-less scalars: hover only flips wrapper state,
// so the static markup must not re-render on the edge.
const Static = memo(StaticDelta);

export interface InteractiveDeltaProps extends DeltaProps {
  /** Announce + pulse when the value changes (default true). */
  live?: boolean;
  /**
   * Opt-in entrance motion (default `false`): the glyph fades and scales in
   * when the chart first mounts client-side. Independent of the existing
   * value-change pulse (a separate CSS animation on the number span, not the
   * glyph svg) — the two never touch the same element. Inert on the server
   * and on hydrated server HTML; `prefers-reduced-motion` always wins.
   */
  animate?: boolean;
  /**
   * The active (hovered / keyboard-focused) unit changed. One value = one unit,
   * so this fires once with `{ index: 0, … }` on pointer enter or focus and once
   * with `null` when that clears — never repeatedly while the pointer moves
   * inside the glyph, and never twice when hover and focus overlap.
   */
  onActive?: ((datum: MicroDatum | null) => void) | undefined;
  /** Click/tap or Enter/Space on the glyph — `{ index: 0, value: the signed change }`. */
  onSelect?: ((datum: MicroDatum | null) => void) | undefined;
}

export function Delta({
  live = true,
  animate = false,
  onActive,
  onSelect,
  ...props
}: InteractiveDeltaProps): React.ReactNode {
  const pulse = usePulseOnChange(props.value, live);
  const { summary, shown, display } = deltaModel(props);
  const announced = useAnnounceOnChange(shown, summary, live);
  const hostRef = useRef<HTMLSpanElement>(null);
  useEntrance(hostRef, "pop", animate);

  // The `pop` entrance above animates only the glyph svg; the primary number is
  // an HTML sibling outside it. Cast the number into the same mount entrance so
  // it lifts+scales in beside the glyph instead of teleporting (fresh client
  // mount only, never over hydrated HTML).
  const ssr = useHydrated();
  const muted = props.summary === false;
  const inert = muted && !props.title;
  const pick = inert ? undefined : onSelect;
  const report = inert ? undefined : onActive;
  const { bind } = useScalarActive(
    () => ({ index: 0, value: shown, formatted: display }),
    report,
    pick,
  );

  return (
    <span
      ref={hostRef}
      className="mc-delta-live"
      data-mc-host=""
      data-pulse={pulse ? 1 : undefined}
      data-enter={animate && !ssr ? 1 : undefined}
      tabIndex={pick || report ? 0 : undefined}
      {...bind}
    >
      <Static {...props} />
      <LiveRegion>{live && !muted ? announced : ""}</LiveRegion>
    </span>
  );
}
