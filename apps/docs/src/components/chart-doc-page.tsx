import { getPageImage, getPageMarkdownUrl, source } from "@/lib/source";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { notFound } from "next/navigation";
import { getChartMDXComponents } from "@/components/mdx-charts";
import type { Metadata } from "next";
import { createRelativeLink } from "fumadocs-ui/mdx";
import { gitConfig } from "@/lib/shared";
import { docsMeta } from "@/lib/metadata";
import { abs } from "@/lib/site";
import { breadcrumbJsonLd, jsonLdScript, techArticleJsonLd } from "@/lib/jsonld";
import { docFirstPublished, docLastModified } from "@/lib/doc-dates";
import { ChartSlugProvider } from "@/components/charts/chart-slug-context";
import { RelatedCharts } from "@/components/charts/related-charts";
import { getChart } from "@/lib/charts/entries";
import type { ChartEntry } from "@/lib/charts/types";
import { chartSeoDescription, chartSeoTitle } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { chartSourcePath, chartSourceUrl } from "@/lib/charts/source";
import { getCollection } from "@/lib/collections";
import { Code } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The honest-encoding facts, in the page header. Every chart type documents one
 * primary encoding channel and a precision rating (CLAUDE.md non-negotiable #7)
 * plus the SVG node budget a typical render spends; all three live in the
 * registry, and until now only the channel escaped it (into gallery search text
 * and the relatedness scoring). Same treatment as the `LiveDemo` size meta —
 * `mono-label` keys, muted values, dot-free because the precision rating is
 * often a sentence with its own steer.
 *
 * The shelf comes last, as a link: the registry has always known which
 * collection a chart sits on, and the hub pages that browse those shelves were
 * reachable only from /charts. This is the way back up from any of the 106
 * chart pages, and the way a reader finds the siblings that answer the same
 * class of question.
 */
function EncodingFacts({ entry }: { entry: ChartEntry }) {
  const shelf = getCollection(entry.collection);
  const facts: { key: string; value: ReactNode }[] = [
    { key: "encodes", value: entry.encoding.channel },
    { key: "precision", value: entry.encoding.precision },
    { key: "nodes", value: entry.nodeBudget },
    ...(shelf
      ? [
          {
            key: "collection",
            value: (
              <Link prefetch={false} href={`/charts/${shelf.key}`} className="ulink">
                {shelf.label}
              </Link>
            ),
          },
        ]
      : []),
  ];
  return (
    <dl className="m-0 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[0.82rem] leading-snug text-fd-muted-foreground">
      {facts.map((f) => (
        <div key={f.key} className="flex items-baseline gap-1.5">
          <dt className="mono-label">{f.key}</dt>
          <dd className="m-0">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Link to the chart's folder in the repo — `geometry.ts`, both entries, and the
 * tests, which is what someone asking "how does it do that?" wants. Sits in the
 * page-action row so it is reachable without scrolling a 4-screen reference; the
 * `title` names the path so the destination is not a guess.
 */
function SourceLink({ slug }: { slug: string }) {
  return (
    <a
      href={chartSourceUrl(slug)}
      target="_blank"
      rel="noreferrer noopener"
      title={`${chartSourcePath(slug)} on GitHub`}
      className="docs-action inline-flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs font-medium no-underline [&_svg]:size-3.5 [&_svg]:text-fd-muted-foreground"
    >
      <Code aria-hidden />
      Source
    </a>
  );
}

/**
 * Render a docs page from the **chart route** — the /docs/charts index and every
 * /docs/charts/<slug> page. Byte-for-byte the same machinery as the guide
 * catch-all (`app/docs/[[...slug]]/page.tsx`), only the MDX component map differs
 * (`getChartMDXComponents`, which carries the registry shells). `slug` is the
 * full source slug relative to content/docs, e.g. `["charts"]` or
 * `["charts", "sparkline"]`.
 */
export async function ChartDocPage({ slug }: { slug: string[] }) {
  const page = source.getPage(slug);
  if (!page || page.slugs[0] !== "charts") notFound();

  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownUrl(page).url;
  const url = abs(page.url);
  // Per-chart pages only — LiveDemo variants swap static → interactive via this.
  const chartSlug = page.slugs.length >= 2 ? page.slugs[1] : undefined;
  const entry = chartSlug ? getChart(chartSlug) : undefined;

  const crumbs = [
    { name: "Docs", url: abs("/docs") },
    ...page.slugs.map((_, i) => {
      const p = source.getPage(page.slugs.slice(0, i + 1));
      return { name: p?.data.title ?? page.slugs[i], url: abs(p?.url ?? page.url) };
    }),
  ];

  return (
    <DocsPage
      toc={page.data.toc}
      full={page.data.full}
      breadcrumb={{ includeSeparator: true, includePage: true }}
      // prev/next in sidebar-tree order — 106 chart pages are a reference you
      // page through; without this every hop reopens the sidebar (worst on
      // mobile, where the tree hides behind the hamburger).
      footer={{ enabled: true }}
    >
      <script type="application/ld+json">{jsonLdScript(breadcrumbJsonLd(crumbs))}</script>
      <script type="application/ld+json">
        {jsonLdScript(
          techArticleJsonLd({
            url,
            headline: page.data.title,
            description: page.data.description ?? "",
            datePublished: docFirstPublished(page.path),
            dateModified: docLastModified(page.path),
            image: abs(getPageImage(page).url),
          }),
        )}
      </script>
      <div id="main-content" className="flex flex-1 flex-col gap-4">
        <DocsTitle className="docs-h1">{page.data.title}</DocsTitle>
        <DocsDescription className="mb-0 text-base">{page.data.description}</DocsDescription>
        {entry ? <EncodingFacts entry={entry} /> : null}
        <div className="flex flex-row flex-wrap items-center gap-1.5 border-b border-hairline pb-6">
          {/* Fumadocs actions use docs-action like the rest of the docs chrome. */}
          <MarkdownCopyButton markdownUrl={markdownUrl} className="docs-action" />
          <ViewOptionsPopover
            markdownUrl={markdownUrl}
            githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/apps/docs/content/docs/${page.path}`}
            className="docs-action"
          />
          {/* The chart itself, not this page: the popover's "Open in GitHub"
              points at the .mdx behind the docs. Per-chart pages only. */}
          {chartSlug ? <SourceLink slug={chartSlug} /> : null}
        </div>
        <DocsBody>
          <ChartSlugProvider slug={chartSlug}>
            <MDX
              components={getChartMDXComponents(
                { a: createRelativeLink(source, page) },
                chartSlug && entry ? { slug: chartSlug, name: entry.name } : undefined,
              )}
            />
          </ChartSlugProvider>
        </DocsBody>
        {/* Per-chart pages only — deterministic cross-links (SEO + discovery);
            the index page is the catalog itself. */}
        {chartSlug ? <RelatedCharts slug={chartSlug} /> : null}
      </div>
    </DocsPage>
  );
}

/** Shared metadata builder for chart-route pages. */
export async function chartDocMetadata(slug: string[]): Promise<Metadata> {
  const page = source.getPage(slug);
  if (!page || page.slugs[0] !== "charts") notFound();

  const entry = page.slugs[1] ? getChart(page.slugs[1]) : undefined;
  const title = entry ? chartSeoTitle(entry.name) : page.data.title;
  const description = entry
    ? chartSeoDescription(entry.name, page.data.description ?? "", entry.tagline)
    : (page.data.description ?? "");

  return docsMeta({
    title,
    description,
    path: page.url as `/${string}`,
    image: getPageImage(page).url as `/${string}`,
    /* Non-chart pages fall through to docsMeta's title-derived per-page alt. */
    imageAlt: entry ? `${entry.name} React chart — word-sized SVG from ${SITE.name}` : undefined,
    markdown: getPageMarkdownUrl(page).url as `/${string}`,
    type: "article",
    keywords: entry
      ? [entry.name, "react chart", "sparkline", "microcharts", "svg chart", entry.collection]
      : undefined,
  });
}
