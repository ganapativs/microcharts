import type { ToolSet } from "ai";
import { describe, expect, expectTypeOf, it } from "vitest";
import { createMicrochartsTools, microchartsTools, type MicrochartsTools } from "../src/ai-sdk";
import { TOOL_META } from "../src/schema";

const callOpts = { toolCallId: "test-call", messages: [], context: {} };

describe("ai-sdk v7 toolset", () => {
  it("preserves exact tool keys and typed signatures while satisfying ToolSet", () => {
    expectTypeOf(microchartsTools).toEqualTypeOf<MicrochartsTools>();
    expectTypeOf(microchartsTools).toExtend<ToolSet>();
    expect(Object.keys(microchartsTools).sort()).toEqual([
      "find_microchart",
      "get_microchart",
      "render_microchart",
    ]);
  });

  it("shares canonical tool descriptions with the MCP server (zero drift)", () => {
    expect(microchartsTools.find_microchart.description).toBe(
      TOOL_META.find_microchart.description,
    );
    expect(microchartsTools.get_microchart.description).toBe(TOOL_META.get_microchart.description);
    expect(microchartsTools.render_microchart.description).toBe(
      TOOL_META.render_microchart.description,
    );
  });

  it("executes find, get, and render end-to-end", async () => {
    const found = await microchartsTools.find_microchart.execute!(
      { question: "pie chart", limit: 3 },
      callOpts,
    );
    expect(Array.isArray(found)).toBe(true);
    expect((found as { slug: string }[])[0]?.slug).toBe("segmented-bar");

    const detail = await microchartsTools.get_microchart.execute!({ slug: "Sparkline" }, callOpts);
    expect(detail).toMatchObject({
      slug: "sparkline",
      staticImport: "@microcharts/react/sparkline",
    });

    const miss = await microchartsTools.get_microchart.execute!({ slug: "gauge" }, callOpts);
    expect(miss).toHaveProperty("error");
    expect((miss as { error: string }).error).toMatch(/bullet/);

    const rendered = await microchartsTools.render_microchart.execute!(
      { type: "sparkline", data: [3, 5, 4, 8, 6, 9] },
      callOpts,
    );
    expect(rendered).toMatchObject({ mimeType: "image/svg+xml" });
    expect((rendered as { svg: string }).svg).toContain("<style><![CDATA[");

    const badRender = await microchartsTools.render_microchart.execute!(
      { type: "dot-plot" },
      callOpts,
    );
    expect(badRender).toHaveProperty("error");
    expect((badRender as { error: string }).error).toMatch(/needs `data`/);
  });

  it("applies factory defaults in createMicrochartsTools and lets per-call args override them", async () => {
    const bareDark = createMicrochartsTools({
      format: "bare",
      theme: "dark",
      preset: "editorial",
      accent: "#7c3aed",
      density: 0.9,
    });

    const defaulted = await bareDark.render_microchart.execute!(
      { type: "sparkline", data: [1, 4, 2, 6] },
      callOpts,
    );
    const svgDefault = (defaulted as { svg: string }).svg;
    expect(svgDefault).not.toContain("<style>");
    expect(svgDefault).toContain('data-mc-theme="dark"');
    expect(svgDefault).toContain('data-mc-preset="editorial"');
    expect(svgDefault).toContain("--mc-density:0.9");

    // Per-call override beats factory default
    const overridden = await bareDark.render_microchart.execute!(
      { type: "sparkline", data: [1, 4, 2, 6], format: "svg", theme: "light" },
      callOpts,
    );
    const svgOver = (overridden as { svg: string }).svg;
    expect(svgOver).toContain("<style><![CDATA[");
    expect(svgOver).toContain('data-mc-theme="light"');
  });
});
