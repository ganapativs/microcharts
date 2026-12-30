"use client";
import { useEffect, useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import "@microcharts/react/motion";
import { Sparkline } from "@microcharts/react/sparkline/interactive";
import { SparkBar } from "@microcharts/react/sparkbar/interactive";
import { ProgressRing } from "@microcharts/react/progress-ring/interactive";
import { HeatStrip } from "@microcharts/react/heat-strip/interactive";

/**
 * Interactive motion showcase for `/docs/motion`.
 *
 * Initial mount renders statically (`take === 0` → `animate={false}`), keeping
 * first paint immediate and unhidden (`first-paint.test.ts`). Clicking "Replay
 * entrance" remounts the four archetypes with `animate={true}` so the reader
 * can compare draw, staggered rise, radial unwind, and cell reveal side by
 * side. Clicking "Update data" swaps series in place without remounting so
 * rect/arc marks glide over CSS while path marks swap cleanly.
 */

const SPARK_SETS = [
  [18, 24, 21, 31, 29, 42, 39, 51],
  [44, 38, 41, 33, 28, 35, 31, 24],
  [12, 16, 25, 22, 36, 48, 45, 58],
] as const;

const BAR_SETS = [
  [4, 8, 6, 11, 9, 14, 12, 10],
  [11, 6, 9, 5, 13, 8, 7, 15],
  [7, 12, 10, 8, 6, 11, 14, 9],
] as const;

const RING_SETS = [0.76, 0.42, 0.91] as const;

const HEAT_SETS = [
  [2, 5, 4, 9, 14, 11, 7, 16, 12, 6, 3, 8],
  [9, 12, 15, 7, 4, 2, 6, 10, 14, 11, 9, 5],
  [3, 4, 6, 8, 10, 13, 16, 14, 9, 7, 12, 15],
] as const;

export function MotionShowcase() {
  const [take, setTake] = useState(0);
  const [step, setStep] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const shouldAnimate = take > 0;
  const sparkData = [...SPARK_SETS[step % SPARK_SETS.length]!];
  const barData = [...BAR_SETS[step % BAR_SETS.length]!];
  const ringValue = RING_SETS[step % RING_SETS.length]!;
  const heatData = [...HEAT_SETS[step % HEAT_SETS.length]!];

  return (
    <div className="panel not-prose my-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTake((t) => t + 1)}
            className="cta-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <Play className="size-3.5" aria-hidden />
            Replay entrance
          </button>
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1) % SPARK_SETS.length)}
            className="cta-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <RefreshCw className="size-3.5" aria-hidden />
            Update data (glide)
          </button>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="rounded border border-hairline px-1.5 py-0.5 font-mono text-[0.58rem] uppercase tracking-wider text-fd-muted-foreground"
        >
          prefers-reduced-motion:{" "}
          <span className={reduced ? "text-fd-primary" : "text-fd-foreground"}>
            {reduced ? "reduce" : "no-preference"}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-px bg-hairline sm:grid-cols-2">
        <figure className="m-0 flex flex-col bg-fd-card">
          <figcaption className="flex items-center justify-between border-b border-hairline px-4 py-2">
            <span className="font-mono text-xs font-medium text-fd-foreground">Sparkline</span>
            <span className="mono-label opacity-70">draw · path swaps on update</span>
          </figcaption>
          <div className="grid-paper flex h-28 items-center justify-center px-5">
            <Sparkline
              key={`spark-${take}`}
              data={sparkData}
              width={200}
              height={44}
              curve="smooth"
              dots="minmax"
              animate={shouldAnimate}
              title="Sparkline entrance demo"
            />
          </div>
        </figure>

        <figure className="m-0 flex flex-col bg-fd-card">
          <figcaption className="flex items-center justify-between border-b border-hairline px-4 py-2">
            <span className="font-mono text-xs font-medium text-fd-foreground">SparkBar</span>
            <span className="mono-label opacity-70">staggered rise · bars glide</span>
          </figcaption>
          <div className="grid-paper flex h-28 items-center justify-center px-5">
            <SparkBar
              key={`bar-${take}`}
              data={barData}
              width={200}
              height={44}
              animate={shouldAnimate}
              title="SparkBar entrance demo"
            />
          </div>
        </figure>

        <figure className="m-0 flex flex-col bg-fd-card">
          <figcaption className="flex items-center justify-between border-b border-hairline px-4 py-2">
            <span className="font-mono text-xs font-medium text-fd-foreground">ProgressRing</span>
            <span className="mono-label opacity-70">radial unwind · arc glides</span>
          </figcaption>
          <div className="grid-paper flex h-28 items-center justify-center px-5">
            <ProgressRing
              key={`ring-${take}`}
              value={ringValue}
              size={52}
              label="percent"
              animate={shouldAnimate}
              title="ProgressRing entrance demo"
            />
          </div>
        </figure>

        <figure className="m-0 flex flex-col bg-fd-card">
          <figcaption className="flex items-center justify-between border-b border-hairline px-4 py-2">
            <span className="font-mono text-xs font-medium text-fd-foreground">HeatStrip</span>
            <span className="mono-label opacity-70">cell reveal · fills glide</span>
          </figcaption>
          <div className="grid-paper flex h-28 items-center justify-center px-5">
            <HeatStrip
              key={`heat-${take}`}
              data={heatData}
              width={200}
              height={28}
              animate={shouldAnimate}
              title="HeatStrip entrance demo"
            />
          </div>
        </figure>
      </div>

      <p className="border-t border-hairline px-4 py-2.5 text-[0.74rem] leading-snug text-fd-muted-foreground">
        First paint renders at rest. Click{" "}
        <strong className="font-medium text-fd-foreground">Replay entrance</strong> to remount with{" "}
        <code className="font-mono text-[0.7rem]">animate</code>, or{" "}
        <strong className="font-medium text-fd-foreground">Update data</strong> to push a new series
        into the mounted charts.
      </p>
    </div>
  );
}
