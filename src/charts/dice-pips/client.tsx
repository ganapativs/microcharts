"use client";
// Interactive <DicePips>. Announces the new face through a polite
// region on change; the pip set cross-fades (opacity, reduced-motion → instant).
// No sub-part navigation — the pips are one value.
import { memo, useEffect, useRef } from "react";
import { MC_EASE_ENTER, useEntrance } from "../../shared/motion-gate.js";
import { LiveRegion, useAnnounceOnChange } from "../../shared/live-region.js";
import { EN_DICE, type DiceStrings } from "../../core/strings-dice.js";
import {
  named,
  fillFor,
  useScalarActive,
  wrap as wrapAttrs,
  type MicroDatum,
} from "../../shared/interactive.js";
import { DicePips as StaticDicePips, dicePipsSummary, type DicePipsProps } from "./index.js";

// Memoized: hover only flips wrapper state, so the static SVG must not re-render.
const Static = memo(StaticDicePips);

export interface InteractiveDicePipsProps extends DicePipsProps {
  /** Announce face changes through a polite region (default true). */
  live?: boolean;
  strings?: DiceStrings;
  /**
   * Opt-in entrance motion (default `false`): the face pops in (fade + scale)
   * when the chart first mounts client-side — a whole-svg animation, so it
   * never collides with the per-roll pip pop-in this entry already drives.
   * Inert on the server and on hydrated server HTML; `prefers-reduced-motion`
   * always wins.
   */
  animate?: boolean;
  /**
   * The active (hovered / keyboard-focused) unit changed. The pips are ONE face,
   * so this fires once with `{ index: 0, … }` on pointer enter or focus and once
   * with `null` when that clears — never repeatedly while the pointer moves
   * inside the glyph, and never twice when hover and focus overlap.
   */
  onActive?: ((datum: MicroDatum | null) => void) | undefined;
  /** Click/tap or Enter/Space — `{ index: 0, value: the face count }`. */
  onSelect?: ((datum: MicroDatum | null) => void) | undefined;
}

export function DicePips(props: InteractiveDicePipsProps): React.ReactNode {
  const {
    live = true,
    strings = EN_DICE,
    title,
    value,
    animate = false,
    onActive,
    onSelect,
    className,
    style,
    ...rest
  } = props;
  const text = dicePipsSummary(value, strings);
  const wrap = useRef<HTMLSpanElement>(null);
  useEntrance(wrap, "pop", animate);
  const prev = useRef(value);
  const announced = useAnnounceOnChange(value, text, live);

  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // A new face is a roll landing — pips pop into place (scale + a tiny
    // per-pip stagger), not a flat dissolve.
    const marks = wrap.current?.querySelectorAll<SVGElement>('[data-mc-ink="point"]');
    if (!marks?.length) return;
    const set = (m: SVGElement, b: string, o: string) => {
      m.style.transformBox = b;
      m.style.transformOrigin = o;
    };
    const anims: Animation[] = [];
    marks.forEach((m, i) => {
      set(m, "fill-box", "center");
      const a = m.animate(
        [
          { opacity: 0, transform: "scale(0.8)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 150, delay: i * 20, easing: MC_EASE_ENTER },
      );
      a.onfinish = () => set(m, "", "");
      anims.push(a);
    });
    return () => {
      anims.forEach((a, i) => {
        a.onfinish = null;
        a.cancel();
        set(marks[i]!, "", "");
      });
    };
  }, [value, live, text]);

  // The caller's `summary` owns the wrapper's name: `false` is the decorative
  // opt-out (`named()` renders `aria-hidden` and drops the tab stop with it), a
  // string replaces the generated sentence. The generated text stays what the
  // live region announces on a value change.
  const accName =
    props.summary === false ? undefined : typeof props.summary === "string" ? props.summary : text;
  const label = [title, accName].filter(Boolean).join(". ") || undefined;

  // The pips are ONE face, not six navigable marks: a single selectable unit
  // (index 0) carrying the rounded count the face renders. One builder, so
  // `onActive` and `onSelect` can never report a different face.
  const datum = (): MicroDatum => ({
    index: 0,
    value: Number.isFinite(value) && Math.round(value) >= 0 ? Math.round(value) : null,
  });
  const { bind } = useScalarActive(datum, onActive, onSelect);

  return (
    <span ref={wrap} {...wrapAttrs("mc-dice-live", className, style)} {...named(label)} {...bind}>
      <Static {...rest} style={fillFor(style)} value={value} strings={strings} summary={false} />
      <LiveRegion>{live && props.summary !== false ? announced : ""}</LiveRegion>
    </span>
  );
}
