import type { ComponentType } from "react";
import type { MDXComponents } from "mdx/types";
import { LiveChartTag } from "@/components/charts/live-chart-tag";

/**
 * Build a scoped MDX tag override for one `/docs/charts/<slug>` page.
 *
 * Renders the static RSC chart immediately (`fallback`, zero layout shift) and
 * upgrades in place via `LiveChartTag` + `useChartModule(chartSlug)` so each
 * chart doc page downloads only its own lazy interactive module instead of all
 * 106 interactive entries.
 */
export function scopedLiveChartTags(
  chartSlug: string | undefined,
  chartName: string | undefined,
  base: MDXComponents,
): MDXComponents {
  if (!chartSlug || !chartName) return {};
  const Static = base[chartName] as ComponentType<Record<string, unknown>> | undefined;
  if (!Static) return {};
  const StaticComp: ComponentType<Record<string, unknown>> = Static;
  const slug: string = chartSlug;

  function ScopedLiveChart(props: Record<string, unknown>) {
    const fallback = <StaticComp {...props} />;
    // Defensive: if a future variant passes non-serializable children (e.g.
    // annotations), keep the server-rendered static chart rather than crossing
    // the RSC boundary with unserializable props.
    if (props.children !== undefined) return fallback;
    return <LiveChartTag slug={slug} props={props} fallback={fallback} />;
  }

  return { [chartName]: ScopedLiveChart };
}
