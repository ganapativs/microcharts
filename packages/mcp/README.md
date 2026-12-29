# @microcharts/mcp

[![microcharts MCP server](https://glama.ai/mcp/servers/ganapativs/microcharts/badges/score.svg)](https://glama.ai/mcp/servers/ganapativs/microcharts)

An MCP server and Vercel AI-SDK toolset for [microcharts](https://microcharts.dev) — let a model **find** the right
word-sized chart, **get** exactly how to wire it, and **render** it to a finished, valid standalone SVG with real alt
text.

microcharts is built so a model can _write_ charts. This is how a model _calls_ them: not "emit some grammar and hope
the client renders it," but a tool call that returns the real library's static SVG, honest by construction, with the
generated `describeSeries` accessible name attached.

- **Runs on your machine.** stdio server, distributed on npm. Nothing is hosted; no account, no key, no data leaves.
- **Valid standalone SVG.** Embeds only the CSS rules and theme tokens each chart uses inside
  `<style><![CDATA[…]]></style>`, so every SVG parses cleanly in browsers, `xmllint`, Figma, and chat surfaces.
- **Zero setup.** `npx @microcharts/mcp` — the package brings its own copy of `@microcharts/react`.

## Install

Add it to any MCP client. For **Claude Desktop** (`claude_desktop_config.json`) or **Cursor** (`.cursor/mcp.json`):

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

That's it — the client spawns the server over stdio on demand.

## Tools

All three tools advertise read-only MCP `ToolAnnotations` (`readOnlyHint: true`, `destructiveHint: false`,
`idempotentHint: true`, `openWorldHint: false`).

### `find_microchart(question, dataShape?, limit?)`

Rank the catalog against a plain-language question, including honest replacements for excluded types (`pie` →
`segmented-bar` / `micro-donut`, `gauge` / `speedometer` → `bullet`, `violin` → `micro-box`, `waffle` → `icon-array`,
`battery` → `progress`). `dataShape` ignores whitespace/casing and supports `"scalar"`.

```
find_microchart({ question: "is it trending?" })
→ [{ slug: "sparkline", name: "Sparkline", why: "inline trend", dataShape: "number[]" }, …]
```

### `get_microchart(slug)`

Everything needed to wire one chart: import paths, its props plus the shared props, data shape, `maxWidth`/`maxHeight`,
`gotchas`, best/avoid guidance, a copy-runnable example, and `sample` — JSON props ready to pass straight to
`render_microchart`. Accepts normalized slugs (`"Sparkline"`, `"dot_plot"`, `"MicroBox"`) and suggests closest matches
on a miss.

```
get_microchart({ slug: "bullet" })
→ {
    staticImport: "@microcharts/react/bullet",
    props: [...],
    example: { code: "<Bullet value={72} target={80} bands={[50, 90]} title=\"Quota\" />" },
    sample: { value: 72, target: 80, bands: [50, 90], title: "Quota" },
    …
  }
```

### `render_microchart(type, data?, props?, format?, theme?, preset?, accent?, density?, annotations?)`

Render to a finished, self-contained SVG plus its generated alt text. Pass the series as `data`; put chart props in
`props`.

```
render_microchart({
  type: "sparkline",
  data: [132, 148, 141, 165, 159, 182],
  theme: "dark",
  preset: "editorial",
  annotations: [{ type: "threshold", y: 160, label: "Target" }]
})
→ {
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" …><style><![CDATA[…]]></style>…</svg>",
    summary: "Trending up 38%. Range 132 to 182. Last value 182.",
    mimeType: "image/svg+xml", width: 80, height: 20
  }
```

- `format`: `"svg"` (default, pruned CSS embedded) or `"bare"` (no embedded CSS, for pages loading
  `@microcharts/react/styles.css`).
- `theme`: `"auto"` (default, follows `prefers-color-scheme`), `"light"`, or `"dark"`.
- `preset`: `"modern"`, `"editorial"`, `"mono"`, `"vivid"`, `"print"`, or `"eink"`.
- `accent`: hex or CSS color (e.g. `"#7c3aed"`) — derives a matched palette + dark twins via `@microcharts/react/theme`.
- `density`: positive scale factor (`< 1` compact, `> 1` comfortable).
- `annotations`: array of `{ type: "threshold" | "target-zone" | "marker" | "callout", … }` on any of the 22
  annotation-hosting charts.

Missing, unknown, or wrong-shaped props are rejected with actionable hints before React runs. Exceeding a chart's
authored `maxWidth` or `maxHeight` attaches non-fatal `warnings` to the result.

## Resources & Prompts

- `microcharts://catalog` — every chart type with metadata, props, and library version stamp.
- `microcharts://agent-setup` — the canonical prompt for wiring `@microcharts/react` into a codebase.
- `microcharts://charts/{slug}` — resource template (with list & slug completion) for fetching one chart's full JSON
  spec.
- Prompt `setup-microcharts` — returns the canonical setup guide.
- Prompt `choose-and-render` — guided workflow from a data question to a rendered SVG.

## Use it from the Vercel AI SDK

The same three capabilities ship as typed AI-SDK v7 tools on the `/ai-sdk` subpath (the stdio server never pulls in
`ai`, and `./ai-sdk` never bundles MCP-only prompt text):

```ts
import { createMicrochartsTools, microchartsTools } from "@microcharts/mcp/ai-sdk";
import { streamText } from "ai";

// Use defaults directly, or configure host defaults (e.g. bare SVGs + dark editorial):
const tools = createMicrochartsTools({ format: "bare", theme: "dark", preset: "editorial" });

const result = streamText({
  model,
  tools: microchartsTools, // or `tools`
  prompt: "Summarise this quarter and show the revenue trend as a chart.",
});
```

The functions are exported directly too — `findChart`, `getChart`, `renderChart` — if you want them without the tool
wrapper.

## Versioning

This server bundles the chart catalog and renders with `@microcharts/react` (installed as a normal dependency). Its
version tracks its own changes; a compatible library is pulled in automatically. The library version a given snapshot
was cut from is on the `microcharts://catalog` resource.

## Links

- Docs: <https://microcharts.dev/docs/mcp>
- Library: [`@microcharts/react`](https://www.npmjs.com/package/@microcharts/react)
- Source: <https://github.com/ganapativs/microcharts/tree/main/packages/mcp>

MIT
