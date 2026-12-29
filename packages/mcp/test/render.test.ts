import { describe, expect, it } from "vitest";
import { renderChart } from "../src/render-core";
import { LIBRARY_VERSION, STABLE_CHARTS } from "../src/catalog";

describe("render_microchart", () => {
  it("renders a self-contained SVG for a data chart", async () => {
    const r = await renderChart({ type: "sparkline", data: [3, 5, 4, 8, 6, 9, 7, 11] });
    expect(r.mimeType).toBe("image/svg+xml");
    expect(r.svg.startsWith("<svg")).toBe(true);
    expect(r.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(r.svg).toContain("<style><![CDATA[");
    expect(r.width).toBeGreaterThan(0);
    expect(r.height).toBeGreaterThan(0);
    expect(r.summary).toMatch(/trending/i);
    expect(r.library).toBe(LIBRARY_VERSION);
    expect(r.warnings).toBeUndefined();
  });

  it("carries the real describeSeries-style alt text as summary", async () => {
    const r = await renderChart({ type: "sparkline", data: [10, 20, 30] });
    expect(r.summary.length).toBeGreaterThan(0);
    expect(r.summary).toContain("Range");
  });

  it("omits embedded CSS with format: bare", async () => {
    const r = await renderChart({ type: "sparkbar", data: [4, 6, 2, 8], format: "bare" });
    expect(r.svg).not.toContain("<style>");
    expect(r.svg.startsWith("<svg")).toBe(true);
  });

  it("renders scalar charts via props (no data)", async () => {
    const r = await renderChart({
      type: "bullet",
      props: { value: 72, target: 80, bands: [50, 90] },
    });
    expect(r.mimeType).toBe("image/svg+xml");
    expect(r.summary).toContain("80");
  });

  it("handles HTML-rooted inline marks (delta) with text/html", async () => {
    const r = await renderChart({ type: "delta", props: { value: 0.184 } });
    expect(r.mimeType).toBe("text/html");
    expect(r.summary).toMatch(/18\.4/);
    expect(r.svg).toContain("<style>");
    expect(r.svg).not.toContain("<![CDATA[");
  });

  it("normalizes slugs (PascalCase, underscores, whitespace) and suggests closest matches on miss", async () => {
    const r1 = await renderChart({ type: "Sparkline", data: [1, 2, 3] });
    expect(r1.mimeType).toBe("image/svg+xml");
    const r2 = await renderChart({
      type: "dot_plot",
      data: [
        { label: "A", value: 10 },
        { label: "B", value: 20 },
      ],
    });
    expect(r2.mimeType).toBe("image/svg+xml");
    const r3 = await renderChart({ type: " sparkbar ", data: [2, 4, 3] });
    expect(r3.mimeType).toBe("image/svg+xml");

    await expect(renderChart({ type: "nope" })).rejects.toThrow(/unknown chart.*Did you mean/i);
    await expect(renderChart({ type: "sparklin" })).rejects.toThrow(/sparkline/);
    await expect(renderChart({ type: "pie" })).rejects.toThrow(/segmented-bar/);
    await expect(renderChart({ type: "gauge" })).rejects.toThrow(/bullet/);
  });

  it("rejects oversized data (abuse guard)", async () => {
    const huge = Array.from({ length: 5001 }, (_, i) => i);
    await expect(renderChart({ type: "sparkline", data: huge })).rejects.toThrow(/exceeds/i);
  });

  it("rejects bulk hidden one level down (a point count only sees the top)", async () => {
    const nested = [{ label: "a", values: Array.from({ length: 300_000 }, (_, i) => (i % 7) + 1) }];
    await expect(renderChart({ type: "stacked-area", data: nested })).rejects.toThrow(/kB/);
  });

  it("rejects conflicting top-level `data` and `props.data`", async () => {
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { data: [4, 5, 6] } }),
    ).rejects.toThrow(/both top-level `data` and `props\.data`/);
  });

  it("names the missing prop and the data shape instead of throwing from React", async () => {
    await expect(renderChart({ type: "dot-plot" })).rejects.toThrow(
      /needs `data`.*\{ label, value \}\[\].*get_microchart/s,
    );
  });

  it("names a wrong-typed prop instead of letting React fail on it", async () => {
    await expect(renderChart({ type: "sparkline", data: "3,5,4" })).rejects.toThrow(
      /`data` must be number\[\], got string/,
    );
    await expect(renderChart({ type: "bullet", props: { value: "72" } })).rejects.toThrow(
      /`value` must be number, got string/,
    );
  });

  it("validates sharedProps, booleans, tuples, and literal unions", async () => {
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { domain: "0,100" } }),
    ).rejects.toThrow(/`domain`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { color: 123 } }),
    ).rejects.toThrow(/`color`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { positive: "yes" } }),
    ).rejects.toThrow(/`positive`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { summary: 123 } }),
    ).rejects.toThrow(/`summary`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { curve: "bezier" } }),
    ).rejects.toThrow(/`curve`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { area: "yes" } }),
    ).rejects.toThrow(/`area`/);
  });

  it("rejects unknown/typo props with actionable hints", async () => {
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { smooth: true } }),
    ).rejects.toThrow(/curve: "smooth"/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { showDots: true } }),
    ).rejects.toThrow(/did you mean `dots`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { theme: "dark" } }),
    ).rejects.toThrow(/pass top-level `theme`/);
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { "data-mc-theme": "dark" } }),
    ).rejects.toThrow(/pass top-level `theme`/);
  });

  it("emits non-fatal warnings when width or height exceeds authored max", async () => {
    const r = await renderChart({
      type: "sparkline",
      data: [1, 2, 3, 4],
      props: { width: 500, height: 200 },
    });
    expect(r.warnings?.length).toBe(2);
    expect(r.warnings?.[0]).toMatch(/maxWidth/);
    expect(r.warnings?.[1]).toMatch(/maxHeight/);
  });

  it.each([
    ["animate", { animate: true }, /interactive-only/],
    ["onActive", { onActive: "x" }, /interactive-only/],
    ["strings", { strings: { trendUp: "x" } }, /table of functions/],
    ["children", { children: "x" }, /React children/],
  ])("refuses `%s` — it cannot cross a tool call", async (_name, props, message) => {
    await expect(renderChart({ type: "sparkline", data: [1, 2, 3], props })).rejects.toThrow(
      message,
    );
  });

  it("reads the summary back when `id` switches the chart to title/desc (including regex metachars)", async () => {
    const named = await renderChart({
      type: "sparkline",
      data: [1, 2, 3],
      props: { id: "rev", title: "Revenue" },
    });
    expect(named.summary).toBe("Revenue Trending up 200%. Range 1 to 3. Last value 3.");

    const untitled = await renderChart({
      type: "sparkline",
      data: [1, 2, 3],
      props: { id: "rev" },
    });
    expect(untitled.summary).toBe("Trending up 200%. Range 1 to 3. Last value 3.");

    const ids = ["a(b", "a[0]", "a.*b", "x+y?z$", "a&b", "(a+)+$"];
    const rendered = await Promise.all(
      ids.map((id) =>
        renderChart({
          type: "sparkline",
          data: [1, 2, 3],
          props: { id, title: "Rev" },
        }),
      ),
    );
    for (const r of rendered) {
      expect(r.summary).toBe("Rev Trending up 200%. Range 1 to 3. Last value 3.");
    }
  });

  it("rejects a function-only prop declared by the chart itself", async () => {
    await expect(
      renderChart({ type: "constellation", data: [1, 2, 3], props: { xFormat: "x" } }),
    ).rejects.toThrow(/`xFormat` — a function/);
  });

  it("still accepts the JSON half of a union-typed prop", async () => {
    const r = await renderChart({
      type: "sparkline",
      data: [1200, 1500, 1800],
      props: { format: { style: "currency", currency: "EUR" } },
    });
    expect(r.summary).toContain("€1,800.00");
  });

  it("refuses a non-positive box rather than emitting an invalid viewBox", async () => {
    await expect(
      renderChart({ type: "sparkline", data: [1, 2, 3], props: { width: -5 } }),
    ).rejects.toThrow(/invalid .* box/);
  });

  it("rejects data that is not plain JSON", async () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    await expect(renderChart({ type: "sparkline", data: cyclic })).rejects.toThrow(/cycle/);
  });

  it("supports theme, preset, accent, density, and annotations (and rejects annotations on non-hosts)", async () => {
    const dark = await renderChart({
      type: "sparkline",
      data: [3, 5, 4, 8, 6, 9],
      theme: "dark",
      preset: "editorial",
      accent: "#7c3aed",
      density: 0.85,
      annotations: [
        { type: "threshold", y: 7, label: "SLA" },
        { type: "target-zone", y: [4, 7], label: "Target" },
        { type: "marker", x: 3, label: "Deploy" },
        { type: "callout", x: 5, y: 9, label: "Peak" },
      ],
    });
    expect(dark.svg).toContain('data-mc-theme="dark"');
    expect(dark.svg).toContain('data-mc-preset="editorial"');
    expect(dark.svg).toContain("--mc-density:0.85");
    expect(dark.svg).toContain("SLA");
    expect(dark.svg).toContain("Target");
    expect(dark.svg).toContain("Deploy");
    expect(dark.svg).toContain("Peak");

    // Non-host rejects with clear list of supported hosts
    await expect(
      renderChart({
        type: "bullet",
        props: { value: 72, target: 80 },
        annotations: [{ type: "threshold", y: 50 }],
      }),
    ).rejects.toThrow(/does not host annotations.*sparkline/i);

    // Reject CSS comment, newline, and url() injections on accent and annotation color
    for (const badColor of ["#7c3aed/*x", "red*/", "#7c3aed\nbody{}", "url(https://evil.test)"]) {
      await expect(
        renderChart({ type: "sparkline", data: [1, 2, 3], accent: badColor }),
      ).rejects.toThrow(/invalid `accent`/i);
      await expect(
        renderChart({
          type: "sparkline",
          data: [1, 2, 3],
          annotations: [{ type: "threshold", y: 2, color: badColor }],
        }),
      ).rejects.toThrow(/invalid `color`/i);
    }

    // Reject non-string annotation labels
    await expect(
      renderChart({
        type: "sparkline",
        data: [1, 2, 3],
        annotations: [{ type: "threshold", y: 2, label: 42 as unknown as string }],
      }),
    ).rejects.toThrow(/`label` must be a string/i);
  });
});

/**
 * Every stable chart ships a JSON prop bag (`sample`) that renders cleanly.
 */
describe("every stable chart renders from its shipped sample", () => {
  it.each(STABLE_CHARTS.map((c) => [c.slug, c] as const))("%s", async (slug, chart) => {
    expect(chart.sample, `${slug} has no sample — check scripts/sample-props.ts`).toBeDefined();
    const r = await renderChart({ type: slug, props: chart.sample });
    expect(r.summary.length, `${slug} rendered without an accessible name`).toBeGreaterThan(0);
    expect(r.svg.length).toBeGreaterThan(0);
    if (r.mimeType === "image/svg+xml") {
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }
  });
});

/**
 * Fuzz matrix across ALL array-data charts: 0 raw React TypeError crashes.
 * Either the chart degrades gracefully OR `renderChart` rejects with a clear
 * structured validation error (never `failed to render — Cannot read properties`).
 */
const ARRAY_DATA_CHARTS = STABLE_CHARTS.filter((c) => {
  const dp = c.props.find((p) => p.name === "data");
  return dp !== undefined && (dp.type.includes("[]") || dp.type.startsWith("["));
});

const FUZZ_INPUTS: ReadonlyArray<readonly [string, unknown]> = [
  ["empty []", []],
  ["nulls [null, null]", [null, null]],
  ["non-finite [NaN, Infinity]", [Number.NaN, Number.POSITIVE_INFINITY]],
  ["strings ['a', 'b']", ["a", "b"]],
  ["wrong object [{ wrongKey: 1 }]", [{ wrongKey: 1 }]],
];

describe(`fuzz matrix across all ${ARRAY_DATA_CHARTS.length} array-data charts (0 React crashes)`, () => {
  it.each(ARRAY_DATA_CHARTS.map((c) => [c.slug, c] as const))("%s", async (slug, chart) => {
    const baseProps = { ...chart.sample };
    delete baseProps.data;

    await Promise.all(
      FUZZ_INPUTS.map(async ([label, badData]) => {
        try {
          const res = await renderChart({ type: slug, data: badData, props: baseProps });
          expect(res.svg.length, `${slug} (${label}) returned empty svg`).toBeGreaterThan(0);
        } catch (err) {
          const msg = (err as Error).message;
          // Must be a structured validation error, NEVER an uncaught React render crash.
          expect(msg, `${slug} crashed inside React on ${label}: ${msg}`).not.toMatch(
            /failed to render/i,
          );
        }
      }),
    );
  });
});
