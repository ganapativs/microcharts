import { z } from "zod";

/**
 * Shared Zod schemas & canonical tool descriptions — single source of truth
 * for both `server.ts` (MCP) and `ai-sdk.ts` (Vercel AI-SDK v7).
 *
 * Uses `z.object({}).passthrough()` instead of `z.record(z.string(), z.any())`
 * so Zod 4 emits portable JSON Schema without `propertyNames` (which OpenAI
 * strict mode and Gemini function declarations reject).
 */

const openObject = () => z.object({}).passthrough();

const dataParam = z
  .union([z.array(z.unknown()), openObject()])
  .optional()
  .describe(
    "Primary series (array), or a keyed object for charts that take one; omit for scalar charts.",
  );

const propsParam = openObject()
  .optional()
  .describe("Chart-specific and shared props (value, target, curve, color, width, height, …).");

const themeParam = z
  .enum(["auto", "light", "dark"])
  .optional()
  .describe('Color mode: "auto" (default, follows prefers-color-scheme), "light", or "dark".');

const presetParam = z
  .enum(["modern", "editorial", "mono", "vivid", "print", "eink"])
  .optional()
  .describe('Visual preset token bundle (default "modern").');

const accentParam = z
  .string()
  .optional()
  .describe(
    'Brand accent color (e.g. "#7c3aed"); derives matched palette + dark twins via defineTheme.',
  );

const densityParam = z
  .number()
  .positive()
  .optional()
  .describe("Uniform density scale (> 0; compact < 1 vs comfortable > 1, default 1).");

const formatParam = z
  .enum(["svg", "bare"])
  .optional()
  .describe('Output mode: "svg" (default, self-contained pruned CSS) or "bare" (no embedded CSS).');

const annotationSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("threshold"),
    y: z.number().describe("Data-space y of the horizontal reference hairline."),
    label: z.string().optional().describe("Optional short end-anchored label."),
    color: z.string().optional().describe("Optional stroke color override."),
  }),
  z.object({
    type: z.literal("target-zone"),
    y: z.tuple([z.number(), z.number()]).describe("Data-space [min, max] target band."),
    label: z.string().optional().describe("Optional short band label."),
    color: z.string().optional().describe("Optional fill color override."),
  }),
  z.object({
    type: z.literal("marker"),
    x: z.number().describe("Data-space x (point or category index)."),
    label: z.string().optional().describe("Optional short top label."),
    color: z.string().optional().describe("Optional stroke color override."),
    celebrate: z.boolean().optional().describe("Show deterministic starburst particles."),
  }),
  z.object({
    type: z.literal("callout"),
    x: z.number().describe("Data-space x of the annotated point."),
    y: z.number().optional().describe("Data-space y (defaults to plot mid-height)."),
    label: z.string().min(1).describe("Short callout label text."),
    color: z.string().optional().describe("Optional dot/leader color override."),
  }),
]);

const annotationsParam = z
  .array(annotationSchema)
  .optional()
  .describe(
    "Optional reference annotations (threshold, target-zone, marker, callout) on annotation-hosting charts.",
  );

export const findInputShape = {
  question: z.string().describe("What the data needs to show, in plain language."),
  dataShape: z
    .string()
    .optional()
    .describe('Optional filter, e.g. "number[]", "{label,value}[]", or "scalar".'),
  limit: z.number().int().min(1).max(20).optional().describe("Max results (default 6)."),
};

export const getInputShape = {
  slug: z.string().describe('Chart slug, e.g. "sparkline", "bullet", or "dot-plot".'),
};

export const renderInputShape = {
  type: z.string().describe('Chart slug, e.g. "sparkline" or "bullet".'),
  data: dataParam,
  props: propsParam,
  format: formatParam,
  theme: themeParam,
  preset: presetParam,
  accent: accentParam,
  density: densityParam,
  annotations: annotationsParam,
};

export const findInputSchema = z.object(findInputShape);
export const getInputSchema = z.object(getInputShape);
export const renderInputSchema = z.object(renderInputShape);

export const TOOL_META = {
  find_microchart: {
    title: "Find a chart by question",
    description:
      "Rank microcharts chart types against a plain-language question about data " +
      '("is it trending?", "error budget", "part to whole", "pie chart"). Returns ' +
      "candidates with the reason each matched, including in-catalog replacements for " +
      "excluded types (pie, gauge, violin, waffle, battery). Start here when you know " +
      "the question, not the chart.",
  },
  get_microchart: {
    title: "Get a chart's props + example",
    description:
      "Full wiring detail for one chart by slug: import paths, its props plus the " +
      "shared props, data shape, maxWidth/maxHeight, gotchas, best/avoid guidance, " +
      "a copy-runnable example, and `sample` — JSON props ready for render_microchart.",
  },
  render_microchart: {
    title: "Render a chart to SVG",
    description:
      "Render a chart to a valid, self-contained SVG (minimal pruned CSS embedded) " +
      "plus its generated alt text — for surfaces that can't run React. Pass the " +
      "series as `data`, other props in `props`, and optional `theme`, `preset`, " +
      "`accent`, `density`, and `annotations`. Call get_microchart for a valid `sample`.",
  },
} as const;

/** Output schemas — MCP SDK validates `structuredContent` against these. */
const chartPropOutput = z.object({
  name: z.string(),
  type: z.string(),
  required: z.boolean(),
  description: z.string(),
  interactive: z.boolean().optional(),
});

export const findOutput = {
  results: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      tagline: z.string(),
      dataShape: z.string(),
      why: z.string().describe("The bestFor phrase, redirect note, or tagline that matched."),
    }),
  ),
};

export const getOutput = {
  slug: z.string(),
  name: z.string(),
  tagline: z.string(),
  status: z.enum(["stable", "planned"]),
  dataShape: z.string(),
  encoding: z.object({ channel: z.string(), precision: z.string() }),
  staticImport: z.string(),
  interactiveImport: z.string().optional(),
  maxWidth: z
    .number()
    .optional()
    .describe(
      "Authored maximum width prop, viewBox units. Past it the geometry stops scaling and the extra box is whitespace — scale with CSS instead. Absent on charts sized by cell, by content, or by CSS.",
    ),
  maxHeight: z.number().optional().describe("Authored maximum height prop, viewBox units."),
  gotchas: z
    .array(z.string())
    .optional()
    .describe(
      "Behavior no prop description carries: documented caps, inputs the component derives, how format meets the chart's own sign or unit, and sizing knobs that are not width/height. Read before writing props.",
    ),
  bestFor: z.array(z.string()),
  avoidFor: z.array(z.string()),
  props: z.array(chartPropOutput),
  sharedProps: z.array(chartPropOutput),
  example: z.object({ title: z.string(), code: z.string() }),
  sample: openObject()
    .optional()
    .describe("Ready-to-render props — pass straight to render_microchart."),
};

export const renderOutput = {
  svg: z.string(),
  mimeType: z.enum(["image/svg+xml", "text/html"]),
  summary: z.string().describe("The chart's generated accessible name — its alt text."),
  width: z.number(),
  height: z.number(),
  library: z.string(),
  warnings: z
    .array(z.string())
    .optional()
    .describe("Non-fatal layout or prop warnings, e.g. width exceeding authored maxWidth."),
};
