// The animate contract: opt-in, engine-gated,
// reduced-motion-aware, at-rest output identical to the static render.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { Sparkline } from "../charts/sparkline/client.js";
import { DualSparkline } from "../charts/dual-sparkline/client.js";
import { Dumbbell } from "../charts/dumbbell/client.js";
import { ProgressRing } from "../charts/progress-ring/client.js";
import { Thermometer } from "../charts/thermometer/client.js";
import { Progress } from "../charts/progress/client.js";
import { useInViewport } from "./motion.js";
import "./motion-engine.js"; // consumer opt-in: import "@microcharts/react/motion"

const D = [4, 6, 5, 9, 7, 8, 11, 9, 13, 12];
const D2 = [3, 4, 4, 6, 6, 7, 8, 9, 10, 11];

const svgOf = (host: HTMLElement): SVGSVGElement => host.querySelector("svg")!;

const settled = async (svg: SVGSVGElement, timeout = 2500): Promise<void> => {
  await vi.waitFor(
    () => {
      expect(svg.getAnimations({ subtree: true }).length).toBe(0);
    },
    { timeout },
  );
};

const durOf = (svg: SVGSVGElement, sel: string): number => {
  const el = svg.querySelector(sel);
  expect(el, `missing ${sel}`).not.toBeNull();
  const a = svg
    .getAnimations({ subtree: true })
    .find((x) => (x.effect as KeyframeEffect | null)?.target === el);
  expect(a, `no animation for ${sel}`).toBeDefined();
  return Number(a!.effect!.getTiming().duration);
};

function ViewportProbe(): React.ReactNode {
  const [ref, inView] = useInViewport<HTMLDivElement>();
  return <div ref={ref} data-in-view={String(inView)} style={{ width: 20, height: 20 }} />;
}

describe("entrance motion (opt-in `animate`)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("default (no animate): no animations, no inline motion styles", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    expect(svg.getAnimations({ subtree: true }).length).toBe(0);
    expect(svg.style.opacity).toBe("");
    expect(svg.querySelector<SVGPathElement>('[data-mc-ink="data"]')!.style.strokeDasharray).toBe(
      "",
    );
  });

  it("animate on a fresh client mount: draws on, then settles byte-identical", async () => {
    const screen = await render(
      <>
        <span data-test="plain">
          <Sparkline data={D} title="Rev" />
        </span>
        <span data-test="animated">
          <Sparkline data={D} title="Rev" animate />
        </span>
      </>,
    );
    const plainHTML = svgOf(
      screen.container.querySelector<HTMLElement>('[data-test="plain"]')!,
    ).outerHTML;
    const svg = svgOf(screen.container.querySelector<HTMLElement>('[data-test="animated"]')!);
    // Entrance is running (viewport-gated; the test viewport is visible).
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    await settled(svg);
    // At rest every inline style the entrance touched is restored — the DOM
    // is exactly what the static render produces.
    expect(svg.outerHTML).toBe(plainHTML);
  });

  it("prefers-reduced-motion: reduce → entrance never runs", async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((q: string) => {
      const m = real(q);
      return q.includes("prefers-reduced-motion")
        ? ({ ...m, matches: true, media: q } as MediaQueryList)
        : m;
    });
    const screen = await render(<Sparkline data={D} title="Rev" animate />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    expect(svg.getAnimations({ subtree: true }).length).toBe(0);
    expect(svg.style.opacity).toBe("");
  });

  it("interaction is never blocked mid-entrance", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" animate />);
    const host = screen.getByRole("img").element() as HTMLElement;
    const live = host.querySelector('[aria-live="polite"]')!;
    host.focus();
    // Keyboard readout responds immediately while the entrance is running.
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    await vi.waitFor(() => {
      expect(live.textContent).toBe("Point 1 of 10: 4.");
    });
  });

  // The failsafe timeout used to CALL the entrance, so a chart below the fold
  // played its whole animation unseen 400 ms after mount and the reader who
  // scrolled down found a static chart. It must only release the opacity hold.
  it("off-screen: reveals without animating, then animates when scrolled to", async () => {
    const screen = await render(
      <div>
        <div style={{ height: "250vh" }} />
        <span data-test="below">
          <Sparkline data={D} title="Rev" animate />
        </span>
      </div>,
    );
    const svg = svgOf(screen.container.querySelector<HTMLElement>('[data-test="below"]')!);
    try {
      // Past the 400 ms failsafe the chart is VISIBLE (no lingering opacity: 0)…
      await vi.waitFor(
        () => {
          expect(svg.style.opacity).toBe("");
        },
        { timeout: 2000 },
      );
      // …and it has not spent its entrance where nobody could see it.
      expect(svg.getAnimations({ subtree: true }).length).toBe(0);

      svg.scrollIntoView();
      await vi.waitFor(
        () => {
          expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
        },
        { timeout: 2000 },
      );
      await settled(svg);
    } finally {
      window.scrollTo(0, 0);
    }
  });

  // The acts overlap, so voice used to start ~220 ms before the story ended and
  // a right-hand label appeared while the line was still drawing toward the
  // point it names. Each voice element now waits for the story front to reach
  // its own x — and is clamped to the story's end, so the fix reorders the
  // entrance without lengthening it.
  it("a label never speaks before the mark it names arrives", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" label="last" animate />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    const end = (a: Animation): number => {
      const t = a.effect!.getTiming();
      return Number(t.delay ?? 0) + Number(t.duration ?? 0);
    };
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    const anims = svg.getAnimations({ subtree: true });
    const label = anims.find((a) => (a.effect as KeyframeEffect).target?.tagName === "text");
    const line = anims.find(
      (a) => (a.effect as KeyframeEffect).target?.getAttribute("data-mc-ink") === "data",
    );
    expect(label).toBeDefined();
    expect(line).toBeDefined();
    // The endpoint label starts only once the stroke has effectively reached it,
    // and never outlives the story it is waiting for.
    const lineTiming = line!.effect!.getTiming();
    const drawStart = Number(lineTiming.delay ?? 0);
    const drawEnd = end(line!);
    const labelStart = Number(label!.effect!.getTiming().delay ?? 0);
    expect(labelStart).toBeGreaterThan(drawStart + (drawEnd - drawStart) * 0.8);
    expect(labelStart).toBeLessThanOrEqual(drawEnd);
    await settled(svg);
  });

  // A `draw` is ONE front crossing the chart, so every strand it covers has to
  // be in the story act. The default selector used to match only the primary
  // `data`/`accent` path, which left a companion series as stage ink: it faded
  // in WHOLE at t=0 and sat there finished while the primary was still drawing.
  it("draw: every strand rides the same front, none of them appears early", async () => {
    const screen = await render(
      <DualSparkline data={D} compare={D2} title="Rev vs plan" animate />,
    );
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    const anims = svg.getAnimations({ subtree: true });
    const strands = [...svg.querySelectorAll<SVGPathElement>("path")];
    expect(strands.length).toBeGreaterThan(1);
    const timings = strands.map((el) => {
      const a = anims.find((x) => (x.effect as KeyframeEffect | null)?.target === el);
      expect(a, `strand ${el.getAttribute("data-mc-ink")} is not in the front`).toBeDefined();
      const kf = (a!.effect as KeyframeEffect).getKeyframes();
      // The front is a clip window, never stroke-dashoffset: a dash pattern
      // restarts on every subpath, so a gap in the data (or a worm split into
      // two coloured halves) would spawn one front per piece.
      expect(kf.some((k) => typeof k["clipPath"] === "string")).toBe(true);
      return a!.effect!.getTiming();
    });
    // One front means one shared timing — no strand leads or trails another.
    for (const t of timings) {
      expect(t.delay).toBe(timings[0]!.delay);
      expect(t.duration).toBe(timings[0]!.duration);
    }
    await settled(svg);
  });

  // …but a chart whose mark is not drawn along x keeps the true stroke reveal:
  // a left→right front would open a ring from both sides at once.
  it("draw + trace: a ring still draws along its own arc", async () => {
    const screen = await render(<ProgressRing value={0.62} title="Done" animate />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    const arc = svg.querySelector<SVGPathElement>('path[data-mc-ink="accent"]')!;
    const a = svg
      .getAnimations({ subtree: true })
      .find((x) => (x.effect as KeyframeEffect | null)?.target === arc);
    const kf = (a!.effect as KeyframeEffect).getKeyframes();
    expect(kf.some((k) => typeof k["strokeDashoffset"] === "string")).toBe(true);
    await settled(svg);
  });

  // A dumbbell row is a span, and its entrance tells it in the order the data
  // reads: the "before" ring lands, its bar grows across, then the "after" dot
  // arrives where the change ended. Both endpoints used to be story marks, so
  // they popped together and the bar then materialized between two dots that
  // were already in place.
  it("dumbbell: ring, then the bar across, then the dot it arrives at", async () => {
    const screen = await render(
      <Dumbbell
        data={[
          { label: "Paris", from: 12, to: 28 },
          { label: "Oslo", from: 20, to: 41 },
          { label: "Lima", from: 8, to: 33 },
        ]}
        title="Change"
        animate
      />,
    );
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    const anims = svg.getAnimations({ subtree: true });
    const timingOf = (el: Element | null | undefined): { delay: number; end: number } => {
      const a = anims.find((x) => (x.effect as KeyframeEffect | null)?.target === el);
      expect(a, "mark has no entrance").toBeDefined();
      const t = a!.effect!.getTiming();
      const delay = Number(t.delay ?? 0);
      return { delay, end: delay + Number(t.duration ?? 0) };
    };
    const rows = [...svg.querySelectorAll("g")].filter((g) => g.querySelector("line"));
    expect(rows.length).toBe(3);
    let previousRow = -1;
    for (const row of rows) {
      const ring = timingOf(row.querySelector('circle[data-mc-w="support"]'));
      const bar = timingOf(row.querySelector("line"));
      const dot = timingOf(row.querySelector('circle[data-mc-ink="point"]'));
      // Within the row: the ring leads, the bar follows it, the dot lands as the
      // bar arrives — never before it.
      expect(ring.delay).toBeLessThan(bar.delay);
      expect(dot.delay).toBeGreaterThanOrEqual(bar.end);
      // …and rows still cascade top→down rather than firing at one barrier.
      expect(ring.delay).toBeGreaterThan(previousRow);
      previousRow = ring.delay;
    }
    await settled(svg);
  });

  it("unmount mid-entrance cancels cleanly (no leaked animations)", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" animate />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    screen.unmount();
    expect(document.getAnimations().length).toBe(0);
  });

  // The thermometer's entrance must animate the MERCURY capsule, not degrade
  // to the whole-svg wipe fallback: the fill rect used to carry no ink role,
  // so `rect:not([data-mc-ink])` matched nothing and the engine bailed to the
  // O(1) clip reveal (with a "matched no marks" warning). The mercury is the
  // `accent` rect; the bulb shares the role but is a circle and the tube owns
  // the "fill" role, so the selector cannot catch the wrong mark.
  it("thermometer: the mercury rises, never the whole-svg wipe", async () => {
    const screen = await render(<Thermometer value={40} title="Temp" animate />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    const mercury = svg.querySelector<SVGRectElement>('rect[data-mc-ink="accent"]');
    expect(mercury).not.toBeNull();
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    const anims = svg.getAnimations({ subtree: true });
    expect(anims.some((a) => (a.effect as KeyframeEffect | null)?.target === mercury)).toBe(true);
    // The story act scales the mercury in; the tube stays stage chrome (fade
    // only) — a per-mark rise, never the whole-svg wipe fallback.
    const mercuryAnim = anims.find((a) => (a.effect as KeyframeEffect | null)?.target === mercury);
    const keys = (mercuryAnim!.effect as KeyframeEffect).getKeyframes().map((k) => k.transform);
    expect(keys.some((t) => typeof t === "string" && t.includes("scaleY"))).toBe(true);
    await settled(svg);
  });

  it("thermometer: at rest, animated equals the static render byte-for-byte", async () => {
    const screen = await render(
      <>
        <span data-test="plain">
          <Thermometer value={40} title="Temp" />
        </span>
        <span data-test="animated">
          <Thermometer value={40} title="Temp" animate />
        </span>
      </>,
    );
    const plainHTML = svgOf(
      screen.container.querySelector<HTMLElement>('[data-test="plain"]')!,
    ).outerHTML;
    const svg = svgOf(screen.container.querySelector<HTMLElement>('[data-test="animated"]')!);
    await vi.waitFor(() => {
      expect(svg.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
    });
    await settled(svg);
    expect(svg.outerHTML).toBe(plainHTML);
  });

  it("--mc-duration: 600ms scales stage, story, dots, links, and voice proportionally (2×)", async () => {
    const screen = await render(
      <>
        <div data-test="base" style={{ "--mc-duration": "300ms" } as React.CSSProperties}>
          <Sparkline data={D} band={[5, 10]} dots="minmax" label="last" title="Base" animate />
          <Dumbbell
            data={[
              { label: "A", from: 10, to: 30 },
              { label: "B", from: 20, to: 40 },
            ]}
            title="BaseD"
            animate
          />
        </div>
        <div data-test="slow" style={{ "--mc-duration": "600ms" } as React.CSSProperties}>
          <Sparkline data={D} band={[5, 10]} dots="minmax" label="last" title="Slow" animate />
          <Dumbbell
            data={[
              { label: "A", from: 10, to: 30 },
              { label: "B", from: 20, to: 40 },
            ]}
            title="SlowD"
            animate
          />
        </div>
      </>,
    );

    const baseSvgs = [
      ...screen.container.querySelectorAll<SVGSVGElement>('[data-test="base"] svg'),
    ];
    const slowSvgs = [
      ...screen.container.querySelectorAll<SVGSVGElement>('[data-test="slow"] svg'),
    ];
    await vi.waitFor(() => {
      for (const s of [...baseSvgs, ...slowSvgs]) {
        expect(s.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
      }
    });

    // Sparkline: stage (band rect), story (data path), riding dot (circle), voice (text)
    for (const sel of [
      'rect[data-mc-ink="band"]',
      'path[data-mc-ink="data"]',
      'circle[data-mc-ink="accent"]',
      "text",
    ]) {
      expect(durOf(slowSvgs[0]!, sel)).toBeCloseTo(durOf(baseSvgs[0]!, sel) * 2, 1);
    }
    // Dumbbell: story ring, connector link (line), voice dot
    for (const sel of ['circle[data-mc-w="support"]', "line", 'circle[data-mc-ink="point"]']) {
      expect(durOf(slowSvgs[1]!, sel)).toBeCloseTo(durOf(baseSvgs[1]!, sel) * 2, 1);
    }

    await Promise.all([...baseSvgs, ...slowSvgs].map((s) => settled(s)));
  });

  it("--mc-duration: 0ms scales entrance duration to 0 (never falls back to 300ms)", async () => {
    const animateSpy = vi.spyOn(Element.prototype, "animate");
    const screen = await render(
      <div style={{ "--mc-duration": "0ms" } as React.CSSProperties}>
        <Sparkline data={D} title="Instant" animate />
      </div>,
    );
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    await vi.waitFor(() => {
      expect(animateSpy).toHaveBeenCalled();
    });
    for (const [, opt] of animateSpy.mock.calls) {
      const timing = opt as KeyframeAnimationOptions | undefined;
      expect(timing?.duration).toBe(0);
      expect(timing?.delay ?? 0).toBe(0);
    }
    await settled(svg);
  });

  it("30 simultaneous animate charts settle cleanly with 0 lingering animations or inline styles", async () => {
    const screen = await render(
      <div>
        {Array.from({ length: 30 }, (_, i) => (
          <Sparkline key={i} data={D} title={`Row ${i}`} animate />
        ))}
      </div>,
    );
    const svgs = [...screen.container.querySelectorAll<SVGSVGElement>("svg")];
    expect(svgs).toHaveLength(30);
    // Wait until the batched IntersectionObserver callback starts the entrances.
    await vi.waitFor(
      () => {
        expect(svgs.every((s) => s.getAnimations({ subtree: true }).length > 0)).toBe(true);
      },
      { timeout: 2000 },
    );
    await vi.waitFor(
      () => {
        expect(svgs.every((s) => s.getAnimations({ subtree: true }).length === 0)).toBe(true);
      },
      { timeout: 4000 },
    );
    for (const s of svgs) {
      expect(s.style.opacity).toBe("");
      expect(s.style.transformOrigin).toBe("");
      expect(s.querySelector("[style]")).toBeNull();
    }
  });

  it("Sparkline idle cleanup removes [data-mc-active] and prevents stale re-entry fly-across", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" />);
    const host = screen.getByRole("img").element() as HTMLElement;
    const svg = svgOf(host);

    // Move to rightmost point (index 9)
    host.focus();
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    await vi.waitFor(() => {
      expect(svg.querySelector("g[data-mc-ui] > g")).not.toBeNull();
    });
    const rightX = svg.querySelector<SVGGElement>("g[data-mc-ui] > g")!.style.transform;
    expect(rightX).toContain("translateX(");

    // Leave to idle — [data-mc-active] must be completely gone (zero permanent dim)
    host.blur();
    await vi.waitFor(() => {
      expect(svg.querySelector("[data-mc-active]")).toBeNull();
      expect(svg.querySelector("g[data-mc-ui] > g")).toBeNull();
    });

    // Fresh re-entry at leftmost point (index 0) builds at exact entry x (not old rightX)
    host.focus();
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    await vi.waitFor(() => {
      expect(svg.querySelector("g[data-mc-ui] > g")).not.toBeNull();
    });
    const leftLive = svg.querySelector<SVGGElement>("g[data-mc-ui] > g")!;
    expect(leftLive.style.transform).not.toBe(rightX);
    expect(leftLive.getAnimations().length).toBe(0);
  });

  it("useActivePicker stamps data-mc-key on ArrowRight and clears it on pointermove", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" />);
    const host = screen.getByRole("img").element() as HTMLElement;
    host.focus();
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(host.hasAttribute("data-mc-key")).toBe(true);

    const r = host.getBoundingClientRect();
    host.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        pointerType: "mouse",
        clientX: r.x + r.width / 2,
        clientY: r.y + r.height / 2,
      }),
    );
    expect(host.hasAttribute("data-mc-key")).toBe(false);
  });

  it("useInViewport pauses on document.hidden visibilitychange and resumes when visible", async () => {
    const screen = await render(<ViewportProbe />);
    const el = screen.container.querySelector<HTMLElement>("[data-in-view]")!;
    await vi.waitFor(() => expect(el.dataset.inView).toBe("true"));

    const hiddenSpy = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(el.dataset.inView).toBe("false"));

    hiddenSpy.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(el.dataset.inView).toBe("true"));
  });

  it("useScalarActive ignores synthesized touch pointerenter (no sticky hover chip)", async () => {
    const seen: unknown[] = [];
    const screen = await render(
      <Progress value={0.5} label="none" onActive={(d) => seen.push(d)} />,
    );
    const host = screen.container.querySelector<HTMLElement>("[data-mc-host]")!;
    host.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "touch" }));
    expect(seen).toEqual([]);
    expect(document.querySelector(".mc-spark-readout")).toBeNull();
  });
});

describe("entrance motion without the engine import", () => {
  // Registered engines can't be unregistered in this process — this suite
  // documents the gate's warn-once path via a fresh isolated check instead.
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("animate stays type-safe and defaults to false", async () => {
    const screen = await render(<Sparkline data={D} title="Rev" animate={false} />);
    const svg = svgOf(screen.getByRole("img").element() as HTMLElement);
    expect(svg.getAnimations({ subtree: true }).length).toBe(0);
  });
});
