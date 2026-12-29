import { tool, type Tool, type ToolSet } from "ai";
import {
  renderChart,
  type RenderAnnotation,
  type RenderFormat,
  type RenderPreset,
  type RenderResult,
  type RenderTheme,
} from "./render-core";
import { findInputSchema, getInputSchema, renderInputSchema, TOOL_META } from "./schema";
import { unknownChartMessage } from "./slug";
import { findChart, type FindResult } from "./tools/find";
import { getChart, type GetResult } from "./tools/get";

export interface MicrochartsToolsOptions {
  /** Default render format when the model omits `format` (e.g. `"bare"` if the host loads `@microcharts/react/styles.css`). */
  format?: RenderFormat | undefined;
  /** Default theme mode when the model omits `theme`. */
  theme?: RenderTheme | undefined;
  /** Default preset bundle when the model omits `preset`. */
  preset?: RenderPreset | undefined;
  /** Default brand accent hex/color when the model omits `accent`. */
  accent?: string | undefined;
  /** Default density scalar when the model omits `density`. */
  density?: number | undefined;
  /**
   * When `true`, attaches `toModelOutput` on `render_microchart` so the UI still
   * receives the full `RenderResult` (including `svg`) from `execute()`, while
   * the language model receives compact JSON metadata without raw SVG markup.
   */
  compactModelOutput?: boolean | undefined;
}

export interface FindMicrochartInput {
  question: string;
  dataShape?: string | undefined;
  limit?: number | undefined;
}

export interface GetMicrochartInput {
  slug: string;
}

export interface RenderMicrochartInput {
  type: string;
  data?: unknown[] | Record<string, unknown> | undefined;
  props?: Record<string, unknown> | undefined;
  format?: RenderFormat | undefined;
  theme?: RenderTheme | undefined;
  preset?: RenderPreset | undefined;
  accent?: string | undefined;
  density?: number | undefined;
  annotations?: RenderAnnotation[] | undefined;
}

/** Exact typed toolset satisfying Vercel AI-SDK's `ToolSet` without erasing keys or I/O types. */
export type MicrochartsTools = {
  find_microchart: Tool<FindMicrochartInput, FindResult[]>;
  get_microchart: Tool<GetMicrochartInput, GetResult | { error: string }>;
  render_microchart: Tool<RenderMicrochartInput, RenderResult | { error: string }>;
};

const FIND_INPUT_EXAMPLES: Array<{ input: FindMicrochartInput }> = [
  { input: { question: "revenue trend over time", dataShape: "number[]", limit: 4 } },
  { input: { question: "actual vs target with qualitative bands", dataShape: "scalar" } },
];

const GET_INPUT_EXAMPLES: Array<{ input: GetMicrochartInput }> = [
  { input: { slug: "sparkline" } },
  { input: { slug: "bullet" } },
];

const RENDER_INPUT_EXAMPLES: Array<{ input: RenderMicrochartInput }> = [
  {
    input: {
      type: "sparkline",
      data: [12, 15, 14, 19, 18, 24],
      theme: "auto",
      annotations: [{ type: "threshold", y: 20, label: "Goal" }],
    },
  },
  {
    input: {
      type: "bullet",
      props: { value: 72, target: 80, bands: [50, 90] },
      preset: "editorial",
    },
  },
];

/**
 * Build a Vercel AI-SDK v7 toolset with optional render defaults (e.g. `format: "bare"`
 * or a host's active `theme`/`preset`/`accent`). Every tool preserves exact inferred
 * input/output types while satisfying `ToolSet`.
 */
export function createMicrochartsTools(defaults: MicrochartsToolsOptions = {}): MicrochartsTools {
  const tools = {
    find_microchart: tool({
      description: TOOL_META.find_microchart.description,
      inputSchema: findInputSchema,
      inputExamples: FIND_INPUT_EXAMPLES,
      execute: async ({ question, dataShape, limit }): Promise<FindResult[]> =>
        findChart(question, { ...(dataShape ? { dataShape } : {}), ...(limit ? { limit } : {}) }),
    }),

    get_microchart: tool({
      description: TOOL_META.get_microchart.description,
      inputSchema: getInputSchema,
      inputExamples: GET_INPUT_EXAMPLES,
      execute: async ({ slug }): Promise<GetResult | { error: string }> =>
        getChart(slug) ?? { error: unknownChartMessage(slug) },
    }),

    render_microchart: tool({
      description: TOOL_META.render_microchart.description,
      inputSchema: renderInputSchema,
      inputExamples: RENDER_INPUT_EXAMPLES,
      ...(defaults.compactModelOutput
        ? {
            toModelOutput: ({ output }: { output: RenderResult | { error: string } }) =>
              "error" in output
                ? { type: "error-text" as const, value: output.error }
                : {
                    type: "json" as const,
                    value: {
                      rendered: true,
                      summary: output.summary,
                      mimeType: output.mimeType,
                      width: output.width,
                      height: output.height,
                      library: output.library,
                      ...(output.warnings ? { warnings: output.warnings } : {}),
                    },
                  },
          }
        : {}),
      execute: async (input): Promise<RenderResult | { error: string }> => {
        try {
          return await renderChart({
            ...input,
            format: input.format ?? defaults.format,
            theme: input.theme ?? defaults.theme,
            preset: input.preset ?? defaults.preset,
            accent: input.accent ?? defaults.accent,
            density: input.density ?? defaults.density,
          });
        } catch (err) {
          return { error: (err as Error).message };
        }
      },
    }),
  } satisfies ToolSet;
  return tools;
}

export const microchartsTools: MicrochartsTools = createMicrochartsTools() satisfies ToolSet;
