import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CHARTS } from "../src/catalog";
import { createServer } from "../src/server";
import { MCP_VERSION } from "../src/version";

/**
 * The protocol layer. `tools.test.ts` covers the pure functions; this drives the
 * real `McpServer` through a real client, so tool registration, annotations,
 * output schemas, resource templates, prompts, and JSON Schema portability are
 * all exercised the way a host exercises them.
 */
let client: Client;

/** True when a JSON Schema node says what it accepts — directly, or through
 *  every branch of a union. `z.any()` emits `{}`, which says nothing. */
const typed = (schema: unknown): boolean => {
  const node = schema as { type?: unknown; anyOf?: unknown[]; oneOf?: unknown[] };
  const branches = node.anyOf ?? node.oneOf;
  if (branches) return branches.length > 0 && branches.every(typed);
  return node.type !== undefined;
};

/** Recursively check whether a JSON Schema tree contains a forbidden keyword. */
function hasKey(node: unknown, key: string): boolean {
  if (!node || typeof node !== "object") return false;
  if (key in node) return true;
  return Object.values(node).some((v) => hasKey(v, key));
}

beforeAll(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "0" });
  await Promise.all([client.connect(clientTransport), createServer().connect(serverTransport)]);
});

describe("mcp server", () => {
  it("announces itself with the package version", () => {
    expect(client.getServerVersion()).toMatchObject({ name: "microcharts", version: MCP_VERSION });
  });

  it("registers the three tools, each with outputSchema and read-only ToolAnnotations", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "find_microchart",
      "get_microchart",
      "render_microchart",
    ]);
    for (const t of tools) {
      expect(t.outputSchema, `${t.name} has no outputSchema`).toBeDefined();
      expect(t.description?.length ?? 0).toBeGreaterThan(40);
      expect(t.annotations, `${t.name} missing ToolAnnotations`).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    }
  });

  it("declares a usable type for every input property and avoids `propertyNames` for LLM portability", async () => {
    const { tools } = await client.listTools();
    for (const t of tools) {
      const props = (t.inputSchema as { properties?: Record<string, unknown> }).properties ?? {};
      for (const [name, schema] of Object.entries(props)) {
        expect(typed(schema), `${t.name}.${name} has no JSON Schema type`).toBe(true);
      }
      expect(
        hasKey(t.inputSchema, "propertyNames"),
        `${t.name}.inputSchema contains propertyNames`,
      ).toBe(false);
    }
  });

  it("accepts both data shapes the catalog uses, and refuses a scalar", async () => {
    const series = await client.callTool({
      name: "render_microchart",
      arguments: { type: "sparkline", data: [3, 5, 4, 8, 6, 9] },
    });
    expect(series.isError).toBeFalsy();

    const keyed = await client.callTool({
      name: "render_microchart",
      arguments: { type: "burn-chart", data: { plan: [10, 7, 4, 0], actual: [10, 8, 6, 3] } },
    });
    expect(keyed.isError).toBeFalsy();

    const scalar = await client.callTool({
      name: "render_microchart",
      arguments: { type: "sparkline", data: 42 },
    });
    expect(scalar.isError).toBe(true);
  });

  it("serves static resources, single-chart ResourceTemplate, and URI completion", async () => {
    const { resources } = await client.listResources();
    const uris = resources.map((r) => r.uri);
    expect(uris).toContain("microcharts://agent-setup");
    expect(uris).toContain("microcharts://catalog");
    expect(uris).toContain("microcharts://charts/sparkline");
    expect(resources.length).toBe(2 + CHARTS.length);

    const { resourceTemplates } = await client.listResourceTemplates();
    expect(resourceTemplates.map((t) => t.uriTemplate)).toContain("microcharts://charts/{slug}");

    const catalogRes = await client.readResource({ uri: "microcharts://catalog" });
    const parsedCatalog = JSON.parse(
      String((catalogRes.contents[0] as { text?: string })?.text),
    ) as {
      charts: unknown[];
    };
    expect(parsedCatalog.charts.length).toBeGreaterThan(100);

    const oneChart = await client.readResource({ uri: "microcharts://charts/sparkline" });
    const parsedChart = JSON.parse(String((oneChart.contents[0] as { text?: string })?.text)) as {
      slug: string;
      sample?: Record<string, unknown>;
    };
    expect(parsedChart.slug).toBe("sparkline");
    expect(parsedChart.sample).toBeDefined();

    const completion = await client.complete({
      ref: { type: "ref/resource", uri: "microcharts://charts/{slug}" },
      argument: { name: "slug", value: "spark" },
    });
    expect(completion.completion.values).toContain("sparkline");
    expect(completion.completion.values).toContain("sparkbar");
  });

  it("exposes `setup-microcharts` and `choose-and-render` MCP prompts", async () => {
    const { prompts } = await client.listPrompts();
    expect(prompts.map((p) => p.name).sort()).toEqual(["choose-and-render", "setup-microcharts"]);

    const setup = await client.getPrompt({ name: "setup-microcharts" });
    expect(setup.messages).toHaveLength(1);
    expect((setup.messages[0]?.content as { text?: string })?.text).toContain("@microcharts/react");

    const guided = await client.getPrompt({
      name: "choose-and-render",
      arguments: { question: "error budget", dataShape: "number[]" },
    });
    const text = (guided.messages[0]?.content as { text?: string })?.text ?? "";
    expect(text).toContain("find_microchart");
    expect(text).toContain("error budget");
    expect(text).toContain("number[]");
  });

  it("find → get → render round-trips with validated structured output (including theme/annotations)", async () => {
    const found = await client.callTool({
      name: "find_microchart",
      arguments: { question: "is it trending?", limit: 3 },
    });
    const results = (found.structuredContent as { results: { slug: string }[] }).results;
    expect(results.length).toBeGreaterThan(0);

    const got = await client.callTool({
      name: "get_microchart",
      arguments: { slug: results[0]?.slug },
    });
    const detail = got.structuredContent as { sample?: Record<string, unknown> };
    expect(detail.sample).toBeDefined();

    const rendered = await client.callTool({
      name: "render_microchart",
      arguments: {
        type: results[0]?.slug,
        props: detail.sample,
        theme: "dark",
        preset: "editorial",
        annotations: [{ type: "threshold", y: 6, label: "Goal" }],
      },
    });
    expect(rendered.isError).toBeFalsy();
    const out = rendered.structuredContent as { summary: string; svg: string };
    expect(out.summary.length).toBeGreaterThan(0);
    expect(out.svg).toContain("<style><![CDATA[");
    expect(out.svg).toContain('data-mc-theme="dark"');
    expect(out.svg).toContain("Goal");
  });

  it("reports tool-level failures as isError with helpful suggestions", async () => {
    const unknown = await client.callTool({
      name: "get_microchart",
      arguments: { slug: "pie" },
    });
    expect(unknown.isError).toBe(true);
    expect(String((unknown.content as { text: string }[])[0]?.text)).toMatch(/segmented-bar/);

    const unrenderable = await client.callTool({
      name: "render_microchart",
      arguments: { type: "dot-plot" },
    });
    expect(unrenderable.isError).toBe(true);
    expect(String((unrenderable.content as { text: string }[])[0]?.text)).toMatch(/needs `data`/);
  });

  it("rejects input the schema forbids", async () => {
    const bad = await client.callTool({
      name: "find_microchart",
      arguments: { question: "trend", limit: 999 },
    });
    expect(bad.isError).toBe(true);
  });
});
