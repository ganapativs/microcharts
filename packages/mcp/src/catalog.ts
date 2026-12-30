import rawCatalog from "./catalog.generated.json";
import type { Catalog, CatalogData, ChartEntry } from "./types";
import { LIBRARY_VERSION } from "./version";

export { LIBRARY_VERSION };

// The committed snapshot carries chart data only; the library stamp is injected
// at build time so a version bump never leaves this file stale (see version.ts).
export const catalog: Catalog = { library: LIBRARY_VERSION, ...(rawCatalog as CatalogData) };

export const CHARTS: ChartEntry[] = catalog.charts;

const bySlug = new Map(CHARTS.map((c) => [c.slug, c] as const));
const byFlat = new Map(CHARTS.map((c) => [c.slug.replace(/-/g, ""), c] as const));

/** Normalize arbitrary chart name/slug input (`"Sparkline"`, `"dot_plot"`, `" MicroBox "`) → kebab-case. */
export function toKebab(raw: string): string {
  return raw
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[\s_/]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Look up a chart by slug — accepts exact kebab-case (`"dot-plot"`) as well as
 * common LLM normalizations (`"DotPlot"`, `"dot_plot"`, `" sparkline "`, `"SparkBar"`).
 */
export function getEntry(slug: string): ChartEntry | undefined {
  const direct = bySlug.get(slug);
  if (direct) return direct;
  const kebab = toKebab(slug);
  if (!kebab) return undefined;
  return bySlug.get(kebab) ?? byFlat.get(kebab.replace(/-/g, ""));
}

export const STABLE_CHARTS = CHARTS.filter((c) => c.status === "stable");
