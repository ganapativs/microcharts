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
      execute: async ({ question, dataShape, limit }): Promise<FindResult[]> =>
        findChart(question, { ...(dataShape ? { dataShape } : {}), ...(limit ? { limit } : {}) }),
    }),

    get_microchart: tool({
      description: TOOL_META.get_microchart.description,
      inputSchema: getInputSchema,
      execute: async ({ slug }): Promise<GetResult | { error: string }> =>
        getChart(slug) ?? { error: unknownChartMessage(slug) },
    }),

    render_microchart: tool({
      description: TOOL_META.render_microchart.description,
      inputSchema: renderInputSchema,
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
