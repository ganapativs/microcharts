import type { MDXComponents } from "mdx/types";
import type { FC } from "react";
import dynamic from "next/dynamic";
import { getMDXComponents } from "@/components/mdx";
import { AnnotationHostShowcase } from "@/components/annotation-hosts";
import { GrammarExplorer, AgentCheatSheet } from "@/components/charts/ai-guide";
import { ProviderWall, SurfaceCards } from "@/components/charts/ai-static";
import { McpClients } from "@/components/ui/mcp-clients";
import { TokenSwatches, PresetDeltas } from "@/components/charts/token-swatches";
import { TokenStudio } from "@/components/charts/token-studio";
import { Snippet } from "@/components/ui/snippet";
import { AgentPromptCopy } from "@/components/ui/agent-prompt-copy";
import { CopyAgentSetup } from "@/components/ui/copy-agent-setup";
import { StackBlitzSandbox } from "@/components/ui/stackblitz-sandbox";
import {
  SizeDistribution,
  SizeTable,
  ScalingTable,
  ThroughputSummary,
  CatalogFacts,
} from "@/components/ui/perf";
import {
  CatalogTotal,
  ChartSize,
  MotionSize,
  SizeMarketing,
  TanstackChartGzip,
  TanstackSvgNodes,
  TanstackVendorGzip,
  VsChartJsTable,
  VsMuiXTable,
  VsReactSparklinesTable,
  VsRechartsTable,
  VsShadcnChartsTable,
  VsTanstackChartsTable,
  VsTremorTable,
  VsVisxTable,
} from "@/components/ui/choose-facts";

// Guide-only interactive islands — kept here instead of `mdx.tsx` so none of
// the 106 `/docs/charts/*` pages ship StreamDemo, TokenStudio, GrammarExplorer,
// SizeDistribution, or StackBlitzSandbox in their route bundle.
const StreamDemo = dynamic(() =>
  import("@/components/charts/stream-demo").then((m) => m.StreamDemo),
) as FC;

const FourContexts = dynamic(() =>
  import("@/components/charts/contexts-guide").then((m) => m.FourContexts),
) as FC<{ slug: string }>;

const MotionShowcase = dynamic(() =>
  import("@/components/charts/motion-showcase").then((m) => m.MotionShowcase),
) as FC;
const A11yInspector = dynamic(() =>
  import("@/components/charts/a11y-inspector").then((m) => m.A11yInspector),
) as FC;
const InlineSeatDemo = dynamic(() =>
  import("@/components/charts/inline-seat-demo").then((m) => m.InlineSeatDemo),
) as FC;

/**
 * MDX map for the **guide route** (the top-level /docs catch-all — every text
 * guide + the /docs landing page). It is the shared guide-safe base plus the
 * narrow registry-free `FourContexts`, guide-only interactive blocks, and
 * craft showcases. It carries NONE of the registry shells (`Sizing`,
 * `ChartChooser`, `Usage`, `PropTable`, `Playground`, full `FourContexts`), so
 * a text guide ships without the 106-chart component graph.
 */
export function getGuideMDXComponents(components?: MDXComponents) {
  return {
    ...getMDXComponents(),
    AnnotationHostShowcase,
    StreamDemo,
    GrammarExplorer,
    AgentCheatSheet,
    TokenSwatches,
    PresetDeltas,
    TokenStudio,
    ProviderWall,
    SurfaceCards,
    McpClients,
    Snippet,
    AgentPromptCopy,
    CopyAgentSetup,
    StackBlitzSandbox,
    SizeDistribution,
    SizeTable,
    ScalingTable,
    ThroughputSummary,
    CatalogFacts,
    CatalogTotal,
    ChartSize,
    MotionSize,
    SizeMarketing,
    VsRechartsTable,
    VsChartJsTable,
    VsReactSparklinesTable,
    VsMuiXTable,
    VsVisxTable,
    VsTanstackChartsTable,
    VsShadcnChartsTable,
    VsTremorTable,
    TanstackChartGzip,
    TanstackVendorGzip,
    TanstackSvgNodes,
    FourContexts,
    MotionShowcase,
    A11yInspector,
    InlineSeatDemo,
    ...components,
  } satisfies MDXComponents;
}
