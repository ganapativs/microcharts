import { describe, it, expect, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { Sparkline } from "../charts/sparkline/client.js";
import { ErrorBudget } from "../charts/error-budget/client.js";
import { BurnChart } from "../charts/burn-chart/client.js";
import { CalibrationStrip } from "../charts/calibration-strip/client.js";
import { ControlStrip } from "../charts/control-strip/client.js";
import { DualSparkline } from "../charts/dual-sparkline/client.js";
import { ForecastCone } from "../charts/forecast-cone/client.js";
import { Horizon } from "../charts/horizon/client.js";
import { PercentileTrace } from "../charts/percentile-trace/client.js";
import { QueueDepth } from "../charts/queue-depth/client.js";
import { RateVolume } from "../charts/rate-volume/client.js";
import { RetentionCurve } from "../charts/retention-curve/client.js";
import { SpreadBand } from "../charts/spread-band/client.js";
import { MinimapStrip } from "../charts/minimap-strip/client.js";
import { CometTrail } from "../charts/comet-trail/client.js";
import { DicePips } from "../charts/dice-pips/client.js";
import { MoonPhase } from "../charts/moon-phase/client.js";
import { Hourglass } from "../charts/hourglass/client.js";
import { TokenConfidence } from "../charts/token-confidence/client.js";
import { expectNoA11yViolations } from "./a11y.js";

const SERIES = [10, 14, 12, 18, 22, 19, 25];
const FRACS = [1, 0.9, 0.82, 0.71, 0.63, 0.58];
const CALIB = [
  { predicted: 0.1, observed: 0.12, count: 40 },
  { predicted: 0.3, observed: 0.28, count: 40 },
  { predicted: 0.6, observed: 0.58, count: 40 },
  { predicted: 0.9, observed: 0.88, count: 40 },
];
const RATE_VOL = [
  { rate: 0.12, volume: 100 },
  { rate: 0.18, volume: 140 },
  { rate: 0.15, volume: 90 },
  { rate: 0.22, volume: 160 },
];
const FORECAST = {
  mid: [21, 24, 27],
  p80: [
    [18, 25],
    [20, 30],
    [22, 34],
  ] as [number, number][],
};
const SPREAD = [
  { a: 12, b: 10 },
  { a: 15, b: 12 },
  { a: 13, b: 14 },
  { a: 18, b: 15 },
];

const CROSSHAIR_CHARTS: Array<{
  name: string;
  renderEl: () => React.ReactNode;
}> = [
  { name: "sparkline", renderEl: () => <Sparkline data={SERIES} title="S" /> },
  { name: "error-budget", renderEl: () => <ErrorBudget data={FRACS} window={14} title="EB" /> },
  {
    name: "burn-chart",
    renderEl: () => <BurnChart data={{ plan: [30, 20, 10, 0], actual: [30, 24] }} title="BC" />,
  },
  { name: "calibration-strip", renderEl: () => <CalibrationStrip data={CALIB} title="CS" /> },
  { name: "control-strip", renderEl: () => <ControlStrip data={SERIES} title="Ctrl" /> },
  {
    name: "dual-sparkline",
    renderEl: () => (
      <DualSparkline data={SERIES} compare={[9, 13, 15, 16, 20, 18, 22]} title="DS" />
    ),
  },
  {
    name: "forecast-cone",
    renderEl: () => <ForecastCone data={[10, 14, 18]} forecast={FORECAST} title="FC" />,
  },
  { name: "horizon", renderEl: () => <Horizon data={SERIES} title="H" /> },
  {
    name: "percentile-trace",
    renderEl: () => <PercentileTrace data={[20, 40, 60, 80]} title="PT" />,
  },
  {
    name: "queue-depth",
    renderEl: () => <QueueDepth data={[40, 60, 90, 120]} capacity={100} title="QD" />,
  },
  { name: "rate-volume", renderEl: () => <RateVolume data={RATE_VOL} title="RV" /> },
  {
    name: "retention-curve",
    renderEl: () => (
      <RetentionCurve data={FRACS} benchmark={[1, 0.85, 0.7, 0.6, 0.52, 0.48]} title="RC" />
    ),
  },
  { name: "spread-band", renderEl: () => <SpreadBand data={SPREAD} title="SB" /> },
];

describe("crosshair + dot scrub sync (all 13 charts)", () => {
  for (const { name, renderEl } of CROSSHAIR_CHARTS) {
    it(`${name}: live crosshair + dots ride one <g data-mc-ui> via transform; pins snap outside`, async () => {
      const screen = await render(renderEl());
      const host = screen.container.querySelector("[data-mc-host]") as HTMLElement;
      host.focus();
      await userEvent.keyboard("{Home}{ArrowRight}");
      await expect.poll(() => host.querySelector("svg g[data-mc-ui]")).not.toBeNull();
      const uiGroup = host.querySelector("svg g[data-mc-ui]") as SVGGElement;
      // Sparkline nests [ring, live] inside g[data-mc-ui]; the other 12 put
      // the live crosshair directly inside g[data-mc-ui].
      const liveGroup = name === "sparkline" ? (uiGroup.children[1] as SVGGElement) : uiGroup;
      expect(liveGroup.style.transform).toContain("translateX(");
      const line = liveGroup.querySelector("line")!;
      // Sparkline omits x1/x2 (SVG default is 0).
      expect(line.getAttribute("x1") ?? "0").toBe("0");
      expect(line.getAttribute("x2") ?? "0").toBe("0");
      const dots = [...liveGroup.querySelectorAll("circle")];
      expect(dots.length).toBeGreaterThanOrEqual(1);
      for (const dot of dots) {
        expect(dot.getAttribute("cx") ?? "0").toBe("0");
        expect(dot.getAttribute("cy") ?? "0").toBe("0");
        const parent = dot.parentElement as Element | null;
        const ty =
          dot.style.transform ||
          (parent && parent !== liveGroup ? (parent as SVGElement).style.transform : "");
        expect(ty).toContain("translateY(");
      }

      // Pin the selection and blur — the pinned mark must not sit inside liveGroup
      // with translateY; discrete pins snap on coordinates.
      await userEvent.keyboard("{Enter}");
      host.blur();
      await expect.poll(() => host.querySelector('[data-mc-w="tick"]')).not.toBeNull();
      const pin = host.querySelector('[data-mc-w="tick"]') as SVGElement;
      if (pin.tagName.toLowerCase() === "circle") {
        expect(pin.style.transform).toBe("");
      }
    });
  }
});

describe("MinimapStrip direct manipulation & keyboard parity", () => {
  const CONTENT = Array.from({ length: 200 }, (_, i) => Math.sin(i / 10) + 1);

  it("quiet on mount, preserves grab offset with pointer capture, syncs external data.window, supports Home/End/Escape", async () => {
    const changes: [number, number][] = [];
    const screen = await render(
      <MinimapStrip
        data={{ content: CONTENT, window: [400, 600] }}
        domain={[0, 1000]}
        width={200}
        height={16}
        onWindowChange={(w) => changes.push(w)}
      />,
    );
    const live = document.querySelector('[aria-live="polite"]')!;
    expect(live.textContent).toBe("");

    const host = screen.container.querySelector(".mc-minimap-live") as HTMLElement;
    const setCapture = vi.fn();
    const releaseCapture = vi.fn();
    const hasCapture = vi.fn(() => true);
    host.setPointerCapture = setCapture;
    host.releasePointerCapture = releaseCapture;
    host.hasPointerCapture = hasCapture;

    const r = host.getBoundingClientRect();
    // Grab near the right edge of [400, 600] (at 560, offset +60 from center 500)
    host.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 1,
        clientX: r.left + r.width * 0.56,
        clientY: r.top + r.height / 2,
        buttons: 1,
        bubbles: true,
      }),
    );
    expect(setCapture).toHaveBeenCalledWith(1);
    // Drag right by +10% (to 660): window should move to [500, 700], NOT center at 660.
    host.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId: 1,
        clientX: r.left + r.width * 0.66,
        clientY: r.top + r.height / 2 + 40,
        buttons: 1,
        bubbles: true,
      }),
    );
    host.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
    expect(releaseCapture).toHaveBeenCalledWith(1);
    const last = changes.at(-1)!;
    expect(last[0]).toBeCloseTo(500, 0);
    expect(last[1]).toBeCloseTo(700, 0);

    // Home / End / Escape
    host.focus();
    await userEvent.keyboard("{Home}");
    await expect.poll(() => host.getAttribute("aria-valuenow")).toBe("100");
    await userEvent.keyboard("{End}");
    await expect.poll(() => host.getAttribute("aria-valuenow")).toBe("900");
    await expect.poll(() => host.querySelector(".mc-spark-readout")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => host.querySelector(".mc-spark-readout")).toBeNull();
    expect(document.activeElement).toBe(host);

    // External data.window sync
    await screen.rerender(
      <MinimapStrip
        data={{ content: CONTENT, window: [100, 300] }}
        domain={[0, 1000]}
        width={200}
        height={16}
        onWindowChange={(w) => changes.push(w)}
      />,
    );
    await expect.poll(() => host.getAttribute("aria-valuenow")).toBe("200");
  });
});

describe("animated chart interruptibility & unmount cleanup", () => {
  it("CometTrail, DicePips, MoonPhase, Hourglass cancel animations and clean inline styles", async () => {
    const c = await render(<CometTrail data={[10, 20, 30]} />);
    await c.rerender(<CometTrail data={[10, 20, 30, 50]} />);
    await c.rerender(<CometTrail data={[10, 20, 30, 50, 15]} />);
    await c.unmount();

    const d = await render(<DicePips value={2} />);
    await d.rerender(<DicePips value={5} />);
    await d.rerender(<DicePips value={6} />);
    await d.unmount();

    const m = await render(<MoonPhase value={0.2} />);
    await m.rerender(<MoonPhase value={0.5} />);
    await m.rerender(<MoonPhase value={0.8} />);
    await m.unmount();

    const h = await render(<Hourglass value={0.2} />);
    await h.rerender(<Hourglass value={0.7} />); // drain
    await h.rerender(<Hourglass value={0.3} />); // refill
    await h.unmount();

    expect(document.getAnimations().length).toBe(0);
  });

  it("Hourglass sand animates bidirectionally (drain vs refill)", async () => {
    const screen = await render(<Hourglass value={0.2} />);
    await screen.rerender(<Hourglass value={0.7} />);
    const top = screen.container.querySelectorAll("path.mc-hourglass-sand")[0] as SVGPathElement;
    await expect.poll(() => top.getAnimations().length).toBe(1);
    const drainKf = (top.getAnimations()[0]!.effect as KeyframeEffect).getKeyframes();
    expect(drainKf[0]!.transform).toBe("scaleY(1.08)");

    await screen.rerender(<Hourglass value={0.3} />);
    await expect.poll(() => top.getAnimations().length).toBe(1);
    const refillKf = (top.getAnimations()[0]!.effect as KeyframeEffect).getKeyframes();
    expect(refillKf[0]!.transform).toBe("scaleY(0.92)");
  });
});

describe("TokenConfidence ARIA & Escape", () => {
  const SENT = [
    { token: "The", confidence: 0.98 },
    { token: " Paris", confidence: 0.62 },
    { token: " guess", confidence: 0.22 },
  ];

  it("has no axe nested-interactive violation and dismisses chip on Escape", async () => {
    const screen = await render(<TokenConfidence data={SENT} title="Answer" />);
    await expectNoA11yViolations(screen.container);
    const host = screen.container.querySelector(".mc-tc-live") as HTMLElement;
    expect(host.getAttribute("role")).toBe("group");
    const first = host.querySelector('[tabindex="0"]') as HTMLElement;
    first.focus();
    await expect
      .poll(() => host.querySelector(".mc-spark-readout")?.textContent)
      .toBe("unsure 0.62");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => host.querySelector(".mc-spark-readout")).toBeNull();
  });
});
