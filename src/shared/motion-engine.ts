// Opt-in entrance engine (`import "@microcharts/react/motion"` once). Registers into motion-gate.
// transform/opacity/stroke-dashoffset only; one shared IO; interruption-safe; beforeprint → final frame.
import {
  registerMotionEngine,
  MC_EASE_ENTER,
  type EntranceArchetype,
  type EntranceOptions,
} from "./motion-gate.js";

export { MC_DUR, MC_EASE_ENTER, MC_EASE_MOVE } from "./motion-gate.js";
export type { EntranceArchetype, EntranceOptions } from "./motion-gate.js";

interface Run {
  finish: () => void;
}

// Word-sized marks read fast — entrances sit at the top of the UI duration
// scale only where the motion IS the encoding reveal (a line drawing on).
const DUR: Record<EntranceArchetype, number> = {
  draw: 380,
  wipe: 340,
  rise: 300,
  reveal: 260,
  settle: 260,
  sweep: 340,
  pop: 190,
  fade: 220,
  trail: 180, // per-mark pop; the sequence spans TRAIL_WINDOW
  spin: 340,
  grow: 340,
  scan: 440, // a signal scanning in reads slower — you watch it fill
};

// Sequential choreography: marks pop along the chart's own order (DOM order,
// or real x/y positions). The window is the whole sequence's span.
const TRAIL_WINDOW = 380;

// `--mc-duration` is the package's motion token, and until now it reached only
// CSS transitions: every duration above is a JS literal, so a host that slowed
// the token down got slower hovers and identically-fast entrances. The token
// SCALES these rather than replacing them, because the numbers above are tuned
// against each other on purpose (`scan` is slow because you watch it fill), and
// one flat value would erase that. Read once per run, inside the observer
// callback where a style read is already cheap.
const durationScale = (el: Element): number => {
  const v = getComputedStyle(el).getPropertyValue("--mc-duration");
  const n = Number.parseFloat(v);
  // 300 is the token's own default, so an untouched theme scales by exactly 1.
  return n > 0 ? (v.includes("ms") ? n : n * 1e3) / 300 : 1;
};

// Progress-class reveals (a line drawing, a clip sweeping) are constant-rate
// motion: a strong ease-out tail makes them sprint then crawl — the "stuck
// mid-line" feel. They get an even easeOutCubic; pops/rises keep the punchy
// curve.
const EASE_EVEN = "cubic-bezier(0.33, 1, 0.68, 1)";
const EVEN = "draw wipe sweep spin grow scan";

// The reveal window both clip acts share: closed at the left edge, then open.
// Measured in the SHARED `view-box`, never each mark's own box, so several
// marks uncover at the same x — one front, not one reveal per mark.
const CLIP_SWEEP = [
  { clipPath: "inset(0% 100% 0% 0%) view-box" },
  { clipPath: "inset(0% 0% 0% 0%) view-box" },
];

// Safari 16.4–17.1 fails to parse `view-box` on `clip-path`, silently dropping
// `draw`/`scan` entrances. Feature-check once and fall back to whole-SVG `wipe`.
const SUPPORTS_VIEWBOX_CLIP =
  typeof CSS !== "undefined" && CSS.supports("clip-path", CLIP_SWEEP[0]!.clipPath);

/** Primary marks per archetype — omitted archetypes animate the whole SVG. */
const MARKS: Partial<Record<EntranceArchetype, string>> = {
  draw: ":is(path,line):not([data-mc-ink=band],[data-mc-ink=flag])",
  rise: '[data-mc-ink="bar"], rect[data-mc-ink="data"]',
  reveal: '[data-mc-ink="cell"], [data-mc-ink="unit-off"], [data-mc-cat]',
  settle: '[data-mc-ink="point"], circle[data-mc-ink="data"], circle[data-mc-ink="accent"]',
  sweep: '[data-mc-ink="fill"], rect[data-mc-ink="accent"], rect[data-mc-ink="data"]',
  trail: '[data-mc-ink="point"], [data-mc-ink="bar"], [data-mc-ink="accent"], [data-mc-ink="data"]',
  scan: '[data-mc-ink="bar"], [data-mc-ink="fill"], path[data-mc-ink="data"]',
};

// Dots that ride a drawn line pop exactly as the draw front reaches them.
const DRAW_DOTS = '[data-mc-ink="point"], circle';

// Stage → story → voice on one beat grid. Context ink first, primary marks on
// the beat, labels/accents as the story finishes.
const BEAT = 90;
const LEAVES = "path, rect, circle, line, ellipse, polygon, polyline, text";
const VOICE_INK =
  '[data-mc-ink="accent"], [data-mc-ink="point"], [data-mc-ink="flag"], [data-mc-ink="label"]';

const STAGGER_CAP = 180;
const LINK_DUR = 200;
const NS = "non-scaling-stroke";
const FADE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

// One observer for every entrance on the page; fires each chart once.
// Batches intersecting entries into Phase 1 (read-only prepare) followed by
// Phase 2 (write-only commit) so N entering charts incur 1 layout pass instead
// of O(N × marks) forced synchronous reflows.
let io: IntersectionObserver | null = null;
const pending = new WeakMap<Element, () => (() => void) | undefined>();
const active = new Set<Run>();

function flush(entries: IntersectionObserverEntry[]): void {
  const commits: (() => void)[] = [];
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    io?.unobserve(e.target);
    const prep = pending.get(e.target);
    pending.delete(e.target);
    const commit = prep?.();
    if (commit) commits.push(commit);
  }
  for (const c of commits) c();
}

function observeOnce(el: Element, prep: () => (() => void) | undefined): () => void {
  if (typeof IntersectionObserver === "undefined") {
    prep()?.();
    return () => {};
  }
  io ??= new IntersectionObserver(flush, { rootMargin: "24px 0px" });
  pending.set(el, prep);
  io.observe(el);
  flush(io.takeRecords());
  return () => {
    io?.unobserve(el);
    pending.delete(el);
  };
}

// Printing must always capture the finished frame.
if (typeof window !== "undefined") {
  addEventListener("beforeprint", () => {
    for (const run of active) run.finish();
  });
}

function stagger(i: number, n: number, step: number): number {
  return i * Math.min(step, n > 1 ? STAGGER_CAP / (n - 1) : 0);
}

/** Phase 1 (READ-ONLY) of stroke-dashoffset reveal. Returns 0 when skipped. */
function measureDash(el: SVGGraphicsElement, screenK: number): number {
  if (el.getAttribute("stroke-dasharray")) return 0;
  let len = 0;
  try {
    len = (el as SVGPathElement).getTotalLength();
  } catch {
    return 0;
  }
  if (len <= 0) return 0;
  const nonScaling =
    el.getAttribute("vector-effect") === NS || getComputedStyle(el).vectorEffect === NS;
  return (nonScaling ? len * screenK : len) * 1.05;
}

/** Phase 2 (WRITE-ONLY) of stroke-dashoffset reveal. */
function applyDash(
  el: SVGGraphicsElement,
  dash: number,
  cleanups: (() => void)[],
  timing: KeyframeAnimationOptions,
): Animation | null {
  if (dash <= 0) return null;
  el.style.strokeDasharray = `${dash}`;
  cleanups.push(() => {
    el.style.strokeDasharray = "";
    el.style.strokeDashoffset = "";
  });
  return el.animate([{ strokeDashoffset: `${dash}px` }, { strokeDashoffset: "0px" }], timing);
}

const boxMid = (el: SVGGraphicsElement, y?: boolean): number => {
  const b = el.getBBox();
  return y ? b.y + b.height / 2 : b.x + b.width / 2;
};

/** Normalized (0..1) position of each mark along the requested order. */
function orderNorm(marks: SVGGraphicsElement[], order: "index" | "x" | "y"): number[] {
  const n = marks.length;
  if (order === "index" || n < 2) return marks.map((_, i) => (n > 1 ? i / (n - 1) : 0));
  const pos = marks.map((el, i) => {
    try {
      return boxMid(el, order === "y");
    } catch {
      return i;
    }
  });
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of pos) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo || 1;
  return pos.map((v) => (v - lo) / span);
}

/** Normalized x (0..1) of a mark in viewBox space. */
function xNorm(el: SVGGraphicsElement, vbW: number): number {
  if (vbW <= 0) return 0;
  try {
    return Math.min(1, Math.max(0, boxMid(el) / vbW));
  } catch {
    return 0;
  }
}

/**
 * Run the entrance for one chart. Returns a cancel function that resolves the
 * chart to its finished static frame (used on unmount).
 */
export function runEntrance(
  svg: SVGSVGElement,
  archetype: EntranceArchetype,
  options: EntranceOptions = {},
): () => void {
  // A hidden document can't render frames (background tab, print, headless
  // capture) — never hold content hostage waiting for one. The chart simply
  // stays at its static frame.
  if (document.hidden) return () => {};
  const anims: Animation[] = [];
  const cleanups: (() => void)[] = [];
  // A `draw` is ONE front crossing the chart left→right, so its marks share a
  // single timing — a stagger would make companion strands read as separate
  // lines racing. `trace` charts (rings, spokes, a trajectory that doubles
  // back) reveal along their own stroke instead and keep the stagger.
  const front = archetype === "draw" && !options.trace;
  const step = front ? 0 : (options.stagger ?? 30);

  const finishAll = (): void => {
    for (const a of anims) {
      try {
        a.finish();
      } catch {
        a.cancel();
      }
    }
    settle();
  };
  const run: Run = { finish: finishAll };

  // Restore every inline style the entrance touched; CSS + presentation
  // attributes take back over, so the at-rest chart is byte-identical
  // (including dropping `style=""` husks left by clearing inline styles).
  const settle = (): void => {
    active.delete(run);
    for (const c of cleanups.splice(0)) c();
    svg.style.opacity = "";
    if (svg.getAttribute("style") === "") svg.removeAttribute("style");
    for (const el of svg.querySelectorAll<SVGElement>("[style='']")) el.removeAttribute("style");
  };

  const setBox = (el: SVGGraphicsElement, origin: string): void => {
    el.style.transformBox = "fill-box";
    el.style.transformOrigin = origin;
    cleanups.push(() => {
      el.style.transformBox = "";
      el.style.transformOrigin = "";
    });
  };

  const play = (el: Element, kf: Keyframe[], opt: KeyframeAnimationOptions): void => {
    anims.push(el.animate(kf, opt));
  };

  let started = false;

  // Phase 1 (READ-ONLY): collect DOM elements, computed styles, and geometry.
  // Returns Phase 2 (WRITE-ONLY) so `observeOnce` can run every intersecting
  // chart's reads before any chart mutates styles or starts animations.
  const prepare = (): (() => void) | undefined => {
    if (started) return undefined;
    started = true;
    let kind = archetype;
    const sel = MARKS[kind];
    let marks = sel
      ? [...svg.querySelectorAll<SVGGraphicsElement>(options.selector ?? sel)].filter(
          (el) => !options.defer || !el.matches(options.defer),
        )
      : [];
    const wholeSvg = !sel;
    if (
      marks.length > (options.maxMarks ?? 80) ||
      (marks.length === 0 && !wholeSvg) ||
      (!SUPPORTS_VIEWBOX_CLIP && (front || kind === "scan"))
    ) {
      if (
        marks.length === 0 &&
        !wholeSvg &&
        (typeof process === "undefined" || process.env.NODE_ENV !== "production")
      ) {
        console.warn(`[microcharts] "${kind}" matched no marks`);
      }
      kind = "wipe";
      marks = [];
    }
    const ease = EVEN.includes(kind) ? EASE_EVEN : MC_EASE_ENTER;
    const scale = durationScale(svg);
    const beat = BEAT * scale;
    const linkDur = LINK_DUR * scale;
    const dur = DUR[kind] * scale;
    const wholeSvgFinal = !MARKS[kind];
    const storyStart = wholeSvgFinal ? 0 : beat;

    // Stage / story / voice / link cast
    const storySet = new Set<Element>(marks);
    const stageEls: SVGGraphicsElement[] = [];
    const voiceEls: SVGGraphicsElement[] = [];
    const linkEls: SVGGraphicsElement[] = [];
    for (const el of svg.querySelectorAll<SVGGraphicsElement>(LEAVES)) {
      if (storySet.has(el)) continue;
      if (options.link && el.matches(options.link)) linkEls.push(el);
      else if (
        el.tagName === "text" ||
        el.matches(VOICE_INK) ||
        (options.defer && el.matches(options.defer))
      )
        voiceEls.push(el);
      else if (!wholeSvgFinal) stageEls.push(el);
    }

    // Geometry & computed-style reads (zero writes in this phase).
    const svgRect = svg.getBoundingClientRect();
    const vb = svg.viewBox?.baseVal;
    const screenK = vb && vb.width > 0 && svgRect.width > 0 ? svgRect.width / vb.width : 1;
    const vbW = vb?.width ?? 0;
    const n = marks.length;
    const win = (options.window ?? (kind === "trail" ? TRAIL_WINDOW : 300)) * scale;
    const norms =
      (options.order && !front) || kind === "trail"
        ? orderNorm(marks, options.order ?? "index")
        : null;
    let propAt: number[] | null = null;
    if (options.proportional && !front && n > 0) {
      const lens = marks.map((el) => {
        try {
          return (el as SVGPathElement).getTotalLength() || 0;
        } catch {
          return 0;
        }
      });
      const total = lens.reduce((s, l) => s + l, 0) || 1;
      propAt = [];
      let cum = 0;
      for (const l of lens) {
        propAt.push(cum / total);
        cum += l;
      }
    }

    const markDashes =
      kind === "draw" && !front ? marks.map((el) => measureDash(el, screenK)) : null;
    const dots =
      kind === "draw" && n > 0
        ? [...svg.querySelectorAll<SVGGraphicsElement>(DRAW_DOTS)].filter((el) => !storySet.has(el))
        : [];
    const dotXs = dots.map((el) => xNorm(el, vbW));
    const linkAxis = options.order ?? (kind === "trail" ? "index" : null);
    const linkSeq = linkAxis && linkEls.length > 1;
    const linkNorms = linkSeq ? orderNorm(linkEls, linkAxis) : null;
    const linkDashes = linkEls.map((el) => measureDash(el, screenK));
    const voiceNorms = linkSeq ? orderNorm(voiceEls, linkAxis) : null;
    const voiceXs = voiceNorms ? null : voiceEls.map((el) => xNorm(el, vbW));

    // Phase 2 (WRITE-ONLY): style sets + element.animate().
    return () => {
      active.add(run);
      svg.style.opacity = "";

      // Stage (context ink)
      for (const el of stageEls) {
        play(el, FADE, { duration: 2 * beat, easing: EASE_EVEN, fill: "backwards" });
      }

      // Story marks
      marks.forEach((el, i) => {
        const delay =
          kind === "scan"
            ? storyStart
            : storyStart + (norms ? norms[i]! * win : stagger(i, n, step) * scale);
        const timing = { duration: dur, delay, easing: ease, fill: "backwards" as const };
        switch (kind) {
          case "draw": {
            if (!front) {
              const drawTiming = propAt
                ? {
                    duration: Math.max(60 * scale, ((propAt[i + 1] ?? 1) - propAt[i]!) * win),
                    delay: storyStart + propAt[i]! * win,
                    easing: "linear",
                    fill: "backwards" as const,
                  }
                : timing;
              const a = applyDash(el, markDashes![i]!, cleanups, drawTiming);
              if (a) anims.push(a);
              break;
            }
            play(el, CLIP_SWEEP, timing);
            break;
          }
          case "scan": {
            const o = options.origin ?? "left";
            play(
              el,
              o === "left"
                ? CLIP_SWEEP
                : [
                    {
                      clipPath:
                        o === "center"
                          ? "inset(50% 100% 50% 0) view-box"
                          : "inset(100% 100% 0% 0%) view-box",
                    },
                    CLIP_SWEEP[1]!,
                  ],
              timing,
            );
            break;
          }
          case "rise":
          case "sweep": {
            const axis = kind === "rise" ? "scaleY" : "scaleX";
            let origin =
              el.getAttribute("data-mc-origin") ??
              options.origin ??
              (kind === "rise" ? "bottom" : "left");
            if (origin === "signed") {
              const neg = el.matches('[data-mc-ink="negative"]');
              origin = kind === "rise" ? (neg ? "top" : "bottom") : neg ? "right" : "left";
            }
            setBox(el, origin);
            play(el, [{ transform: `${axis}(0.001)` }, { transform: `${axis}(1)` }], timing);
            break;
          }
          case "trail":
          case "settle": {
            setBox(el, "center");
            play(
              el,
              [
                { opacity: 0, transform: `scale(${kind === "trail" ? 0.72 : 0.82})` },
                { opacity: 1, transform: "scale(1)" },
              ],
              timing,
            );
            break;
          }
          case "reveal":
            play(el, FADE, timing);
            break;
        }
      });

      const seqSpan = propAt || norms ? win : n > 0 ? stagger(n - 1, n, step) * scale : 0;
      const storyEnd = wholeSvgFinal ? dur : storyStart + (propAt ? win : seqSpan + dur);
      const storySettle = wholeSvgFinal ? storyEnd : storyEnd - Math.min(dur * 0.4, 130 * scale);

      // Dots on a drawn line pop when the stroke front reaches them.
      const spoken = new Set<Element>(marks);
      dots.forEach((el, i) => {
        spoken.add(el);
        setBox(el, "center");
        play(
          el,
          [
            { opacity: 0, transform: "scale(0.72)" },
            { opacity: 1, transform: "scale(1)" },
          ],
          {
            duration: 180 * scale,
            delay: storyStart + dotXs[i]! * dur * 0.92,
            easing: MC_EASE_ENTER,
            fill: "backwards",
          },
        );
      });

      // Whole-chart stories (radial unwind, clip reveal, glyph pop).
      if (wholeSvgFinal) {
        if (kind === "spin" || kind === "grow") {
          svg.style.transformOrigin = "50% 50%";
          cleanups.push(() => {
            svg.style.transformOrigin = "";
          });
        }
        play(
          svg,
          kind === "wipe"
            ? [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }]
            : [
                {
                  opacity: 0,
                  transform:
                    kind === "spin"
                      ? "rotate(-30deg) scale(0.9)"
                      : kind === "grow"
                        ? "scale(0.84)"
                        : kind === "pop"
                          ? "scale(0.97)"
                          : "none",
                },
                { opacity: 1, transform: "none" },
              ],
          { duration: dur, easing: ease },
        );
      }

      // ACT — the LINK draws after story marks land and before voice speaks.
      let linkEnd = storySettle;
      linkEls.forEach((el, i) => {
        const delay = linkNorms ? storyStart + linkNorms[i]! * win + dur * 0.5 : storySettle;
        const a = applyDash(el, linkDashes[i]!, cleanups, {
          duration: linkDur,
          delay,
          easing: EASE_EVEN,
          fill: "backwards",
        });
        if (a) {
          anims.push(a);
          spoken.add(el);
        }
        linkEnd = Math.max(linkEnd, delay + linkDur);
      });

      // Voice into story/link tail (each element waits for the story front at its x).
      const voiceDelay = Math.max(linkEnd - beat, storyStart + beat);
      const frontSpan = seqSpan + (kind === "draw" ? dur : 0);
      voiceEls.forEach((el, i) => {
        if (spoken.has(el)) return;
        const isText = el.tagName === "text";
        const a = isText ? el.getAttribute("text-anchor") : null;
        setBox(
          el,
          isText
            ? `${a === "end" ? "right" : a === "middle" ? "center" : "left"} center`
            : "center",
        );
        play(
          el,
          isText
            ? [
                { opacity: 0, transform: "translateY(1px) scale(0.98)" },
                { opacity: 1, transform: "translateY(0px) scale(1)" },
              ]
            : [
                { opacity: 0, transform: "scale(0.85)" },
                { opacity: 1, transform: "scale(1)" },
              ],
          {
            duration: 1.5 * beat,
            delay: voiceNorms
              ? Math.min(linkEnd, storyStart + voiceNorms[i]! * win + dur * 0.5 + linkDur)
              : Math.max(voiceDelay, Math.min(storyEnd, storyStart + voiceXs![i]! * frontSpan)),
            easing: isText ? EASE_EVEN : MC_EASE_ENTER,
            fill: "backwards",
          },
        );
      });

      if (anims.length > 0) {
        Promise.allSettled(anims.map((a) => a.finished)).then(settle);
      } else {
        settle();
      }
    };
  };

  svg.style.opacity = "0";
  const unobserve = observeOnce(svg, prepare);
  const safety = setTimeout(() => {
    if (!started) svg.style.opacity = "";
  }, 400);

  return () => {
    clearTimeout(safety);
    unobserve();
    if (!started) svg.style.opacity = "";
    finishAll();
  };
}

registerMotionEngine(runEntrance);
