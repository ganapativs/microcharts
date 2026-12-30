"use client";
import { useState, type ReactNode } from "react";
import { Sparkline } from "@microcharts/react/sparkline";
import { SparkBar } from "@microcharts/react/sparkbar";
import { Bullet } from "@microcharts/react/bullet";
import { ProgressRing } from "@microcharts/react/progress-ring";
import { Delta } from "@microcharts/react/delta";

/**
 * Interactive inline-seat guide for `/docs/inline-charts`.
 * Compares `seat: "floor"` (marks anchored on the text baseline) vs
 * `seat: "center"` (symmetric marks centered on the cap band) vs inline HTML
 * (`Delta`), with a toggleable baseline / cap-height hairline overlay so
 * engineers can inspect `.mc-inline` seating math directly.
 */
function SampleLine({ guide, children }: { guide: boolean; children: ReactNode }) {
  return (
    <span className="relative inline-block text-[1.05rem] leading-[1.9] text-fd-foreground">
      {guide && (
        <>
          {/* Text baseline guide */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-[0.46em] border-b border-dashed border-fd-primary/65"
          />
          {/* Cap-height guide (~0.72em above baseline) */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-[1.18em] border-b border-dotted border-fd-muted-foreground/55"
          />
        </>
      )}
      {children}
    </span>
  );
}

export function InlineSeatDemo() {
  const [guide, setGuide] = useState(true);

  return (
    <div className="panel not-prose my-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
        <span className="mono-label">Inline seat · .mc-inline</span>
        <button
          type="button"
          aria-pressed={guide}
          data-active={guide}
          onClick={() => setGuide((v) => !v)}
          className="cta-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium"
        >
          {guide ? "Hide baseline guides" : "Show baseline guides"}
        </button>
      </div>

      <div className="divide-y divide-hairline">
        <div className="grid gap-2 px-4 py-3.5 sm:grid-cols-[9.5rem_1fr] sm:items-center">
          <div>
            <div className="font-mono text-xs font-medium text-fd-foreground">
              seat: &quot;floor&quot;
            </div>
            <div className="mono-label mt-0.5 opacity-65">sits on baseline</div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <SampleLine guide={guide}>
              Revenue{" "}
              <span className="mc-inline">
                <SparkBar data={[3, 5, 4, 8, 6, 9]} width={44} height={15} summary={false} />
              </span>{" "}
              climbed
            </SampleLine>
            <SampleLine guide={guide}>
              Latency{" "}
              <span className="mc-inline">
                <Sparkline
                  data={[48, 45, 44, 40, 38, 36, 33, 31]}
                  width={54}
                  height={15}
                  dots="none"
                  summary={false}
                />
              </span>{" "}
              dropped
            </SampleLine>
          </div>
        </div>

        <div className="grid gap-2 px-4 py-3.5 sm:grid-cols-[9.5rem_1fr] sm:items-center">
          <div>
            <div className="font-mono text-xs font-medium text-fd-foreground">
              seat: &quot;center&quot;
            </div>
            <div className="mono-label mt-0.5 opacity-65">centers on cap band</div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <SampleLine guide={guide}>
              Win/loss{" "}
              <span className="mc-inline">
                <SparkBar data={[4, -2, 6, -3, 5, 2]} width={44} height={15} summary={false} />
              </span>{" "}
              mixed
            </SampleLine>
            <SampleLine guide={guide}>
              Quota{" "}
              <span className="mc-inline">
                <Bullet
                  value={76}
                  target={80}
                  bands={[50, 90]}
                  width={56}
                  height={12}
                  summary={false}
                />
              </span>{" "}
              close
            </SampleLine>
            <SampleLine guide={guide}>
              Sync{" "}
              <span className="mc-inline">
                <ProgressRing value={0.78} size={15} summary={false} />
              </span>{" "}
              active
            </SampleLine>
          </div>
        </div>

        <div className="grid gap-2 px-4 py-3.5 sm:grid-cols-[9.5rem_1fr] sm:items-center">
          <div>
            <div className="font-mono text-xs font-medium text-fd-foreground">inline HTML</div>
            <div className="mono-label mt-0.5 opacity-65">owns its baseline</div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <SampleLine guide={guide}>
              Conversion <Delta value={0.142} summary={false} /> week over week (no{" "}
              <code className="font-mono text-[0.82em]">.mc-inline</code> wrapper)
            </SampleLine>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-hairline px-4 py-2 font-mono text-[0.62rem] text-fd-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block w-4 border-b border-dashed border-fd-primary/70"
          />
          text baseline
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block w-4 border-b border-dotted border-fd-muted-foreground/65"
          />
          cap height
        </span>
      </div>
    </div>
  );
}
