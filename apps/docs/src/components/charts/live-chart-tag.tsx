"use client";
import type { ComponentType, ReactNode } from "react";
import { useChartModule } from "@/lib/charts/use-chart-module";

/**
 * Renders the server-rendered static chart (`fallback`) on first paint, then
 * swaps in that chart's `/interactive` twin once `useChartModule(slug)`
 * resolves — sharing the single lazy per-chart chunk already loaded by
 * `Playground`, `FourContexts`, and `EntryDemoDual` on `/docs/charts/<slug>`.
 *
 * Keeping `/interactive` resolution inside this client leaf means the server
 * route (`/docs/charts/[slug]`) imports zero `/interactive` entries directly,
 * eliminating the ~183 kB gz all-106-charts eager bundle from every chart page.
 */
export function LiveChartTag({
  slug,
  props,
  fallback,
}: {
  slug: string;
  props: Record<string, unknown>;
  fallback: ReactNode;
}) {
  const mod = useChartModule(slug);
  const Live = mod?.ChartLive as ComponentType<Record<string, unknown>> | undefined;
  if (!Live) return <>{fallback}</>;
  return <Live {...props} />;
}
