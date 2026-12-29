import type { ChartCollection } from "./charts/types.ts";

export type CollectionCopy = {
  key: ChartCollection;
  label: string;
  blurb: string;
  title: string;
  /** Description template with `{count}` placeholder for the shelf size. */
  descriptionTemplate: string;
  intro: string;
  goodFor: string;
  notFor: string;
};

/** Pure collection copy (zero JSON or bundler-alias imports so both Next and Node scripts share it). */
export const COLLECTION_COPY: readonly CollectionCopy[] = [
  {
    key: "core",
    label: "Core",
    blurb: "Everyday charts.",
    title: "Core React microcharts",
    descriptionTemplate:
      "Everyday word-sized React charts — sparklines, bars, bullets, deltas, and the marks you reach for first. {count} core types in @microcharts/react.",
    intro:
      "Core is where you start. Trends, magnitudes, change against a target, and the small comparisons that go in a sentence or a table cell. If you already know the shape of the answer and just need the mark, it is probably in here.",
    goodFor: "Sparklines, bars, bullets, deltas, heat strips, calendars — the common inline jobs.",
    notFor:
      "One-question decision instruments (Decision) or unusual encodings (Expressive / Frontier).",
  },
  {
    key: "decision",
    label: "Decision",
    blurb: "Tuned to one question.",
    title: "Decision React microcharts",
    descriptionTemplate:
      "Word-sized React charts tuned to one decision — budgets, benchmarks, forecasts, A/B, and control. {count} decision types in @microcharts/react.",
    intro:
      "These answer one question and stop: are we on track, above the line, beating the control, out of budget. Reach for one when the mark has to resolve a choice rather than show a shape.",
    goodFor: "Error budgets, burn charts, benchmarks, forecasts, A/B strips, control charts.",
    notFor:
      "General trends without a decision line (Core) or decorative / exploratory forms (Expressive).",
  },
  {
    key: "expressive",
    label: "Expressive",
    blurb: "Unusual, apt encodings.",
    title: "Expressive React microcharts",
    descriptionTemplate:
      "Unusual, apt word-sized encodings for React — when a familiar sparkline is the wrong metaphor. {count} expressive types in @microcharts/react.",
    intro:
      "These use an uncommon shape on purpose, because the encoding fits the story better than a line or a bar would. Same size budget and the same grammar as everything else. Just not the one you reach for first.",
    goodFor: "Metaphors that earn their keep, where the form matches the domain.",
    notFor: "Default KPI trends (Core) or single-question ops instruments (Decision).",
  },
  {
    key: "frontier",
    label: "Frontier",
    blurb: "Newer word-sized forms.",
    title: "Frontier React microcharts",
    descriptionTemplate:
      "Newer word-sized React chart forms — calibration, traces, windows, and marks still earning their place in the catalog. {count} frontier types in @microcharts/react.",
    intro:
      "The newest forms in the catalog. They cleared the same admission bar as everything else and are still proving themselves in real interfaces, which is the only thing separating them from Core.",
    goodFor: "Calibration, trace folds, dual windows, and other recent word-sized instruments.",
    notFor: "If a Core or Decision chart already answers the question, prefer the calmer one.",
  },
] as const;
