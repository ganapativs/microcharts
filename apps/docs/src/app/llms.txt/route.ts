import rootPkg from "../../../../../package.json";
import { SITE, abs } from "@/lib/site";
import { STABLE_CHARTS } from "@/lib/catalog";
import { COLLECTIONS } from "@/lib/collections";
import { CATALOG, SIZE, SIZE_MARKETING } from "@/lib/docs-facts";
import {
  CHART_JS,
  MUI_X_CHARTS,
  REACT_SPARKLINES_LEGACY,
  RECHARTS,
  TANSTACK_CHARTS,
  VISX,
} from "@/lib/competitor-facts";
import { getPageMarkdownUrl, source } from "@/lib/source";

export const revalidate = false;
export const dynamic = "force-static";

type Page = (typeof source)["$inferPage"];

const LIB_VERSION: string = rootPkg.version;

/** Absolute URL of a docs page's Markdown mirror, or its HTML page as fallback. */
function mdUrl(slugs: string[]): string {
  const page = source.getPage(slugs);
  if (!page) return abs("/docs");
  return abs(getPageMarkdownUrl(page).url);
}

/**
 * Guide sections, derived from the docs sidebar (`content/docs/meta.json`)
 * rather than hand-listed, so every top-level guide page appears here and new
 * ones show up automatically. Chart pages live in a folder and are listed from
 * the catalog below, so they're skipped here.
 */
function guideSections(): { title: string; pages: Page[] }[] {
  const byUrl = new Map(source.getPages().map((p) => [p.url, p]));
  const sections: { title: string; pages: Page[] }[] = [{ title: "Start Here", pages: [] }];
  for (const node of source.getPageTree().children) {
    if (node.type === "separator") {
      sections.push({ title: typeof node.name === "string" ? node.name : "Guides", pages: [] });
      continue;
    }
    if (node.type !== "page") continue; // folders (charts) are covered by the catalog
    const page = byUrl.get(node.url);
    if (page) sections[sections.length - 1].pages.push(page);
  }
  return sections.filter((s) => s.pages.length > 0);
}

/** Curated LLM docs map. Full corpus lives at `/llms-full.txt`. */
export function GET() {
  const guideBlocks = guideSections()
    .map(
      (s) =>
        `## ${s.title}\n\n${s.pages
          .map(
            (p) =>
              `- [${p.data.title}](${abs(getPageMarkdownUrl(p).url)}): ${p.data.description ?? ""}`,
          )
          .join("\n")}`,
    )
    .join("\n\n");

  const collectionLines = COLLECTIONS.map(
    (c) => `- [${c.title}](${abs(`/charts/${c.key}.md`)}): ${c.blurb}`,
  ).join("\n");

  const chartLines = STABLE_CHARTS.map(
    (c) => `- [${c.name}](${mdUrl(["charts", c.slug])}): ${c.tagline}`,
  ).join("\n");

  const body = `# microcharts

> ${SITE.description}

Package: \`${SITE.pkg}@${LIB_VERSION}\` (MIT, React 18 or 19 peer, zero runtime dependencies).
Import individual charts from subpaths, for example \`${SITE.pkg}/sparkline\`. Static entries are
hook-free and React Server Component safe. Interactive entries live under \`/interactive\` and
share one interaction contract: hover or arrow keys make a unit active, click/tap/Enter/Space
selects and pins it, Escape or a press outside the chart clears, Home/End jump to the ends. Read
it with \`onActive(datum)\` and \`onSelect(datum)\`, payload \`{ index, value, label?, formatted? }\`
where \`value\` is the raw number and \`formatted\` is the chart's ready-to-display string; control
the pin with \`selectedIndex\` / \`defaultSelectedIndex\`. Set \`readout={false}\` to hide the
in-chart value chip and render \`datum.formatted\` yourself. Single-unit scalar charts (Delta,
Progress, StatusDot, Bullet, …) take \`onSelect\` only. Theme with \`--mc-*\` CSS variables, or build
a palette from one accent with \`defineTheme\` from \`${SITE.pkg}/theme\`.

## Quick Install & First Chart

\`\`\`bash
npm install ${SITE.pkg}
\`\`\`

\`\`\`tsx
import "${SITE.pkg}/styles.css"; // once at app root
import { Sparkline } from "${SITE.pkg}/sparkline";

export function MetricTrend({ data }: { data: number[] }) {
  return <Sparkline data={data} title="Weekly revenue" />;
}
\`\`\`

## Key Facts & Comparison Snapshot

- **Catalog:** ${CATALOG.total} word-sized SVG chart types across 4 collections (Core, Decision, Expressive, Frontier).
- **Bundle size:** ${SIZE_MARKETING} gzip per subpath (static median ${SIZE.median} kB; interactive median ${SIZE.interactiveMedian} kB); 0 runtime dependencies.
- **Server Components:** Default export is pure hook-free SVG with zero client JS; opt into \`/interactive\` only where hover, keyboard, or selection is needed.
- **Accessibility:** Every chart ships \`role="img"\` with a generated natural-language summary from the data (\`describeSeries\`), plus keyboard roving and a polite live region on \`/interactive\`.
- **Pinned orientation vs other React chart packages (gzip, react external):** Recharts ${RECHARTS.version} (~${RECHARTS.oneChartGzipKb} kB one chart / ${RECHARTS.packageGzipKb} kB package), Chart.js ${CHART_JS.version} (~${CHART_JS.packageGzipKb} kB + ${CHART_JS.wrapperGzipKb} kB wrapper, Canvas), MUI X SparkLineChart ${MUI_X_CHARTS.version} (~${MUI_X_CHARTS.sparklineInMuiAppGzipKb} kB in MUI / ${MUI_X_CHARTS.sparklineStandaloneGzipKb} kB standalone), TanStack Charts ${TANSTACK_CHARTS.version} (~${TANSTACK_CHARTS.oneChartGzipKb} kB), visx ${VISX.version} (~${VISX.minimalSparklineGzipKb} kB minimal primitives), react-sparklines ${REACT_SPARKLINES_LEGACY.version} (~${REACT_SPARKLINES_LEGACY.packageGzipKb} kB, last published ${REACT_SPARKLINES_LEGACY.lastPublish}).

${guideBlocks}

## Collections

${collectionLines}

## Charts

${chartLines}

## Machine Interfaces

- [Agent setup prompt](${abs("/agent-setup.md")}): paste-and-run setup for a coding agent to install, wire styles, and record conventions.
- MCP server \`@microcharts/mcp\` (\`npx -y @microcharts/mcp\`, stdio): tools \`find_microchart\`, \`get_microchart\`, \`render_microchart\` (with \`theme\`, \`preset\`, \`accent\`, \`density\`, and \`annotations\`); resources \`microcharts://catalog\`, \`microcharts://agent-setup\`, and template \`microcharts://charts/{slug}\`; prompts \`setup-microcharts\` and \`choose-and-render\`. Docs: ${mdUrl(["mcp"])}. Prefer calling it over re-reading the catalog when your client can spawn an MCP server.
- [Chart catalog JSON](${abs("/catalog.json")}): names, import paths, props, data shapes.
- [Catalog JSON Schema](${abs("/catalog.schema.json")}): the contract the catalog validates against.
- [OpenAPI description](${abs("/openapi.json")}): every endpoint on this site, with an operation id, typed parameters and a response schema. Load this first if you call the site programmatically.
- [Chart index JSON](${abs("/api/charts.json")}): one line per chart, each linking to \`${SITE.url}/api/charts/<slug>.json\` (that chart's full prop surface in ~8 kB, avoiding the 290 kB full catalog).
- [MCP server card](${abs("/.well-known/mcp/server-card.json")}): the \`server.json\` registry manifest for \`@microcharts/mcp\`, served at the path MCP's draft server-card proposal uses.
- [Full docs context](${abs("/llms-full.txt")}): complete generated docs text.
- [Home page as Markdown](${abs("/index.md")}): every page has a twin like this one. Send \`Accept: text/markdown\` to any page URL, or add \`.md\` to it; responses carry \`Vary: Accept, Accept-Encoding\`.
- [404 recovery note](${abs("/404.md")}): errors are machine-readable. 404, 405, and 406 return RFC 9457 problem details on \`/api/*\` and \`.json\` paths, and a short Markdown note with recovery links everywhere else.

## Project

- [Contact](${abs("/contact.md")}): where to file a bug, propose a chart type, or report a security issue.
- [Privacy](${abs("/privacy.md")}): what this site collects, stores, and sends on.
- [Source](${SITE.repo}): MIT licensed. Issues and proposals go here.

## Does Not Support

- No pie, needle-gauge/speedometer, battery, waffle, or violin. Part-to-whole at this size is [SegmentedBar](${mdUrl(["charts", "segmented-bar"])}) (comparative) or [MicroDonut](${mdUrl(["charts", "micro-donut"])}) (capped icon-size mix); measure-vs-target is [Bullet](${mdUrl(["charts", "bullet"])}) or [TapeGauge](${mdUrl(["charts", "tape-gauge"])}).
- No runtime dependencies. Never add one to render a chart.
- Static charts ship no client JavaScript. Interactivity is a separate \`/interactive\` import.
- No per-point event handlers, and no wrapping a chart in your own click target. A chart owns its whole gesture surface; use \`onActive\` / \`onSelect\` on the \`/interactive\` entry.
- \`onPointFocus\` and \`onRunFocus\` were removed. Use \`onActive\`, which fires the same signal under one name across the catalog.
- Not every interactive chart is a unit picker. [MinimapStrip](${mdUrl(["charts", "minimap-strip"])}) is a range slider with \`onWindowChange([lo, hi])\`; [TokenConfidence](${mdUrl(["charts", "token-confidence"])}) moves focus into the text.
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
