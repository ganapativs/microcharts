"use client";
import { useRef, useState } from "react";
import { Sparkline } from "@microcharts/react/sparkline/interactive";
import { A11yPane } from "./a11y-pane";

type SummaryMode = "auto" | "custom" | "false";

const SERIES = [3, 5, 4, 8, 6, 9];
const CUSTOM_SUMMARY = "Revenue per week, Q3 — up 200% from 3 to 9.";

/**
 * Live accessibility inspector promoted onto `/docs/accessibility`.
 * Pairs a real interactive `<Sparkline>` + `summary` mode switch directly with
 * `<A11yPane>` so readers can inspect the live accessible name, ARIA wiring,
 * polite live-region announcements, and Web Speech output without digging into
 * a chart-page drawer.
 */
export function A11yInspector() {
  const [summaryMode, setSummaryMode] = useState<SummaryMode>("auto");
  const stageRef = useRef<HTMLDivElement>(null);

  const summaryProp =
    summaryMode === "auto" ? undefined : summaryMode === "custom" ? CUSTOM_SUMMARY : false;

  return (
    <div className="panel not-prose my-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
        <span className="mono-label">Live accessibility inspector</span>
        <div role="radiogroup" aria-label="Summary prop" className="seg">
          {(
            [
              ["auto", "auto"],
              ["custom", "custom"],
              ["false", "summary={false}"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={summaryMode === id}
              data-active={summaryMode === id}
              onClick={() => setSummaryMode(id)}
              className="seg-opt"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={stageRef}
        className="grid-paper flex h-32 items-center justify-center border-b border-hairline px-6"
      >
        <Sparkline
          key={summaryMode}
          data={SERIES}
          width={220}
          height={48}
          dots="minmax"
          title={summaryMode === "false" ? undefined : "Weekly revenue"}
          summary={summaryProp}
        />
      </div>

      <A11yPane
        chartRef={stageRef}
        probeKey={summaryMode}
        interactive
        announce="rove"
        hint="Hover or focus the Sparkline and press ← / → to see each point announced."
      />
    </div>
  );
}
