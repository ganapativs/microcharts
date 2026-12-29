/**
 * Pure Markdown mirror builders shared by `page-mirrors.ts` (Next.js) and
 * `scripts/gen-md.ts` (Node native TS). Zero JSON imports or `@/` aliases so
 * both runtimes emit byte-identical output for `/charts/<collection>.md` and
 * `/examples/<slug>.md`.
 */
import type { CollectionCopy } from "./collections-meta.ts";
import type { ShowcaseApp } from "./showcase.ts";
import { SITE, abs } from "./site.ts";

export interface ChartSummaryRow {
  slug: string;
  name: string;
  tagline: string;
  collection: string;
}

/** The block every twin ends with: where to go for the machine-readable set. */
export function machineSurfacesBlock(total: number): string {
  return [
    "## Machine-readable surfaces",
    "",
    `- [${abs("/llms.txt")}](${abs("/llms.txt")}) — index of this site, written for agents.`,
    `- [${abs("/llms-full.txt")}](${abs("/llms-full.txt")}) — every documentation page as one file.`,
    `- [${abs("/catalog.json")}](${abs("/catalog.json")}) — all ${total} chart types with props and data shapes.`,
    `- [${abs("/api/charts.json")}](${abs("/api/charts.json")}) — the same catalog as an index, one chart per fetch.`,
    `- [${abs("/openapi.json")}](${abs("/openapi.json")}) — OpenAPI 3.1 description of every endpoint here.`,
    `- [${abs("/agent-setup.md")}](${abs("/agent-setup.md")}) — paste-and-run setup prompt for a coding agent.`,
    "",
    "Any page on this site answers `Accept: text/markdown` with its Markdown twin, and every twin is also fetchable by adding `.md` to the URL.",
  ].join("\n");
}

/** `/charts/<collection>` — one shelf of the catalog. */
export function renderCollectionMarkdown(
  hub: Pick<CollectionCopy, "key" | "label" | "title" | "intro" | "goodFor" | "notFor">,
  charts: readonly ChartSummaryRow[],
  total: number,
): string {
  const rows = charts
    .map((c) => `- [${c.name}](${abs(`/docs/charts/${c.slug}.md`)}) — ${c.tagline}`)
    .join("\n");

  return `# ${hub.title} (${abs(`/charts/${hub.key}`)})

${hub.intro}

- **Good for:** ${hub.goodFor}
- **Not for:** ${hub.notFor}
- **Catalog:** [All ${total} chart types](${abs("/charts.md")})

## ${hub.label} charts (${charts.length})

${rows}

${machineSurfacesBlock(total)}
`;
}

/** `/examples/<slug>` — one deployed example app and every chart it imports. */
export function renderExampleMarkdown(
  app: ShowcaseApp,
  chartsBySlug: ReadonlyMap<string, ChartSummaryRow>,
  total: number,
): string {
  const rows = app.charts
    .map((slug) => chartsBySlug.get(slug))
    .filter((c): c is ChartSummaryRow => c !== undefined)
    .map((c) => `- [${c.name}](${abs(`/docs/charts/${c.slug}.md`)}) — ${c.tagline}`)
    .join("\n");

  return `# ${app.name} (${abs(`/examples/${app.slug}`)})

> ${app.blurb}

${app.story}

- **Live app:** [${app.host}](${app.url})
- **Focus:** ${app.tag}
- **Charts used:** ${app.charts.length} of ${total} chart types in \`${SITE.pkg}\`
- **All examples:** [${abs("/examples.md")}](${abs("/examples.md")})

## Charts ${app.name} imports

${rows}

${machineSurfacesBlock(total)}
`;
}
