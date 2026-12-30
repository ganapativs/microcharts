import type { ToolSet } from "ai";
import { describe, expect, expectTypeOf, it } from "vitest";
import { createMicrochartsTools, microchartsTools, type MicrochartsTools } from "../src/ai-sdk";
import type { RenderResult } from "../src/render-core";
import { findInputSchema, getInputSchema, renderInputSchema, TOOL_META } from "../src/schema";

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

  it("ships schema-valid inputExamples on all three tools", () => {
    const pairs = [
      [microchartsTools.find_microchart.inputExamples, findInputSchema],
      [microchartsTools.get_microchart.inputExamples, getInputSchema],
      [microchartsTools.render_microchart.inputExamples, renderInputSchema],
    ] as const;

    for (const [examples, schema] of pairs) {
      expect(examples?.length).toBe(2);
      for (const ex of examples ?? []) {
        expect(schema.safeParse(ex.input).success).toBe(true);
      }
    }
  });

  it("leaves toModelOutput unset by default and strips svg when compactModelOutput: true", async () => {
    expect(microchartsTools.render_microchart.toModelOutput).toBeUndefined();

    const compact = createMicrochartsTools({ compactModelOutput: true });
    expect(typeof compact.render_microchart.toModelOutput).toBe("function");

    const okInput = { type: "sparkline", data: [3, 5, 4, 8, 6, 9], props: { width: 500 } };
    const okOutput = (await compact.render_microchart.execute!(okInput, callOpts)) as RenderResult;
    expect(okOutput).toHaveProperty("svg");
    const compactOk = await compact.render_microchart.toModelOutput!({
      toolCallId: "c1",
      input: okInput,
      output: okOutput,
    });
    expect(compactOk).toEqual({
      type: "json",
      value: {
        rendered: true,
        summary: okOutput.summary,
        mimeType: "image/svg+xml",
        width: 500,
        height: 20,
        library: okOutput.library,
        warnings: okOutput.warnings,
      },
    });
    expect(JSON.stringify(compactOk)).not.toContain("<svg");

    const errInput = { type: "dot-plot" };
    const errOutput = (await compact.render_microchart.execute!(errInput, callOpts)) as {
      error: string;
    };
    const compactErr = await compact.render_microchart.toModelOutput!({
      toolCallId: "c2",
      input: errInput,
      output: errOutput,
    });
    expect(compactErr).toEqual({
      type: "error-text",
      value: errOutput.error,
    });
  });
});
