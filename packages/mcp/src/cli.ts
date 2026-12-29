#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server";
import { MCP_VERSION } from "./version";

const HELP_TEXT = `microcharts-mcp ${MCP_VERSION} (MCP stdio server for @microcharts/react)

Usage:
  microcharts-mcp              Start the MCP server on stdio (JSON-RPC)
  microcharts-mcp --version    Print server version and exit
  microcharts-mcp --help       Print this help message and exit

Tools:
  find_microchart              Rank chart types for a plain-language data question
  get_microchart               Inspect props, gotchas, example, and sample payload
  render_microchart            Render a standalone SVG with generated alt text

Resources:
  microcharts://catalog        Full chart catalog JSON
  microcharts://agent-setup    Canonical codebase setup prompt
  microcharts://charts/{slug}  Single-chart specification (list + slug completion)

Prompts:
  setup-microcharts            Step-by-step @microcharts/react setup guide
  choose-and-render            Guided find -> get -> render workflow

Docs: https://microcharts.dev/docs/mcp
`;

/** stdout is JSON-RPC only in server mode — no logging on stdout. */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes("--version") || args.includes("-v")) {
    process.stdout.write(`${MCP_VERSION}\n`);
    return;
  }
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(HELP_TEXT);
    return;
  }

  const server = createServer();
  let closing = false;
  const shutdown = (): void => {
    if (closing) return;
    closing = true;
    void server.close().finally(() => {
      process.exit(0);
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  process.stdin.once("end", shutdown);

  await server.connect(new StdioServerTransport());
}

main().catch((err: unknown) => {
  // stderr only — stdout is the JSON-RPC channel and must stay clean.
  process.stderr.write(`microcharts-mcp: ${(err as Error).message}\n`);
  process.exit(1);
});
