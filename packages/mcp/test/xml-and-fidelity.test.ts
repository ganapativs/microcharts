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
});
