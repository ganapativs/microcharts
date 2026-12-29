import { completable } from "@modelcontextprotocol/sdk/server/completable.js";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { AGENT_SETUP } from "./agent-setup.generated";
import { catalog, CHARTS, LIBRARY_VERSION } from "./catalog";
import { renderChart } from "./render-core";
import {
  findInputShape,
  findOutput,
  getInputShape,
  getOutput,
  renderInputShape,
  renderOutput,
  TOOL_META,
} from "./schema";
import { unknownChartMessage } from "./slug";
import { findChart } from "./tools/find";
import { getChart } from "./tools/get";
import { MCP_VERSION } from "./version";

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const SERVER_ICONS = [
  {
    src: "https://microcharts.dev/brand/mark.svg",
    mimeType: "image/svg+xml",
    sizes: ["any"],
    theme: "light" as const,
  },
  {
    src: "https://microcharts.dev/brand/mark-dark.svg",
    mimeType: "image/svg+xml",
    sizes: ["any"],
    theme: "dark" as const,
  },
  {
    src: "https://microcharts.dev/brand/png/mark-256.png",
    mimeType: "image/png",
    sizes: ["256x256"],
    theme: "light" as const,
  },
  {
    src: "https://microcharts.dev/brand/png/mark-dark-512.png",
    mimeType: "image/png",
    sizes: ["512x512"],
    theme: "dark" as const,
  },
];

const DATA_SHAPES: readonly string[] = [
  "scalar",
  ...Array.from(new Set(CHARTS.map((c) => c.dataShape))).sort(),
];

export function createServer(): McpServer {
  const server = new McpServer(
    {
      name: "microcharts",
      title: "microcharts MCP",
      version: MCP_VERSION,
      description:
        "Find, wire, and render microcharts — word-sized React charts with generated alt text.",
      websiteUrl: "https://microcharts.dev/docs/mcp",
      icons: SERVER_ICONS,
    },
    {
      maxToolInputElements: 20_000,
      instructions:
        "microcharts renders word-sized charts. Workflow: call find_microchart to pick a " +
        "chart for a question, get_microchart for exact dataShape, gotchas, " +
        "maxWidth/maxHeight, and a runnable sample, then render_microchart to get a " +
        "standalone SVG with generated alt text. Single-chart specs also live at " +
        "microcharts://charts/{slug} and project setup at microcharts://agent-setup. " +
        `This server snapshots @microcharts/react ${LIBRARY_VERSION}.`,
    },
  );

  server.registerTool(
    "find_microchart",
    {
      ...TOOL_META.find_microchart,
      inputSchema: findInputShape,
      outputSchema: findOutput,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ question, dataShape, limit }) => {
      const results = findChart(question, {
        ...(dataShape ? { dataShape } : {}),
        ...(limit ? { limit } : {}),
      });
      return {
        content: [
          { type: "text" as const, text: JSON.stringify(results, null, 2) },
          ...results.map((r) => ({
            type: "resource_link" as const,
            uri: `microcharts://charts/${r.slug}`,
            name: r.slug,
            title: r.name,
            description: r.tagline,
            mimeType: "application/json",
          })),
        ],
        structuredContent: { results },
      };
    },
  );

  server.registerTool(
    "get_microchart",
    {
      ...TOOL_META.get_microchart,
      inputSchema: getInputShape,
      outputSchema: getOutput,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ slug }) => {
      const result = getChart(slug);
      if (!result)
        return { content: [{ type: "text", text: unknownChartMessage(slug) }], isError: true };
      return {
        content: [
          { type: "text" as const, text: JSON.stringify(result, null, 2) },
          {
            type: "resource_link" as const,
            uri: `microcharts://charts/${result.slug}`,
            name: result.slug,
            title: result.name,
            description: result.tagline,
            mimeType: "application/json",
          },
        ],
        structuredContent: result as unknown as Record<string, unknown>,
      };
    },
  );

  server.registerTool(
    "render_microchart",
    {
      ...TOOL_META.render_microchart,
      inputSchema: renderInputShape,
      outputSchema: renderOutput,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (input) => {
      try {
        const result = await renderChart(input);
        const meta = `${result.summary} (${result.mimeType}, ${result.width}×${result.height})`;
        return {
          content: [
            { type: "text", text: result.svg },
            {
              type: "text",
              text: result.warnings?.length
                ? `${meta}\nWarnings: ${result.warnings.join(" ")}`
                : meta,
            },
          ],
          structuredContent: result as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return { content: [{ type: "text", text: (err as Error).message }], isError: true };
      }
    },
  );

  server.registerResource(
    "catalog",
    "microcharts://catalog",
    {
      title: "microcharts catalog",
      description: "Every chart type with metadata, props, and the library version stamp.",
      mimeType: "application/json",
      annotations: { audience: ["assistant"], priority: 0.6 },
    },
    (uri) => ({
      contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(catalog) }],
    }),
  );

  server.registerResource(
    "agent-setup",
    "microcharts://agent-setup",
    {
      title: "microcharts agent setup",
      description: "The canonical prompt for wiring microcharts into a codebase.",
      mimeType: "text/markdown",
      annotations: { audience: ["assistant", "user"], priority: 0.9 },
    },
    (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: AGENT_SETUP }],
    }),
  );

  server.registerResource(
    "chart",
    new ResourceTemplate("microcharts://charts/{slug}", {
      list: () => ({
        resources: CHARTS.map((c) => ({
          uri: `microcharts://charts/${c.slug}`,
          name: c.slug,
          title: c.name,
          description: c.tagline,
          mimeType: "application/json",
        })),
      }),
      complete: {
        slug: (value) => {
          const needle = value.toLowerCase();
          return CHARTS.map((c) => c.slug).filter((s) => s.includes(needle));
        },
      },
    }),
    {
      title: "Single microchart specification",
      description:
        "Wiring detail, props, gotchas, example, and render sample for one chart by slug.",
      mimeType: "application/json",
      annotations: { audience: ["assistant"], priority: 0.8 },
    },
    (uri, variables) => {
      const slug = Array.isArray(variables.slug)
        ? (variables.slug[0] ?? "")
        : (variables.slug ?? "");
      const detail = getChart(slug);
      if (!detail) throw new Error(unknownChartMessage(slug));
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(detail, null, 2),
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "setup-microcharts",
    {
      title: "Set up microcharts in this repo",
      description:
        "Canonical step-by-step guide to install, style, and record conventions for @microcharts/react.",
    },
    () => ({
      messages: [
        {
          role: "user",
          content: { type: "text", text: AGENT_SETUP },
        },
      ],
    }),
  );

  server.registerPrompt(
    "choose-and-render",
    {
      title: "Choose and render a microchart",
      description:
        "Guided workflow: find the best microchart for a data question, inspect its props, and render it to SVG.",
      argsSchema: {
        question: z.string().describe("What the data needs to show, in plain language."),
        dataShape: completable(
          z
            .string()
            .optional()
            .describe('Optional data shape filter, e.g. "number[]" or "{label,value}[]".'),
          (value) => {
            const needle = (value ?? "").toLowerCase().replace(/\s+/g, "");
            return DATA_SHAPES.filter((s) => s.toLowerCase().replace(/\s+/g, "").includes(needle));
          },
        ),
      },
    },
    ({ question, dataShape }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `Pick and render the right microchart for: "${question}"${dataShape ? ` (dataShape: ${dataShape})` : ""}.`,
              "1. Call `find_microchart` with this question" +
                (dataShape ? ` and dataShape="${dataShape}"` : "") +
                ".",
              "2. Call `get_microchart` on the best candidate to inspect its `dataShape`, `gotchas`, `maxWidth`/`maxHeight`, and `sample`.",
              "3. Call `render_microchart` with valid data/props (and optional `theme`, `preset`, `accent`, `density`, or `annotations`) and present the SVG along with its generated `summary` alt text.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  return server;
}
