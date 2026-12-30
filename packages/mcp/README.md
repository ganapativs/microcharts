# @microcharts/mcp

[![microcharts MCP server](https://glama.ai/mcp/servers/ganapativs/microcharts/badges/score.svg)](https://glama.ai/mcp/servers/ganapativs/microcharts)

An MCP server and Vercel AI SDK toolset for [microcharts](https://microcharts.dev). Models call it to find a word-sized
chart, read its exact props and sample payload, and render a valid standalone SVG with generated alt text.

- **Local stdio server.** Distributed on npm as `@microcharts/mcp` (registry id `io.github.ganapativs/microcharts`). It
  runs locally with no hosted service or API key, and your data never leaves the machine.
- **Valid standalone SVG.** Each render embeds only the CSS rules and theme tokens that chart uses inside
  `<style><![CDATA[...]]></style>`. Output parses cleanly in browsers, `xmllint`, Figma, and chat apps.
- **Zero setup.** Run `npx @microcharts/mcp`. The package includes `@microcharts/react`.

## Install

### Claude Code

```bash
claude mcp add microcharts -- npx -y @microcharts/mcp
```

### VS Code

```bash
code --add-mcp '{"name":"microcharts","command":"npx","args":["-y","@microcharts/mcp"]}'
```

### Claude Desktop or Cursor

Add this entry to `claude_desktop_config.json` or `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "microcharts": {
      "command": "npx",
      "args": ["-y", "@microcharts/mcp"]
    }
  }
}
```

## Tools

All three tools declare read-only MCP `ToolAnnotations` (`readOnlyHint: true`, `destructiveHint: false`,
`idempotentHint: true`, `openWorldHint: false`).

### `find_microchart(question, dataShape?, limit?)`

Ranks the catalog against a plain-language question. Excluded chart types redirect to direct in-catalog replacements
(`pie` to `segmented-bar` or `micro-donut`, `gauge` or `speedometer` to `bullet`, `violin` to `micro-box`, `waffle` to
`icon-array`, `battery` to `progress`). `dataShape` ignores whitespace and casing and accepts `"scalar"`.

```
find_microchart({ question: "is it trending?" })
-> [{ slug: "sparkline", name: "Sparkline", why: "inline trend", dataShape: "number[]" }, ...]
```

### `get_microchart(slug)`

Returns import paths, chart-specific and shared props, data shape, `maxWidth`, `maxHeight`, `gotchas`, best/avoid notes,
a runnable example, and a JSON `sample` payload ready for `render_microchart`. Accepts normalized slugs such as
`"Sparkline"`, `"dot_plot"`, or `"MicroBox"`, and suggests close matches when a slug misses.

```
get_microchart({ slug: "bullet" })
-> {
    staticImport: "@microcharts/react/bullet",
    props: [...],
    example: { code: "<Bullet value={72} target={80} bands={[50, 90]} title=\"Quota\" />" },
    sample: { value: 72, target: 80, bands: [50, 90], title: "Quota" },
    ...
  }
```

### `render_microchart(type, data?, props?, format?, theme?, preset?, accent?, density?, annotations?)`

Renders a chart to a standalone SVG string plus its generated accessible summary. Pass the series in `data` and extra
chart props in `props`.

```
render_microchart({
  type: "sparkline",
  data: [132, 148, 141, 165, 159, 182],
  theme: "dark",
  preset: "editorial",
  annotations: [{ type: "threshold", y: 160, label: "Target" }]
})
-> {
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" ...><style><![CDATA[...]]></style>...</svg>",
    summary: "Trending up 38%. Range 132 to 182. Last value 182.",
    mimeType: "image/svg+xml", width: 80, height: 20
  }
```

- `format`: `"svg"` (default, pruned CSS embedded) or `"bare"` (no embedded CSS, for apps loading
  `@microcharts/react/styles.css`).
- `theme`: `"auto"` (default, follows `prefers-color-scheme`), `"light"`, or `"dark"`.
- `preset`: `"modern"`, `"editorial"`, `"mono"`, `"vivid"`, `"print"`, or `"eink"`.
- `accent`: hex or CSS color such as `"#7c3aed"`. Derives a matched palette and dark twins through
  `@microcharts/react/theme`.
- `density`: positive scale factor (`< 1` compact, `> 1` comfortable).
- `annotations`: array of `{ type: "threshold" | "target-zone" | "marker" | "callout", ... }` on any of the 22
  annotation-hosting charts.

Missing, unknown, or wrong-shaped props return specific error messages before React runs. Exceeding `maxWidth` or
`maxHeight` adds non-fatal `warnings` to the result.

## Resources and prompts

- `microcharts://catalog` returns every chart type with metadata, props, and the bundled library version.
- `microcharts://agent-setup` returns the canonical setup guide for wiring `@microcharts/react` into a codebase.
- `microcharts://charts/{slug}` is a resource template (with list and slug completion) for a single chart's JSON spec.
- Prompt `setup-microcharts` returns the canonical setup guide.
- Prompt `choose-and-render` walks from a data question to a rendered SVG.

## Vercel AI SDK

The same three tools ship on `@microcharts/mcp/ai-sdk` for AI SDK v7. The stdio server never imports `ai`, and
`./ai-sdk` omits MCP-only prompt text.

```ts
import { createMicrochartsTools, microchartsTools } from "@microcharts/mcp/ai-sdk";
import { streamText } from "ai";

// Use defaults directly, or configure host defaults:
const tools = createMicrochartsTools({ format: "bare", theme: "dark", preset: "editorial" });

const result = streamText({
  model,
  tools: microchartsTools, // or `tools`
  prompt: "Summarize this quarter and show the revenue trend as a chart.",
});
```

`findChart`, `getChart`, and `renderChart` are also exported directly if you want to call them without the tool wrapper.

## Versioning

This package bundles the chart catalog and renders through `@microcharts/react`. The library version a snapshot was cut
from appears in `microcharts://catalog`.

## Links

- Docs: <https://microcharts.dev/docs/mcp>
- Server card: <https://microcharts.dev/.well-known/mcp/server-card.json>
- Registry ID: `io.github.ganapativs/microcharts`
- Library: [`@microcharts/react`](https://www.npmjs.com/package/@microcharts/react)
- Source: <https://github.com/ganapativs/microcharts/tree/main/packages/mcp>

MIT
