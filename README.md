<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo.png">
  <img src="assets/promo-light.png" alt="microcharts: 106 word-sized chart types for React with zero runtime dependencies, around 1 to 4 kB static and 2 to 7 kB interactive gzip." width="920">
</picture>

# @microcharts/react

Word-sized charts for React. Zero runtime dependencies, ~1–4&nbsp;kB static and ~2–7&nbsp;kB interactive gzip per chart,
accessible by default, and server-component safe.

<br>

[![npm](https://img.shields.io/npm/v/@microcharts/react?color=2f52d4&label=npm)](https://www.npmjs.com/package/@microcharts/react)
[![gzip per chart](https://img.shields.io/badge/per_chart-~2–7_live_·_~1–4_static_kB-2f52d4)](https://microcharts.dev/docs/performance)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-077353)](https://microcharts.dev)
[![types](https://img.shields.io/npm/types/@microcharts/react?color=2f52d4)](https://microcharts.dev)
[![React 18 · 19](https://img.shields.io/badge/React-18_·_19-077353)](https://microcharts.dev/docs/quickstart)
[![MIT](https://img.shields.io/npm/l/@microcharts/react?color=666)](./LICENSE)
[![Reviewed with Argos](https://argos-ci.com/badge.svg)](https://argos-ci.com?utm_source=ganapativs/microcharts&utm_campaign=oss)

**[Docs](https://microcharts.dev)** · **[Gallery](https://microcharts.dev/docs/charts)** ·
**[Quickstart](https://microcharts.dev/docs/quickstart)** · **[AI usage](https://microcharts.dev/docs/ai)** ·
**[llms.txt](https://microcharts.dev/llms.txt)**

</div>

---

microcharts ships **106 small React chart components** made to sit inside an interface: a sentence, a table cell, a KPI
card, a tab header, or a streamed AI reply. Every chart renders from `data` alone and generates an accessible text
summary from the numbers, so a model can emit a chart mid-sentence and a person can read and verify what it drew.

> Tested and used in production, though not on every stack yet. If something breaks, open an issue on
> [GitHub](https://github.com/ganapativs/microcharts/issues).

## Why

- **Built for AI and humans.** Every chart uses the same small grammar across all 106 types. Once a model sees one, it
  can write the rest. See [AI usage](https://microcharts.dev/docs/ai).
- **Zero runtime dependencies.** Plain SVG with no chart engine and no D3. React is the only peer, enforced in CI.
- **Server-component safe.** Default chart exports are hook-free and ship zero client JavaScript. Interactivity lives in
  a separate `/interactive` subpath.
- **Accessible by default.** Each chart is `role="img"` with a generated summary built from your data that updates when
  values change. See [Accessibility](https://microcharts.dev/docs/accessibility).
- **Small and budget-gated.** Static charts measure 1.08–4.27 kB gzip and interactive charts stay under a hard 7 kB
  ceiling in CI.
- **Opt-in motion.** Import `@microcharts/react/motion` once and pass `animate` for entrance draws and continuous data
  glides. Motion turns off under `prefers-reduced-motion` and skips server-rendered HTML on hydration. See
  [Motion](https://microcharts.dev/docs/motion).

### Measured bundle comparison

All competitor numbers below come from pinned measurements in `apps/docs/src/lib/competitor-facts.ts` (min+gzip, React
external where bundled).

| Library                | Measured cost (gzip)                            | Runtime deps | Notes                                                                                                                |
| ---------------------- | ----------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------- |
| **@microcharts/react** | **1.08–4.27 kB** static · **2.30–6.88 kB** live | **0**        | RSC-safe SVG, generated ARIA summary, 106 types (Sparkline: 4.27 kB static / 6.88 kB live)                           |
| `react-sparklines`     | 7.9 kB                                          | 1            | Last published 2017 (`1.7.0`), class component, no ARIA. [Compare](https://microcharts.dev/docs/vs-react-sparklines) |
| `visx`                 | 16.3 kB minimal sparkline                       | 5            | Low-level primitives (`@visx/shape` + `scaleLinear`). [Compare](https://microcharts.dev/docs/vs-visx)                |
| `TanStack Charts`      | 20.2 kB one `lineY` chart                       | 4            | Unpublished `0.0.0` product proof. [Compare](https://microcharts.dev/docs/vs-tanstack-charts)                        |
| `Chart.js`             | 66.7 kB + 1.0 kB React wrapper                  | 1            | Canvas-first full chart library. [Compare](https://microcharts.dev/docs/vs-chartjs)                                  |
| `Recharts`             | 106 kB one `LineChart` (145 kB whole pkg)       | 11           | Full dashboard toolkit. [Compare](https://microcharts.dev/docs/vs-recharts)                                          |
| `MUI X Charts`         | 93.0 kB in-MUI · 148.7 kB standalone            | 10           | `SparkLineChart` (`@mui/x-charts`). [Compare](https://microcharts.dev/docs/vs-mui-x-sparkline)                       |

## Install

```bash
npm install @microcharts/react
```

Import the stylesheet once at the root of your app. It defines every theming token and chart rule inside a
low-specificity cascade layer, so your own styles win without `!important`.

```tsx
// app/layout.tsx
import "@microcharts/react/styles.css";
```

## Your first chart

`data` alone renders a complete chart. This runs in a React Server Component with zero client JavaScript.

```tsx
import { Sparkline } from "@microcharts/react/sparkline";

<Sparkline data={[3, 5, 4, 8, 6, 9]} title="Weekly revenue" />;
```

Import each chart from its own subpath so you only ship what you use. Every chart has a static default and an
`/interactive` twin.

## Add interactivity

Import the `/interactive` subpath for hover, keyboard navigation, touch scrubbing, and live screen-reader announcements.
It renders the same static chart underneath and only adds interactive props.

```tsx
import { Sparkline } from "@microcharts/react/sparkline/interactive";

<Sparkline data={[3, 5, 4, 8, 6, 9]} title="Weekly revenue" />;
```

Hover or arrow keys mark a unit active. Click, tap, <kbd>Enter</kbd>, or <kbd>Space</kbd> pins the readout so it
survives blur. <kbd>Escape</kbd> or clicking outside clears it, and <kbd>Home</kbd>/<kbd>End</kbd> jump to the ends.
Read state back with `onActive` and `onSelect`, which receive `{ index, value, label?, formatted? }`. Control the pin
with `selectedIndex` or `defaultSelectedIndex`, and pass `readout={false}` to hide the built-in chip and render
`datum.formatted` yourself. Single-unit scalar charts (Delta, Progress, StatusDot, Bullet) take `onSelect` alone.

```tsx
<Sparkline data={[3, 5, 4, 8, 6, 9]} onActive={(d) => setHovered(d?.value ?? null)} onSelect={(d) => pin(d)} />
```

## Annotate with children

Thresholds, markers, and target zones are children across every chart that supports them:

```tsx
import { Sparkline } from "@microcharts/react/sparkline";
import { Threshold, Marker } from "@microcharts/react/annotations";

<Sparkline data={[120, 180, 240, 210, 260]} title="Latency p95">
  <Threshold y={200} label="SLO" />
  <Marker x={2} celebrate />
</Sparkline>;
```

## Theme it

About two dozen `--mc-*` CSS custom properties form the runtime theming contract. Presets bundle those tokens for visual
context without changing what the data encodes:

```tsx
import { MicroProvider } from "@microcharts/react";

<MicroProvider theme="editorial">
  <Sparkline data={[3, 5, 4, 8, 6, 9]} />
</MicroProvider>;
```

Presets: `modern` (default), `editorial`, `mono`, `vivid`, plus `print` and `eink` for paper and monochrome screens.
Dark mode is hand-tuned. Use `defineTheme` from `@microcharts/react/theme` to derive a color-blind-safe palette and dark
twins from one accent color:

```tsx
import { defineTheme } from "@microcharts/react/theme";

const brand = defineTheme({ accent: "#6d28d9" });
<MicroProvider style={brand.style}>…</MicroProvider>;
```

Adjust density with `--mc-density`, set numeric fonts with `--mc-font-numeric`, or pass a `colors` array to categorical
charts. See the [Theming guide](https://microcharts.dev/docs/theming).

## The catalog

The catalog includes **106 chart types**: 34 core, 26 decision, 23 expressive, and 23 frontier. Prop names keep the same
meaning across the library (`domain`, `color`, `title`, `summary`, `label`, `format`).

**[Browse all 106 charts in the live gallery](https://microcharts.dev/docs/charts)**

> **Intentionally excluded:** pie, needle-gauge/speedometer, battery, waffle, and violin. Each fails at micro scale or
> on the honest-encoding bar. Use `SegmentedBar` for pie, `Bullet` for gauges, `IconArray` for waffle, `Progress` for
> battery, and `MicroBox` for violin.

## Made for models

The docs site publishes machine-readable endpoints alongside every human page:

| Surface                                                                                         | What it serves                                                     |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [`/llms.txt`](https://microcharts.dev/llms.txt)                                                 | Curated map of the catalog, guides, and quickstart                 |
| [`/llms-full.txt`](https://microcharts.dev/llms-full.txt)                                       | Complete generated documentation corpus                            |
| [`/catalog.json`](https://microcharts.dev/catalog.json)                                         | Every chart's name, import path, props, and data shape             |
| [`/openapi.json`](https://microcharts.dev/openapi.json)                                         | OpenAPI schema derived from the chart registry                     |
| [`/api/charts.json`](https://microcharts.dev/api/charts.json)                                   | Registry index and per-chart specs at `/api/charts/<slug>.json`    |
| [`/.well-known/mcp/server-card.json`](https://microcharts.dev/.well-known/mcp/server-card.json) | MCP discovery card matching `packages/mcp/server.json`             |
| `Accept: text/markdown`                                                                         | Markdown twin for every docs, chart, collection, and example route |

Docs are also indexed on [Context7](https://context7.com/ganapativs/microcharts).

## The MCP server

[`@microcharts/mcp`](https://www.npmjs.com/package/@microcharts/mcp) runs locally over stdio so an assistant can call
the library directly. It exposes three tools: `find_microchart` to pick a chart type, `get_microchart` for exact props
and a sample payload, and `render_microchart` to return a valid standalone SVG with pruned CSS and generated alt text.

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

It works in Claude Desktop, Claude Code, Cursor, and VS Code with no account or API key. The same tools ship on
`@microcharts/mcp/ai-sdk` for the Vercel AI SDK. See [microcharts.dev/docs/mcp](https://microcharts.dev/docs/mcp), the
official MCP Registry entry `io.github.ganapativs/microcharts`, and the
[Glama listing](https://glama.ai/mcp/servers/ganapativs/microcharts).

## Compatibility

React **18 and 19**. ESM-only, per-component subpath exports, types-first export conditions. Static charts render in any
RSC or SSR environment with no client runtime.

`sideEffects` is a two-entry allowlist (`**/*.css` and `./dist/shared/motion-engine.js`) so bundlers keep the stylesheet
and opt-in motion engine while tree-shaking everything else.

## Contributing

```bash
pnpm install
pnpm check     # typecheck + lint + format + test + knip
pnpm size      # gzip budgets (needs a build first)
pnpm build
```

Bug fixes and improvements to existing charts are the easiest changes to merge. New props and chart types start as an
issue because the catalog already covers 106 types. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the policy, CI gates,
and bug report checklist.

## License

[MIT](./LICENSE) © [Ganapati V S](https://meetguns.com)
