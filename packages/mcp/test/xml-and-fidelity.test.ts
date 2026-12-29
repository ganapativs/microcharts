import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderChart, type RenderPreset, type RenderTheme } from "../src/render-core";
import { STABLE_CHARTS } from "../src/catalog";

const HTML_CHARTS = new Set(["delta", "token-confidence"]);
const SVG_CHARTS = STABLE_CHARTS.filter((c) => !HTML_CHARTS.has(c.slug));

// Resolve system xmllint binary by absolute path so knip does not treat it as an npm bin.
const XMLLINT_BIN = [
  "/usr/bin/xmllint",
  "/usr/local/bin/xmllint",
  "/opt/homebrew/bin/xmllint",
].find((p) => existsSync(p));

/**
 * Zero-dependency strict XML well-formedness check (always runs even without
 * `xmllint`): validates tag nesting, attribute quoting, CDATA sections, and
 * rejects raw unescaped `<` inside `<style>` when not wrapped in `<![CDATA[...]]>`.
 */
function assertStrictXml(xml: string, label: string): void {
  expect(xml.startsWith("<svg"), `${label}: does not start with <svg`).toBe(true);
  expect(xml.endsWith("</svg>"), `${label}: does not end with </svg>`).toBe(true);
  expect(xml, `${label}: missing SVG namespace`).toContain('xmlns="http://www.w3.org/2000/svg"');

  // Every `<style>` inside XML SVG must wrap CSS in `<![CDATA[...]]>`.
  const styleMatch = /<style>([\s\S]*?)<\/style>/.exec(xml);
  if (styleMatch) {
    const inner = styleMatch[1]!;
    expect(
      inner.startsWith("<![CDATA[") && inner.endsWith("]]>"),
      `${label}: unguarded <style>`,
    ).toBe(true);
    expect(inner.slice(9, -3), `${label}: raw ]]> inside CDATA`).not.toContain("]]>");
  }

  // Strip CDATA sections, then verify balanced tag stack.
  const noCdata = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
  const stack: string[] = [];
  const tokenRe = /<(\/)?([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/)?>/g;
  let lastIndex = 0;
  for (const m of noCdata.matchAll(tokenRe)) {
    const textBetween = noCdata.slice(lastIndex, m.index);
    expect(textBetween, `${label}: unescaped < in text node`).not.toContain("<");
    lastIndex = m.index! + m[0].length;

    const isClose = m[1] === "/";
    const tag = m[2]!;
    const isSelfClose = m[4] === "/";

    if (isClose) {
      const popped = stack.pop();
      expect(popped, `${label}: mismatched </${tag}> (expected </${popped ?? "EOF"}>)`).toBe(tag);
    } else if (!isSelfClose) {
      stack.push(tag);
    }
  }
  expect(stack, `${label}: unclosed XML tags ${stack.join(", ")}`).toEqual([]);
  expect(noCdata.slice(lastIndex).trim(), `${label}: trailing content after </svg>`).toBe("");

  if (XMLLINT_BIN) {
    execFileSync(XMLLINT_BIN, ["--noout", "-"], { input: xml, stdio: ["pipe", "pipe", "pipe"] });
  }
}

function embeddedCssBytes(svg: string): number {
  const m = /<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/.exec(svg);
  return m ? Buffer.byteLength(m[1]!, "utf8") : 0;
}

describe(`strict XML well-formedness and CSS budget across all ${SVG_CHARTS.length} SVG charts`, () => {
  it("104/104 SVG charts produce valid standalone XML in both `svg` and `bare` formats under CSS budget", async () => {
    const rendered = await Promise.all(
      SVG_CHARTS.map(async (chart) => ({
        chart,
        full: await renderChart({ type: chart.slug, props: chart.sample, format: "svg" }),
        bare: await renderChart({ type: chart.slug, props: chart.sample, format: "bare" }),
      })),
    );

    const cssSizes: number[] = [];
    for (const { chart, full, bare } of rendered) {
      expect(full.mimeType).toBe("image/svg+xml");
      assertStrictXml(full.svg, `${chart.slug} (svg)`);

      const cssBytes = embeddedCssBytes(full.svg);
      cssSizes.push(cssBytes);
      expect(
        cssBytes,
        `${chart.slug} embedded CSS ${cssBytes}B exceeds 3,500B budget`,
      ).toBeLessThan(3500);

      // Valid `@media print{` spacing — never `@mediaprint{`
      expect(full.svg, `${chart.slug} emitted invalid @mediaprint`).not.toContain("@mediaprint");
      expect(full.svg, `${chart.slug} missing valid @media print{`).toContain("@media print{");

      // Accessible by default
      expect(full.svg).toContain('role="img"');
      expect(full.summary.length, `${chart.slug} empty summary`).toBeGreaterThan(0);

      expect(bare.svg).not.toContain("<style>");
      assertStrictXml(bare.svg, `${chart.slug} (bare)`);
    }

    const avgCss = cssSizes.reduce((a, b) => a + b, 0) / cssSizes.length;
    expect(
      avgCss,
      `avg embedded CSS ${Math.round(avgCss)}B exceeds 2,500B target`,
    ).toBeLessThanOrEqual(2500);

    const spark = await renderChart({ type: "sparkline", data: [3, 5, 4, 8, 6, 9] });
    expect(Buffer.byteLength(spark.svg, "utf8")).toBeLessThanOrEqual(2200);
  }, 30_000);

  it("renders valid XML across all 6 presets × light/dark/auto + custom accent + density", async () => {
    const presets: RenderPreset[] = ["modern", "editorial", "mono", "vivid", "print", "eink"];
    const themes: RenderTheme[] = ["auto", "light", "dark"];
    const combos = presets.flatMap((preset) => themes.map((theme) => ({ preset, theme })));

    const results = await Promise.all(
      combos.map(async ({ preset, theme }) => ({
        preset,
        theme,
        r: await renderChart({
          type: "segmented-bar",
          data: [
            { label: "A", value: 40 },
            { label: "B", value: 35 },
            { label: "C", value: 25 },
          ],
          preset,
          theme,
        }),
      })),
    );

    for (const { preset, theme, r } of results) {
      assertStrictXml(r.svg, `segmented-bar ${preset}/${theme}`);
      expect(r.svg).toContain(`data-mc-preset="${preset}"`);
      if (theme === "auto") {
        expect(r.svg).toContain("prefers-color-scheme:dark");
        expect(r.svg).not.toContain("data-mc-theme=");
      } else {
        expect(r.svg).toContain(`data-mc-theme="${theme}"`);
        expect(r.svg).not.toContain("prefers-color-scheme:dark");
      }
    }

    const branded = await renderChart({
      type: "sparkline",
      data: [2, 6, 4, 9, 7, 12],
      accent: "#7c3aed",
      density: 1.2,
    });
    assertStrictXml(branded.svg, "sparkline branded");
    expect(branded.svg).toContain("#7c3aed");
    expect(branded.svg).toContain("--mc-density:1.2");
  });

  it("renders valid XML for all 4 annotation types on annotation-hosting charts", async () => {
    const r = await renderChart({
      type: "sparkline",
      data: [10, 18, 15, 24, 21, 30],
      annotations: [
        { type: "threshold", y: 20, label: "Goal" },
        { type: "target-zone", y: [15, 25], label: "Normal" },
        { type: "marker", x: 2, label: "v2", celebrate: true },
        { type: "callout", x: 5, y: 30, label: "Max" },
      ],
    });
    assertStrictXml(r.svg, "sparkline + all 4 annotations");
    expect(r.svg).toContain("Goal");
    expect(r.svg).toContain("Normal");
    expect(r.svg).toContain("v2");
    expect(r.svg).toContain("Max");
  });

  it("respects decorative opt-out (`summary: false`) and regex-metacharacter `id`s", async () => {
    const deco = await renderChart({
      type: "sparkline",
      data: [1, 2, 3],
      props: { summary: false },
    });
    assertStrictXml(deco.svg, "sparkline summary:false");
    expect(deco.svg).toContain('aria-hidden="true"');
    expect(deco.summary).toBe("");

    const ids = ["a(b", "a[0]", "a.*b", "x+y?z$", "a&b"];
    const rendered = await Promise.all(
      ids.map(async (id) => ({
        id,
        r: await renderChart({
          type: "sparkline",
          data: [1, 2, 3],
          props: { id, title: "Metric" },
        }),
      })),
    );
    for (const { id, r } of rendered) {
      assertStrictXml(r.svg, `sparkline id=${id}`);
      expect(r.summary).toContain("Metric");
      expect(r.summary).toContain("Range 1 to 3");
    }
  });

  it("retains :where(...) and :is(...) rules across trace-fold, partition-strip, segmented-bar, shift-histogram, bias-strip, and mono/eink", async () => {
    const bySlug = new Map(STABLE_CHARTS.map((c) => [c.slug, c]));

    const [traceFold, partitionStrip, segmentedBar, shiftHist, biasStrip, monoBar, einkBar] =
      await Promise.all([
        renderChart({ type: "trace-fold", props: bySlug.get("trace-fold")!.sample }),
        renderChart({ type: "partition-strip", props: bySlug.get("partition-strip")!.sample }),
        renderChart({ type: "segmented-bar", props: bySlug.get("segmented-bar")!.sample }),
        renderChart({ type: "shift-histogram", props: bySlug.get("shift-histogram")!.sample }),
        renderChart({ type: "bias-strip", props: bySlug.get("bias-strip")!.sample }),
        renderChart({
          type: "segmented-bar",
          props: bySlug.get("segmented-bar")!.sample,
          preset: "mono",
        }),
        renderChart({
          type: "segmented-bar",
          props: bySlug.get("segmented-bar")!.sample,
          preset: "eink",
        }),
      ]);

    // trace-fold: rx:.5, --mc-on-fill, forced-colors Canvas text
    expect(traceFold.svg).toContain("rx:.5");
    expect(traceFold.svg).toContain("var(--mc-on-fill)");
    expect(traceFold.svg).toContain("fill:Canvas");

    // partition-strip: rx:.5, --mc-on-fill, --mc-on-cat-1..6, forced-colors Canvas text
    expect(partitionStrip.svg).toContain("rx:.5");
    expect(partitionStrip.svg).toContain("var(--mc-on-fill)");
    expect(partitionStrip.svg).toContain("fill:Canvas");
    const part6 = await renderChart({
      type: "partition-strip",
      data: [
        { label: "A", value: 20 },
        { label: "B", value: 20 },
        { label: "C", value: 18 },
        { label: "D", value: 16 },
        { label: "E", value: 14 },
        { label: "F", value: 12 },
      ],
      props: { width: 240 },
    });
    for (let k = 1; k <= 6; k++) {
      expect(part6.svg, `partition-strip missing --mc-on-cat-${k}`).toContain(`--mc-on-cat-${k}`);
    }

    // segmented-bar retains --mc-on-cat-1..5 and forced-colors Canvas text
    const seg5 = await renderChart({
      type: "segmented-bar",
      data: [
        { label: "A", value: 20 },
        { label: "B", value: 20 },
        { label: "C", value: 20 },
        { label: "D", value: 20 },
        { label: "E", value: 20 },
      ],
      props: { label: "percent", maxSegments: 6, width: 240 },
    });
    for (let k = 1; k <= 5; k++) {
      expect(seg5.svg, `segmented-bar missing --mc-on-cat-${k}`).toContain(`--mc-on-cat-${k}`);
    }
    expect(seg5.svg).toContain("fill:Canvas");
    expect(segmentedBar.svg).toContain("var(--mc-cat-1)");

    // shift-histogram & bias-strip retain `:is(path,line,polyline)[data-mc-ink=accent]`
    expect(shiftHist.svg).toContain(":is(path,line,polyline)[data-mc-ink=accent]");
    expect(biasStrip.svg).toContain(":is(path,line,polyline)[data-mc-ink=accent]");

    // mono & eink standalone SVGs retain segment separator hairlines (`paint-order:stroke`)
    // scoped directly to `.mc-root[data-mc-preset=...]`
    expect(monoBar.svg).toContain(":where(.mc-root[data-mc-preset=mono] [data-mc-cat])");
    expect(monoBar.svg).toContain("paint-order:stroke");
    expect(einkBar.svg).toContain(":where(.mc-root[data-mc-preset=eink] [data-mc-cat])");
    expect(einkBar.svg).toContain("paint-order:stroke");
  });

  it("scopes embedded <style> root selectors by preset and custom accent so inline SVGs never collide", async () => {
    const [editorial, vivid, accentA, accentB] = await Promise.all([
      renderChart({ type: "sparkline", data: [1, 3, 2, 5], preset: "editorial" }),
      renderChart({ type: "sparkline", data: [1, 3, 2, 5], preset: "vivid" }),
      renderChart({ type: "sparkline", data: [1, 3, 2, 5], accent: "#7c3aed" }),
      renderChart({ type: "sparkline", data: [1, 3, 2, 5], accent: "#0d9488" }),
    ]);

    expect(editorial.svg).toContain(":where(.mc-root)[data-mc-preset=editorial]{");
    expect(vivid.svg).toContain(":where(.mc-root)[data-mc-preset=vivid]{");

    const clsA = /\bmc-a-[a-z0-9]+\b/.exec(accentA.svg)?.[0];
    const clsB = /\bmc-a-[a-z0-9]+\b/.exec(accentB.svg)?.[0];
    expect(clsA).toBeTruthy();
    expect(clsB).toBeTruthy();
    expect(clsA).not.toBe(clsB);
    expect(accentA.svg).toContain(`:where(.mc-root).${clsA}{`);
    expect(accentB.svg).toContain(`:where(.mc-root).${clsB}{`);
  });
});
