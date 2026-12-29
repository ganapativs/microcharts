# microcharts examples

Seven standalone apps that install `@microcharts/react` from npm and wire it up using the
[quickstart agent prompt](https://microcharts.dev/docs/quickstart). Together they work as a manual visual harness:
before shipping a release, bump the dependency to the target version (or RC), reinstall, run all seven, and inspect
rendering, theming, interactivity, and static RSC output directly.

Across the seven apps, every one of the 106 chart types renders inside a real product layout instead of a gallery grid,
so layout or API regressions show up here.

These apps are excluded from CI and from the pnpm workspace (`pnpm-workspace.yaml` only includes `.`, `apps/*`, and
`fixtures/*`). Each app keeps its own `package.json` and `node_modules`, with lockfiles gitignored so installs stay
local. Public deploys carry `noindex` (see [DEPLOY.md](DEPLOY.md)) so search indexing and `llms.txt` stay on the docs
site.

## The apps

| #   | App                    | Stack                 | Port | What it tests                                                                                                                   |
| --- | ---------------------- | --------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **pulse-analytics**    | Next.js 16 App Router | 4001 | Product analytics, interactive on every route, with `/live` as the streaming ops view                                           |
| 2   | **ledger-finance**     | Vite + React 19       | 4002 | Interactive hover/keyboard, `animate`, dark preset, OHLC candlesticks                                                           |
| 3   | **vitals-health**      | Vite + React 19       | 4003 | Categorical `colors[]`, progress rings, macro donut, sleep hypnogram, inline stats                                              |
| 4   | **shipyard-devops**    | Vite + React 19       | 4004 | Mono preset, status semantics, bullet, error-budget, burn-chart, dense tables                                                   |
| 5   | **dispatch-editorial** | Vite + React 19       | 4005 | Editorial preset, static inline marks, interactive figures, `--mc-font` serif fallback, annotations                             |
| 6   | **atlas-realestate**   | Vite + React 19       | 4006 | Vivid preset, histogram, quadrant-dot, dumbbell, slope, percentile-ladder, dense tables                                         |
| 7   | **cortex-ai**          | Vite + React 19       | 4007 | LLM eval and observability: token-confidence, calibration-strip, confusion-grid, rubric-strip, trace-fold, waveform, star-spoke |

Between them, the apps cover all 106 chart types, static and interactive entries, all six theme presets (`modern`,
`editorial`, `mono`, `vivid`, `print`, `eink`) plus dark mode, categorical palettes, inline text and table placement,
annotations (`Threshold`, `Marker`, `TargetZone`, `Callout`), `animate`, `format` and `domain` scaling, picker callbacks
(`onActive`, `onSelect`, `selectedIndex`), `readout={false}` with `datum.formatted`, `SparkGroup`, `defineTheme` with
`MicroProvider`, and responsive reflow at 375, 768, and 1280 px. Every app supports light and dark themes.

## Feature matrix

| Surface                         | pulse                        | ledger | vitals  | shipyard | dispatch             | atlas     | cortex |
| ------------------------------- | ---------------------------- | ------ | ------- | -------- | -------------------- | --------- | ------ |
| Interactive + `animate`         | ● all routes                 | ●      | ●       | ●        | ● figures            | ●         | ●      |
| Static (intentional)            |                              |        | △ prose |          | ● prose inline       |           |        |
| `onActive` / `onSelect` / pin   | ●                            | ●      | ●       | ●        | △                    | ●         | ●      |
| `readout={false}` + `formatted` | `/live` KPI wiring           | ●      | ●       | ●        | △                    | ●         | ●      |
| Inline `.mc-inline`             | tables                       | ●      | ●       |          | ●                    |           |        |
| Annotations                     | Threshold+TargetZone+Callout |        |         |          | ●                    |           |        |
| `SparkGroup`                    | engagement                   |        |         |          |                      | compare   |        |
| `defineTheme` / `MicroProvider` |                              | dark   |         | mono     |                      | vivid+ink | cobalt |
| Theme presets                   | modern                       | dark   | modern  | mono     | editorial+print+eink | vivid     | modern |
| Categorical `colors[]`          | ●                            | ●      | ●       |          | ●                    | ●         | ●      |
| `onWindowChange` (minimap)      |                              |        |         | ●        |                      |           |        |

● primary · △ present but not the stress story

## Run

```bash
cd examples/<app>
npm install                                        # resolves @microcharts/react from npm
npm run dev                                        # fixed port (see table above)
```

Or launch any of them from the editor via the `ex-*` entries in `.claude/launch.json`.

To point the suite at a newer release or RC, bump `@microcharts/react` in each app's `package.json` to the target
version and re-run `npm install`.

## Deploy to Cloudflare Pages

All 7 build to static assets (Vite outputs `dist/`, Next `output: "export"` outputs `out/`), so each deploys as its own
Cloudflare Pages project with its own `*.pages.dev` URL. After `npx wrangler login` (or setting `CLOUDFLARE_API_TOKEN`),
run from `examples/`:

```bash
./deploy-cloudflare.sh            # build + deploy all 7
./deploy-cloudflare.sh cortex-ai  # or just one
```

See [DEPLOY.md](DEPLOY.md) for prerequisites, the URL map, and custom-domain notes.

## Endpoints (once servers are up)

- pulse-analytics → http://localhost:4001 (`/`, `/revenue`, `/engagement`, `/experiments`, `/accounts`, `/live`)
- ledger-finance → http://localhost:4002
- vitals-health → http://localhost:4003
- shipyard-devops → http://localhost:4004
- dispatch-editorial → http://localhost:4005
- atlas-realestate → http://localhost:4006
- cortex-ai → http://localhost:4007

Every one of the 106 chart types appears in at least one app.
