import type { MDXComponents } from "mdx/types";
import { getMDXComponents } from "@/components/mdx";
import { scopedLiveChartTags } from "@/components/mdx-chart-tags-live";
import { Usage } from "@/components/charts/usage";
import { PropTable } from "@/components/charts/prop-table";
import { InteractionNote } from "@/components/charts/interaction-note";
import { ChartChooser } from "@/components/charts/chooser";
// Server wrappers: each reads its chart's static module from the server-only
// registry (build-time cost, zero client bytes) and renders the section at its
// final size before the lazy live module lands — the client islands they mount
// stay deferred via next/dynamic inside sections-server. They pull the full
// registry, so they belong ONLY to the chart route.
import { FourContexts, Playground, Sizing } from "@/components/charts/sections-server";
import type { getGuideMDXComponents } from "@/components/mdx-guide";

/**
 * The MDX map for the **chart route** (`/docs/charts` + every chart page).
 * When `chartSlug` + `chartName` are passed, only that page's own chart tag
 * upgrades to its `/interactive` twin via the per-chart lazy loader, instead
 * of eagerly bundling all 106 interactive entries on every chart route.
 */
export function getChartMDXComponents(
  components?: MDXComponents,
  scope?: { slug: string; name: string },
) {
  const base = getMDXComponents();
  const live = scope ? scopedLiveChartTags(scope.slug, scope.name, base) : {};
  return {
    ...base,
    ...live,
    Sizing,
    Usage,
    PropTable,
    InteractionNote,
    ChartChooser,
    Playground,
    FourContexts,
    ...components,
  } satisfies MDXComponents;
}

// The global MDX component type is the superset (chart + guide maps), so
// authoring any `.mdx` under content/docs type-checks against every tag.
declare global {
  type MDXProvidedComponents = ReturnType<typeof getChartMDXComponents> &
    ReturnType<typeof getGuideMDXComponents>;
}
