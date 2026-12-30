import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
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
  it("announces rich 2025-11-25 server metadata, icons, and workflow instructions", () => {
    const info = client.getServerVersion() as {
      name: string;
      title?: string;
      version: string;
      description?: string;
      websiteUrl?: string;
      icons?: Array<{ src: string; mimeType?: string; sizes?: string[]; theme?: string }>;
    };
    expect(info).toMatchObject({
      name: "microcharts",
      title: "microcharts MCP",
      version: MCP_VERSION,
      websiteUrl: "https://microcharts.dev/docs/mcp",
    });
    expect(info.description?.length).toBeGreaterThan(20);
    expect(info.icons?.length).toBe(4);
    expect(info.icons?.some((i) => i.mimeType === "image/svg+xml" && i.theme === "light")).toBe(
      true,
    );
    expect(info.icons?.some((i) => i.mimeType === "image/svg+xml" && i.theme === "dark")).toBe(
      true,
    );
    expect(info.icons?.some((i) => i.mimeType === "image/png" && i.theme === "light")).toBe(true);
    expect(info.icons?.some((i) => i.mimeType === "image/png" && i.theme === "dark")).toBe(true);

    const instructions = client.getInstructions() ?? "";
    expect(instructions).toContain("find_microchart");
    expect(instructions).toContain("get_microchart");
    expect(instructions).toContain("render_microchart");
    expect(instructions).toContain("microcharts://charts/{slug}");
    expect(instructions).toContain("microcharts://agent-setup");
  });

  it("negotiates MCP 2025-11-25 by default, honors 2025-06-18, and falls back on unknown future versions", async () => {
    async function handshake(requestedVersion: string): Promise<string> {
      const [rawClient, rawServer] = InMemoryTransport.createLinkedPair();
      const srv = createServer();
      await srv.connect(rawServer);
      const reply = await new Promise<{ result?: { protocolVersion?: string } }>((resolve) => {
        rawClient.onmessage = (msg: JSONRPCMessage) => {
          resolve(msg as { result?: { protocolVersion?: string } });
        };
        void rawClient.start().then(() =>
          rawClient.send({
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: {
              protocolVersion: requestedVersion,
              capabilities: {},
              clientInfo: { name: "proto-test", version: "0.0.0" },
            },
          }),
        );
      });
      await srv.close();
      await rawClient.close();
      return reply.result?.protocolVersion ?? "";
    }

    expect(await handshake("2025-11-25")).toBe("2025-11-25");
    expect(await handshake("2025-06-18")).toBe("2025-06-18");
    expect(await handshake("2099-01-01")).toBe("2025-11-25");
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

  it("serves static resources, single-chart ResourceTemplate, annotations, and URI completion", async () => {
    const { resources } = await client.listResources();
    const uris = resources.map((r) => r.uri);
    expect(uris).toContain("microcharts://agent-setup");
    expect(uris).toContain("microcharts://catalog");
    expect(uris).toContain("microcharts://charts/sparkline");
    expect(resources.length).toBe(2 + CHARTS.length);

    const byUri = new Map(resources.map((r) => [r.uri, r]));
    expect(byUri.get("microcharts://catalog")?.annotations).toEqual({
      audience: ["assistant"],
      priority: 0.6,
    });
    expect(byUri.get("microcharts://agent-setup")?.annotations).toEqual({
      audience: ["assistant", "user"],
      priority: 0.9,
    });
    expect(byUri.get("microcharts://charts/sparkline")?.annotations).toEqual({
      audience: ["assistant"],
      priority: 0.8,
    });

    const { resourceTemplates } = await client.listResourceTemplates();
    const chartTpl = resourceTemplates.find((t) => t.uriTemplate === "microcharts://charts/{slug}");
    expect(chartTpl).toBeDefined();
    expect(chartTpl?.annotations).toEqual({ audience: ["assistant"], priority: 0.8 });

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

  it("exposes `setup-microcharts` and `choose-and-render` prompts with completable `dataShape`", async () => {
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

    // Optional `dataShape` can still be omitted
    const omitted = await client.getPrompt({
      name: "choose-and-render",
      arguments: { question: "revenue trend" },
    });
    expect((omitted.messages[0]?.content as { text?: string })?.text).toContain("revenue trend");

    // Prompt completion for `dataShape`
    const numComp = await client.complete({
      ref: { type: "ref/prompt", name: "choose-and-render" },
      argument: { name: "dataShape", value: "num" },
    });
    expect(numComp.completion.values).toContain("number[]");

    const allComp = await client.complete({
      ref: { type: "ref/prompt", name: "choose-and-render" },
      argument: { name: "dataShape", value: "" },
    });
    expect(allComp.completion.values).toContain("scalar");
    expect(allComp.completion.values).toContain("number[]");
  });

  it("appends valid 2025-06-18 `resource_link` blocks after text fallback on find and get", async () => {
    const found = await client.callTool({
      name: "find_microchart",
      arguments: { question: "is it trending?", limit: 3 },
    });
    const foundContent = found.content as Array<{
      type: string;
      text?: string;
      uri?: string;
      name?: string;
      mimeType?: string;
    }>;
    expect(foundContent[0]?.type).toBe("text");
    const foundLinks = foundContent.filter((c) => c.type === "resource_link");
    expect(foundLinks.length).toBeGreaterThan(0);
    expect(foundLinks.length).toBeLessThanOrEqual(3);
    for (const link of foundLinks) {
      expect(link.uri).toMatch(/^microcharts:\/\/charts\/[a-z0-9-]+$/);
      expect(link.mimeType).toBe("application/json");
      const res = await client.readResource({ uri: link.uri! });
      expect((res.contents[0] as { text?: string })?.text).toContain(`"slug": "${link.name}"`);
    }

    const got = await client.callTool({
      name: "get_microchart",
      arguments: { slug: "sparkline" },
    });
    const gotContent = got.content as Array<{
      type: string;
      uri?: string;
      name?: string;
      mimeType?: string;
    }>;
    expect(gotContent[0]?.type).toBe("text");
    expect(gotContent[1]).toMatchObject({
      type: "resource_link",
      uri: "microcharts://charts/sparkline",
      name: "sparkline",
      mimeType: "application/json",
    });
    const resolved = await client.readResource({ uri: gotContent[1]!.uri! });
    expect((resolved.contents[0] as { text?: string })?.text).toContain('"slug": "sparkline"');
  });

  it("enforces maxToolInputElements (20,000) to block oversized nested payloads", async () => {
    const bomb = Array.from({ length: 21_000 }, (_, i) => i);
    const res = await client.callTool({
      name: "render_microchart",
      arguments: { type: "sparkline", data: bomb },
    });
    expect(res.isError).toBe(true);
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
