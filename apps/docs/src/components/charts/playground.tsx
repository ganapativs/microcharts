"use client";
import { Component, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronDown, Code2, Link2, Play, RotateCw } from "lucide-react";
import "@microcharts/react/motion"; // enables `animate` (same import consumers use)
import { cn } from "@/lib/cn";
import { A11yPane } from "./a11y-pane";
import {
  SUMMARY_MODES,
  a11yLines,
  a11yProps,
  injectProps,
  type SummaryMode,
} from "./playground-a11y";
import {
  DEFAULT_FIXTURE,
  DEFAULT_LOCALE,
  DEFAULT_THEME,
  FIXTURES,
  FORMATS,
  LOCALES,
  THEMES,
  PLAIN_SERIES,
  applyFixture,
  formatLines,
  formatOption,
  replaceDataLiteral,
  themeAttr,
  wrapTheme,
  type Theme,
} from "./playground-options";
import { decodePlaygroundSearch, encodePlaygroundSearch } from "./playground-url";
// Lazy, one chunk per chart — a static `registry` import here would put all 106
// chart modules (each with its interactive twin) in this route's client bundle.
import { useChartModule } from "@/lib/charts/use-chart-module";
import { PLAYGROUND_CAPS } from "@/lib/charts/playground-caps.generated";
import {
  injectChartProps,
  measurementProps,
  shuffleChartProps,
  chartSeries,
} from "@/lib/charts/inject-chart-props";
import { shuffleBase, shuffleSeries } from "@/lib/charts/jitter";
import { interactionKind } from "@/lib/charts/interaction-note";
import { CodeWithData } from "@/components/ui/code-with-data";
import type { ChartModule, Knob, KnobValue, PlaygroundSpec, SampleData } from "@/lib/charts/types";
import type { PlaygroundSkeleton } from "./playground-skeleton";

const READOUT_DESTINATIONS = ["chart", "panel", "both"] as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="mono-label text-[0.58rem]">{label}</span>
      {children}
    </div>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="seg w-max">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            data-active={value === o}
            onClick={() => onChange(o)}
            className="seg-opt"
          >
            {o}
          </button>
        ))}
      </div>
    </Field>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Field label={label}>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full border transition-colors",
          value ? "border-fd-primary bg-fd-primary/25" : "border-fd-border bg-fd-muted",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 top-1/2 size-4 -translate-y-1/2 rounded-full transition-transform duration-200",
            value ? "translate-x-4 bg-fd-primary" : "translate-x-0 bg-fd-muted-foreground",
          )}
        />
      </button>
    </Field>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <Field label={`${label} · ${value}`}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mc-range h-6 w-32"
      />
    </Field>
  );
}

type Datum = { index: number; value: number | null; label?: string; formatted?: string };
type Ev = { id: number; kind: "active" | "select" | "window"; d: Datum | null };

const showDatum = (d: Datum): string => d.formatted ?? (d.value === null ? "—" : String(d.value));

/** External `readout={false}` HUD — sticky last value; body is pointer-events-none. */
function ReadoutTile({
  active,
  selected,
  events,
  label,
  emptyHint = "hover · rove · click…",
}: {
  active: Datum | null;
  selected: Datum | null;
  events: Ev[];
  label: string;
  emptyHint?: string;
}) {
  const [open, setOpen] = useState(true);
  const last = events.find((e) => e.d)?.d ?? null; // most recent non-clear firing
  const shown = active ?? selected ?? last; // sticky: survives pointer-leave
  // Window drags aren't a pinned unit selection — sticky reading stays `idle`.
  const state = active
    ? "live"
    : selected && label !== "onWindowChange"
      ? "pinned"
      : shown
        ? "idle"
        : "empty";
  const value = shown ? showDatum(shown) : null;
  const kindTag = (k: Ev["kind"]): string =>
    k === "window" ? "win" : k === "select" ? "sel" : "act";

  return (
    <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex w-[11.5rem] flex-col overflow-hidden rounded-lg border border-hairline bg-fd-card/85 text-left shadow-lg backdrop-blur-md sm:w-[13rem]">
      <div className="flex h-7 shrink-0 items-center justify-between gap-1.5 pl-2.5 pr-1.5">
        <span className="mono-label min-w-0 flex-1 truncate leading-none text-[0.5rem]">
          {label}
        </span>
        <div className="flex h-5 shrink-0 items-center gap-1">
          {(open || state === "live" || (state !== "empty" && !open)) && (
            <span
              className={cn(
                "flex h-5 items-center gap-1 leading-none text-[0.55rem] font-medium transition-opacity duration-200 ease-out",
                state === "live"
                  ? "text-fd-primary"
                  : state === "pinned"
                    ? "text-fd-foreground/70"
                    : "text-fd-muted-foreground/55",
              )}
            >
              {state === "live" && (
                <span className="size-1 shrink-0 animate-pulse rounded-full bg-fd-primary" />
              )}
              {open
                ? state === "empty"
                  ? "idle"
                  : state
                : state !== "empty" &&
                  state !== "live" && (
                    <span className="size-1 rounded-full bg-fd-muted-foreground/45" />
                  )}
            </span>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? `Collapse ${label} panel` : `Expand ${label} panel`}
            onClick={() => setOpen((v) => !v)}
            className="pointer-events-auto flex size-5 shrink-0 items-center justify-center rounded-md text-fd-muted-foreground/70 transition-colors hover:bg-fd-muted/60 hover:text-fd-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fd-primary/50"
          >
            <ChevronDown
              aria-hidden
              className={cn(
                "size-3.5 shrink-0 transition-transform duration-300 ease-out-quint",
                open && "rotate-180",
              )}
            />
          </button>
        </div>
      </div>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out-quint",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="pointer-events-none min-h-0 overflow-hidden">
          <div
            className={cn(
              "flex flex-col transition-opacity duration-200 ease-out",
              open ? "opacity-100 delay-75" : "opacity-0 duration-150",
            )}
          >
            <div className="flex flex-col gap-0.5 px-2.5 pb-1.5 pt-0.5">
              <span
                className={cn(
                  "font-display font-medium leading-tight tracking-tight tabular-nums break-all",
                  value && value.length > 12 ? "text-[0.85rem]" : "text-lg leading-none",
                  value === null
                    ? "text-fd-muted-foreground/40"
                    : state === "idle"
                      ? "text-fd-foreground/70"
                      : "text-fd-foreground",
                )}
              >
                {value ?? "—"}
              </span>
            </div>

            <ol className="flex flex-col gap-px border-t border-hairline bg-fd-muted/25 px-1.5 py-1">
              {events.length === 0 ? (
                <li className="px-1 py-0.5 text-[0.55rem] italic text-fd-muted-foreground/50">
                  {emptyHint}
                </li>
              ) : (
                events.slice(0, 6).map((e, i) => (
                  <li
                    key={e.id}
                    className="flex items-center gap-1.5 px-1 text-[0.55rem] leading-snug"
                    style={{ opacity: Math.max(0.4, 1 - i * 0.13) }}
                  >
                    <span
                      className={cn(
                        "w-6 shrink-0 font-mono text-[0.5rem] uppercase tracking-wide",
                        e.kind === "active" ? "text-fd-muted-foreground/70" : "text-fd-primary",
                      )}
                    >
                      {kindTag(e.kind)}
                    </span>
                    {e.d ? (
                      <span className="min-w-0 flex-1 truncate font-mono tabular-nums text-fd-foreground/75">
                        {e.kind === "window"
                          ? showDatum(e.d)
                          : `#${e.d.index + 1} ${showDatum(e.d)}`}
                      </span>
                    ) : (
                      <span className="flex-1 truncate font-mono italic text-fd-muted-foreground/50">
                        cleared
                      </span>
                    )}
                  </li>
                ))
              )}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
function withCallback(jsx: string, hideChip: boolean, scalar: boolean): string {
  const withProps = injectProps(jsx, [
    hideChip ? "  readout={false}" : null,
    // Pickers stream the hovered unit through `onActive`; scalars only fire
    // `onSelect` (one unit, no rove) — same `datum.formatted` either way.
    scalar
      ? "  onSelect={(d) => setReading(d?.formatted)}"
      : "  onActive={(d) => setReading(d?.formatted)}",
  ]);
  const body = withProps
    .split("\n")
    .map((l) => (l.length ? `  ${l}` : l))
    .join("\n");
  return [
    "const [reading, setReading] = useState<string>();",
    "",
    "<>",
    '  <output>{reading ?? "—"}</output>',
    body,
    "</>",
  ].join("\n");
}
function withReadoutOff(jsx: string): string {
  return injectProps(jsx, ["  readout={false}"]);
}

/** Surface fixture throws in-frame (don't blank the route). */
class PreviewBoundary extends Component<
  { resetKey?: string | undefined; children: ReactNode },
  { error: Error | null; seen: string | undefined }
> {
  override state: { error: Error | null; seen: string | undefined } = {
    error: null,
    seen: this.props.resetKey,
  };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }
  static getDerivedStateFromProps(
    props: { resetKey?: string | undefined },
    state: { error: Error | null; seen: string | undefined },
  ): { error: null; seen: string | undefined } | null {
    return props.resetKey === state.seen ? null : { error: null, seen: props.resetKey };
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <p className="max-w-sm text-center text-[0.72rem] leading-snug text-fd-muted-foreground">
        This chart threw on the selected series —{" "}
        <span className="font-mono text-fd-foreground/80">{error.message}</span>. That is a library
        bug, not a rendering trick; every other option in this playground still works.
      </p>
    );
  }
}

export interface Drawer {
  key: string;
  label: string;
  badge?: string | undefined;
  content: ReactNode;
}
function DrawerNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2.5 max-w-prose text-[0.72rem] leading-snug text-fd-muted-foreground">
      {children}
    </p>
  );
}

function Drawers({ drawers, onReset }: { drawers: Drawer[]; onReset?: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const paneId = useId();
  const shown = drawers.find((d) => d.key === open);
  const dirty = drawers.some((d) => d.badge);
  return (
    <div data-print-hide className="border-t border-hairline">
      <div className="flex flex-wrap items-center gap-1.5 px-4 py-2">
        {drawers.map((d) => (
          <button
            key={d.key}
            type="button"
            aria-expanded={open === d.key}
            aria-controls={open === d.key ? paneId : undefined}
            data-active={open === d.key}
            onClick={() => setOpen((o) => (o === d.key ? null : d.key))}
            className="group flex items-center gap-1.5 rounded-md border border-hairline px-2 py-1 text-[0.7rem] text-fd-muted-foreground transition-colors hover:bg-fd-muted/60 hover:text-fd-foreground data-[active=true]:border-fd-primary/30 data-[active=true]:bg-fd-primary/[0.06] data-[active=true]:text-fd-foreground"
          >
            {d.label}
            {d.badge && (
              <span className="rounded bg-fd-primary/10 px-1 font-mono text-[0.55rem] leading-[1.5] text-fd-primary">
                {d.badge}
              </span>
            )}
            <ChevronDown
              aria-hidden
              className={cn(
                "size-3 shrink-0 opacity-50 transition-transform duration-200",
                open === d.key && "rotate-180",
              )}
            />
          </button>
        ))}
        {/* One way back to the chart as documented — otherwise a reader who has
            wandered through four axes has to remember each default. */}
        {dirty && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="ml-auto rounded-md px-2 py-1 text-[0.68rem] text-fd-muted-foreground transition-colors hover:bg-fd-muted/60 hover:text-fd-foreground"
          >
            Reset
          </button>
        )}
      </div>
      {shown && (
        <div id={paneId} className="border-t border-hairline">
          {shown.content}
        </div>
      )}
    </div>
  );
}

function Shell({
  onShuffle,
  onReplay,
  onCopyLink,
  copiedLink,
  onCopySvg,
  copiedSvg,
  mode,
  onMode,
  preview,
  aside,
  hint,
  controls,
  drawers,
  code,
  sampleData,
  morphKey,
  resetKey,
  morphed,
  previewRef,
  themeScope,
  onReset,
}: {
  onShuffle?: () => void;
  onReplay?: () => void;
  onCopyLink?: () => void;
  copiedLink?: boolean;
  onCopySvg?: () => void;
  copiedSvg?: boolean;
  mode?: "static" | "interactive";
  onMode?: (m: "static" | "interactive") => void;
  preview: ReactNode;
  aside?: ReactNode;
  hint?: string;
  controls: ReactNode;
  drawers?: Drawer[];
  code: string;
  sampleData?: SampleData[];
  /** Discrete props only — never slider values (avoids morph strobe), and never
   *  the shuffle seed: new DATA must reach the same nodes so they can travel. */
  morphKey?: string;
  /** Changes on new data too. Resets the error boundary without remounting. */
  resetKey?: string;
  /** Has this playground already painted once? The morph marks a CHANGE — on
   *  first mount there is nothing to morph from, and fading the chart in reads
   *  as the page arriving late. */
  morphed?: boolean;
  previewRef?: React.RefObject<HTMLDivElement | null>;
  themeScope?: string | undefined;
  onReset?: () => void;
}) {
  const paperStock = themeScope === "print" || themeScope === "eink";
  return (
    <div className="panel not-prose my-6 overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
        <span className="mono-label">Live playground</span>
        <div data-print-hide className="flex items-center gap-1.5">
          {onCopySvg && (
            <button
              type="button"
              onClick={onCopySvg}
              aria-label={copiedSvg ? "SVG copied" : "Copy rendered SVG"}
              title={copiedSvg ? "SVG copied" : "Copy rendered SVG"}
              className="ghost-ctrl h-8 gap-1.5 px-2 font-mono text-[0.65rem]"
            >
              {copiedSvg ? (
                <Check className="size-3.5 text-fd-primary" />
              ) : (
                <Code2 className="size-3.5" />
              )}
              <span className="hidden sm:inline">{copiedSvg ? "Copied" : "SVG"}</span>
            </button>
          )}
          {onCopyLink && (
            <button
              type="button"
              onClick={onCopyLink}
              aria-label={copiedLink ? "Share link copied" : "Copy shareable link"}
              title={copiedLink ? "Share link copied" : "Copy shareable link"}
              className="ghost-ctrl h-8 gap-1.5 px-2 font-mono text-[0.65rem]"
            >
              {copiedLink ? (
                <Check className="size-3.5 text-fd-primary" />
              ) : (
                <Link2 className="size-3.5" />
              )}
              <span className="hidden sm:inline">{copiedLink ? "Copied" : "Link"}</span>
            </button>
          )}
          {onReplay && (
            <button
              type="button"
              onClick={onReplay}
              aria-label="Replay entrance motion"
              title="Replay entrance motion"
              className="ghost-ctrl size-8"
            >
              <Play className="size-4" />
            </button>
          )}
          {onShuffle && (
            <button
              type="button"
              onClick={onShuffle}
              aria-label="Shuffle data"
              title="Shuffle data"
              className="ghost-ctrl size-8"
            >
              <RotateCw className="size-4" />
            </button>
          )}
        </div>
      </div>
      {/* `relative` so the readout overlay floats out of flow — the chart stays
          centered and the container height never shifts on hover or when
          switching static ↔ interactive. */}
      {/* FIXED height, not min-height: the interactive picker wrapper and the
          static SVG occupy different-sized boxes (fit-content vs fill), so a
          content-driven height would jump on the mode switch. A fixed frame with
          the chart centered keeps the container identical across static ↔
          interactive AND while the overlay's log fills. */}
      <div
        className={cn(
          "relative flex h-52 items-center justify-center px-6 py-8",
          paperStock ? "preset-paper text-[#1a1a1a]" : "grid-paper",
        )}
      >
        {paperStock && (
          <span className="mono-label pointer-events-none absolute left-3 top-2.5 text-[0.52rem] !text-black/55">
            paper stock
          </span>
        )}
        {/* `data-mc-theme` scopes a preset to this chart only — the same
            attribute `MicroProvider` sets, so nothing docs-only is in play. */}
        <div
          key={morphKey}
          ref={previewRef}
          data-mc-theme={themeScope}
          className={`${morphed ? "mc-morph " : ""}flex w-full items-center justify-center`}
        >
          <PreviewBoundary resetKey={resetKey ?? morphKey}>{preview}</PreviewBoundary>
        </div>
        {aside}
      </div>
      {mode && onMode && (
        <p
          data-print-hide
          title={mode === "interactive" ? hint : undefined}
          className="truncate border-t border-hairline px-4 py-2 text-center text-[0.72rem] leading-snug text-fd-muted-foreground"
        >
          {mode === "interactive"
            ? (hint ?? "Hover or focus the chart — values are read out as you move.")
            : "Static render — switch to Interactive for hover · keyboard · live values."}
        </p>
      )}
      {mode && onMode && (
        <div
          data-print-hide
          role="radiogroup"
          aria-label="Chart entry"
          className="grid grid-cols-2 border-t border-hairline"
        >
          {(
            [
              ["interactive", "Interactive", "hover · keyboard · live values"],
              ["static", "Static", "pure SVG · zero client JS"],
            ] as const
          ).map(([m, label, caption]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              data-active={mode === m}
              onClick={() => onMode(m)}
              className="group flex flex-col items-start gap-0.5 px-4 py-2.5 text-left transition-colors first:border-r first:border-hairline hover:bg-fd-muted/60 data-[active=true]:bg-fd-primary/[0.05] data-[active=true]:shadow-[inset_0_2px_0_var(--accent)]"
            >
              <span className="text-[0.82rem] font-medium text-fd-muted-foreground transition-colors group-hover:text-fd-foreground group-data-[active=true]:text-fd-foreground">
                {label}
              </span>
              <span className="mono-label text-[0.55rem] opacity-60">{caption}</span>
            </button>
          ))}
        </div>
      )}
      <div
        data-print-hide
        className="flex flex-wrap items-start gap-x-6 gap-y-4 border-t border-hairline px-4 py-4"
      >
        {controls}
      </div>
      {drawers?.length ? <Drawers drawers={drawers} onReset={onReset} /> : null}
      <CodeWithData code={code} sampleData={sampleData} className="border-t border-hairline" />
    </div>
  );
}

function KnobControl({
  knob,
  value,
  onChange,
}: {
  knob: Knob;
  value: KnobValue;
  onChange: (v: KnobValue) => void;
}) {
  const label = knob.label ?? knob.key;
  switch (knob.kind) {
    case "segmented":
      return (
        <Segmented
          label={label}
          value={value as string}
          options={knob.options}
          onChange={onChange}
        />
      );
    case "toggle":
      return <Toggle label={label} value={value as boolean} onChange={onChange} />;
    case "range":
      return (
        <Range
          label={label}
          value={value as number}
          min={knob.min}
          max={knob.max}
          step={knob.step}
          onChange={onChange}
        />
      );
  }
}

/**
 * The island renders its COMPLETE chrome from the server-extracted skeleton on
 * the very first paint — knob rail, drawers, mode switch, hint, code block, and
 * the fixed-height stage — so the lazy module landing changes pixels inside
 * the stage and nothing else. The old shape (a guessed `min-h` placeholder
 * swapped for the real panel) shifted every chart page by 200–400px on load.
 */
export function PlaygroundIsland({
  chart,
  skeleton,
}: {
  chart: string;
  skeleton: PlaygroundSkeleton;
}) {
  const mod = useChartModule(chart);
  return <PlaygroundView key={chart} mod={mod} skeleton={skeleton} />;
}

/** The serializable spec stand-in used until the live module lands: the same
 *  knobs and flags, an empty stage. Code functions are never called pre-module
 *  — the code block shows `skeleton.initialCode` directly. */
function shimSpec(s: PlaygroundSkeleton): PlaygroundSpec {
  return {
    knobs: s.knobs,
    ...(s.data ? { data: s.data } : {}),
    ...(s.hasShuffle ? { shuffle: () => s.data ?? [] } : {}),
    render: () => null,
    code: () => "",
    ...(s.hasInteractive ? { renderInteractive: () => null } : {}),
    ...(s.interactiveHint !== undefined ? { interactiveHint: s.interactiveHint } : {}),
    ...(s.animates !== undefined ? { animates: s.animates } : {}),
  };
}

function PlaygroundView({
  mod,
  skeleton,
}: {
  mod: ChartModule | undefined;
  skeleton: PlaygroundSkeleton;
}) {
  const spec = mod?.playground ?? shimSpec(skeleton);
  const entry = mod?.entry ?? skeleton.entry;
  const [state, setState] = useState<Record<string, KnobValue>>(() =>
    Object.fromEntries((spec?.knobs ?? []).map((k) => [k.key, k.init])),
  );
  const [data, setData] = useState<number[]>(spec?.data ?? []);
  // Shuffled series for charts that do NOT thread `data` through their render.
  // Kept separate from `data` on purpose: `data` also feeds the code snippet, and
  // for these charts the snippet is written against their own literals.
  const [injected, setInjected] = useState<(number | null)[] | null>(null);
  const [seed, setSeed] = useState(1);
  /** Presses of the shuffle button. 0 at rest, so the first paint is the demo. */
  const [shuffles, setShuffles] = useState(0);
  const [mode, setMode] = useState<"static" | "interactive">(() =>
    spec.renderInteractive ? "interactive" : "static",
  );
  const [animate, setAnimate] = useState(false);
  const [take, setTake] = useState(0);
  const [active, setActive] = useState<Datum | null>(null);
  const [selected, setSelected] = useState<Datum | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const evId = useRef(0);
  const [dest, setDest] = useState<"chart" | "panel" | "both">("chart");
  const [chipOn, setChipOn] = useState(true);
  const [summaryMode, setSummaryMode] = useState<SummaryMode>("auto");
  // Title default OFF — don't inject a prop into every copied snippet.
  const [named, setNamed] = useState(false);
  const [byId, setById] = useState(false);
  const [fixture, setFixture] = useState(DEFAULT_FIXTURE);
  const [formatKey, setFormatKey] = useState(FORMATS[0]!.key);
  const [locale, setLocale] = useState<string>(DEFAULT_LOCALE);
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const urlReady = useRef(false);
  // Latched after the first commit: the morph fade belongs to a knob CHANGE, not
  // to the arrival of the chart itself (that read as a flicker on load).
  const painted = useRef(false);
  const defaultMode: "static" | "interactive" = skeleton.hasInteractive ? "interactive" : "static";

  // Hydrate shareable playground overrides from location.search after mount so
  // static HTML always matches the server render on first paint.
  useEffect(() => {
    painted.current = true;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const decoded = decodePlaygroundSearch(window.location.search, skeleton.knobs);
      if (decoded.mode && (decoded.mode === "static" || skeleton.hasInteractive)) {
        setMode(decoded.mode);
      }
      if (decoded.theme) setTheme(decoded.theme);
      if (decoded.format) setFormatKey(decoded.format);
      if (decoded.locale) setLocale(decoded.locale);
      const allowedFixtures = PLAYGROUND_CAPS[skeleton.entry.slug]?.fixtures;
      if (
        decoded.fixture &&
        (decoded.fixture === DEFAULT_FIXTURE || allowedFixtures?.includes(decoded.fixture))
      ) {
        setFixture(decoded.fixture);
      }
      if (decoded.animate !== undefined && skeleton.animates !== false) setAnimate(decoded.animate);
      if (Object.keys(decoded.knobs).length > 0) {
        setState((prev) => ({ ...prev, ...decoded.knobs }));
      }
      urlReady.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, [skeleton.animates, skeleton.entry.slug, skeleton.hasInteractive, skeleton.knobs]);

  // Keep the address bar synchronized with non-default playground state without
  // pushing history entries, so copying the URL always shares the exact view.
  useEffect(() => {
    if (!urlReady.current) return;
    const nextSearch = encodePlaygroundSearch(
      {
        mode,
        theme,
        format: formatKey,
        locale,
        fixture,
        animate,
        knobs: state,
      },
      { mode: defaultMode },
      skeleton.knobs,
    );
    if (window.location.search !== nextSearch) {
      const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }, [animate, defaultMode, fixture, formatKey, locale, mode, skeleton.knobs, state, theme]);

  if (!spec || !entry) return null;

  const onCopyLink = (): void => {
    const search = encodePlaygroundSearch(
      {
        mode,
        theme,
        format: formatKey,
        locale,
        fixture,
        animate,
        knobs: state,
      },
      { mode: defaultMode },
      skeleton.knobs,
    );
    const shareUrl = `${window.location.origin}${window.location.pathname}${search}${window.location.hash}`;
    void navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      })
      .catch(() => {});
  };

  const onCopySvg = (): void => {
    const svg = previewRef.current?.querySelector("svg");
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    void navigator.clipboard
      ?.writeText(clone.outerHTML)
      .then(() => {
        setCopiedSvg(true);
        window.setTimeout(() => setCopiedSvg(false), 1800);
      })
      .catch(() => {});
  };

  const logEvent = (kind: Ev["kind"], d: Datum | null): void =>
    setEvents((es) => [{ id: evId.current++, kind, d }, ...es].slice(0, 6));
  const onActiveCb = (d: Datum | null): void => {
    setActive(d);
    logEvent("active", d);
  };
  const onSelectCb = (d: Datum | null): void => {
    setSelected(d);
    logEvent("select", d);
  };

  const interactive = mode === "interactive" && !!spec.renderInteractive;
  const canAnimate = interactive && spec.animates !== false;
  const ui = { animate: canAnimate && animate };
  // Pickers: onActive + onSelect; scalars: both on one unit; minimap: onWindowChange.
  const kind = interactionKind(entry);
  const isMinimap = entry.slug === "minimap-strip";
  const scalar = kind === "single";
  const isPicker = kind === "picker";
  const showCallbacks = isPicker || scalar || isMinimap;
  const hasChip = entry.readout !== false;
  const showReadoutPicker = interactive && hasChip && isPicker;
  const showReadoutToggle = interactive && hasChip && !isPicker;
  const clearCallbacks = (): void => {
    setActive(null);
    setSelected(null);
    setEvents([]);
  };
  const onWindowChangeCb = (win: [number, number]): void => {
    const lo = Math.round(win[0]);
    const hi = Math.round(win[1]);
    const d: Datum = { index: 0, value: lo, formatted: `${lo}–${hi}` };
    setSelected(d);
    logEvent("window", d);
  };

  // Fixtures: threaded `data`, or inject into plain numeric demos only.
  // Caps come from gen-playground-caps (options that actually change markup).
  const caps = PLAYGROUND_CAPS[entry.slug];
  // Don't double-control format/locale when knobs already own them.
  const knobKeys = new Set(spec.knobs.map((k) => k.key));
  const offerFormat = !!caps?.format && !knobKeys.has("format");
  const offerLocale = !!caps?.locale && !knobKeys.has("locale");
  const threadsData = !!spec.data;
  const injectsData = !threadsData && PLAIN_SERIES.test(entry.dataShape) && entry.demo.length > 0;
  const canFixture = (threadsData || injectsData) && !!caps?.fixtures.length;
  // A fixture composes ON TOP of a shuffle: pick "all null" after shuffling and
  // you get the edge case, not the original demo series back.
  const injectedBase = injected ?? entry.demo;
  const fixtureSeries = canFixture
    ? applyFixture(fixture, threadsData ? data : (injectedBase as number[]))
    : undefined;
  const shown = (threadsData ? (fixtureSeries ?? data) : data) as number[];
  const dataOverride = injectsData
    ? fixture !== DEFAULT_FIXTURE
      ? (fixtureSeries as (number | null)[])
      : (injected ?? undefined)
    : undefined;

  // Shuffle for every chart the playground can actually push a series into —
  // the 7 hand-written ones keep theirs, and the rest get a reading derived from
  // their own demo data. A chart whose data is not a plain numeric series (an
  // OHLC bar, a labelled row, a ragged cohort) gets no button, because injecting
  // a number[] into it would be the wrong shape rather than new data.
  const seriesShuffle = !!spec.shuffle || threadsData || injectsData;

  // Remount on discrete knobs / mode — not on slider drags, and NOT on shuffle.
  //
  // Shuffle used to be part of this key, which meant pressing it threw the chart
  // away and built a new one. A remounted node has no previous geometry to
  // travel from, so the data-change transition could never run on the one
  // surface where a reader would look for it: the chart's own page. Shuffle now
  // changes `data` and nothing else, so the marks glide to the new reading.
  //
  // Entrance motion keeps its own affordance — the replay button bumps `take`,
  // which IS in this key — so nothing lost its way of being re-watched.
  const mountKey = spec.knobs
    .filter((k) => k.kind !== "range")
    .map((k) => String(state[k.key]))
    .concat([
      mode,
      String(animate),
      String(take),
      String(chipOn),
      summaryMode,
      String(named),
      String(byId),
      fixture,
      formatKey,
      locale,
      theme,
    ])
    .join("-");

  // Everything the mount key covers, plus the shuffle seed. This is what
  // changes when the READING changes rather than the component: the error
  // boundary uses it so a shuffle can clear a thrown render, and the a11y probe
  // uses it because the generated summary is different text for different data.
  // Neither one remounts the chart.
  const dataKey = shuffles ? `${mountKey}-${shuffles}` : mountKey;

  const importPath = interactive
    ? (entry.interactiveImport ?? entry.staticImport)
    : entry.staticImport;

  // Clone onto the chart node (not a host span) — Delta wraps in `<span>`.
  const showChip = dest !== "panel";
  const rawPreview = interactive
    ? spec.renderInteractive!(state, shown, ui)
    : spec.render(state, shown);
  const cbProps: Record<string, unknown> = {};
  if (interactive) {
    if (isMinimap) cbProps.onWindowChange = onWindowChangeCb;
    else if (showCallbacks) {
      cbProps.onSelect = onSelectCb;
      cbProps.onActive = onActiveCb;
    }
    if (hasChip) cbProps.readout = isPicker ? showChip : chipOn;
  }
  // `id` naming (<title>/<desc> + aria-labelledby) is a STATIC-entry mode: the
  // interactive wrapper owns the name and generates its ids with `useId`.
  const naming = a11yProps(
    summaryMode,
    named && !!caps?.title,
    byId && !interactive && !!caps?.idNaming,
    entry,
  );
  const fmt = formatOption(formatKey);
  const numbers: Record<string, unknown> = {};
  if (fmt.value) numbers.format = fmt.value;
  if (locale !== DEFAULT_LOCALE) numbers.locale = locale;
  const injectedPreview = injectChartProps(rawPreview, {
    ...(interactive ? cbProps : {}),
    ...naming,
    ...numbers,
    ...(dataOverride ? { data: dataOverride } : {}),
  });

  // Charts whose data the playground can already replace shuffle through their
  // own series above. Everything else — an OHLC bar, a labelled row, a station
  // observation — shuffles at the PROP level instead, so the button reaches the
  // whole catalog rather than the third of it that happens to plot a number[].
  // Pre-module the answer comes from the skeleton (evaluated on the same
  // first-paint render server-side), so the button never pops in on load.
  const propShuffle =
    !seriesShuffle && (mod ? measurementProps(rawPreview).length > 0 : skeleton.hasPropShuffle);
  const canShuffle = seriesShuffle || propShuffle;
  const preview = propShuffle ? shuffleChartProps(injectedPreview, shuffles) : injectedPreview;

  const onShuffle = canShuffle
    ? () => {
        if (!mod) return; // chrome is up before the module — press again in a beat
        if (spec.shuffle) setData(spec.shuffle(seed));
        else if (threadsData) setData(shuffleSeries(spec.data ?? [], seed) as number[]);
        // Shuffle the series the chart is DRAWING, not `entry.demo`. The two
        // are the same for most charts and wildly different for some: `demo`
        // doubles as the inline sparkline sample, so `dual-window-meter`
        // renders 60 loudness readings while declaring `demo: [-22]`, and one
        // click used to swap a meter for a single point. `rawPreview` is built
        // before any injection, so this base stays the original series however
        // many times the button is pressed.
        else if (injectsData) {
          setInjected(shuffleSeries(shuffleBase(entry.demo, chartSeries(rawPreview)), seed));
        }
        setShuffles((n) => n + 1);
        setSeed((s) => s + 1);
      }
    : undefined;

  // The snippet mirrors what's on screen: when the value lives in the panel, show
  // the real `readout={false}` + callback → external-node pattern.
  const external = showReadoutPicker && dest !== "chart";
  const baseJsx = interactive
    ? (spec.codeInteractive?.(state, shown, ui) ?? spec.code(state, shown))
    : spec.code(state, shown);
  const withData = dataOverride ? replaceDataLiteral(baseJsx, dataOverride) : baseJsx;
  const chartJsx = injectProps(withData, [
    ...a11yLines(naming, withData),
    ...formatLines(formatKey, locale, withData),
  ]);
  const winAt = (state.window as number | undefined) ?? 520;
  // Snippet mirrors the live tile: pickers show `onActive` when the value is
  // read in the panel; scalars always show `onSelect` (the tile is always on).
  const jsx = isMinimap
    ? [
        `const [viewport, setViewport] = useState<[number, number]>([${winAt}, ${winAt + 140}]);`,
        "",
        chartJsx,
      ].join("\n")
    : external
      ? withCallback(chartJsx, dest === "panel", false)
      : // External-callback snippet only when the in-chart chip is off.
        showReadoutToggle && !chipOn
        ? scalar && interactive
          ? withCallback(chartJsx, true, true)
          : withReadoutOff(chartJsx)
        : chartJsx;
  // Pre-module the block shows the drift-tested first-paint snippet from the
  // skeleton — the same string this composition produces once the module
  // lands, so nothing below the stage ever reflows.
  const code = mod
    ? [
        `import { ${entry.name} } from "${importPath}";`,
        ...(theme !== DEFAULT_THEME ? ['import { MicroProvider } from "@microcharts/react";'] : []),
        ...(external || isMinimap || (scalar && interactive && showReadoutToggle && !chipOn)
          ? ['import { useState } from "react";']
          : []),
        ...(ui.animate ? ['import "@microcharts/react/motion";'] : []),
        "",
        wrapTheme(jsx, theme),
      ].join("\n")
    : skeleton.initialCode;

  return (
    <Shell
      morphKey={mountKey}
      resetKey={dataKey}
      // oxlint-disable-next-line react/refs
      morphed={painted.current}
      mode={spec.renderInteractive ? mode : undefined}
      onMode={
        spec.renderInteractive
          ? (m) => {
              clearCallbacks();
              setMode(m);
            }
          : undefined
      }
      onReplay={ui.animate ? () => setTake((t) => t + 1) : undefined}
      onShuffle={onShuffle}
      onCopyLink={onCopyLink}
      copiedLink={copiedLink}
      onCopySvg={
        entry.slug !== "delta" && entry.slug !== "token-confidence" ? onCopySvg : undefined
      }
      copiedSvg={copiedSvg}
      sampleData={entry.sampleData}
      preview={preview}
      aside={
        interactive && showCallbacks ? (
          <ReadoutTile
            active={active}
            selected={selected}
            events={events}
            label={isMinimap ? "onWindowChange" : scalar ? "onSelect" : "onActive"}
            emptyHint={
              isMinimap ? "drag · click · ←/→…" : scalar ? "hover · click · Enter…" : undefined
            }
          />
        ) : undefined
      }
      hint={spec.interactiveHint}
      themeScope={themeAttr(theme)}
      controls={
        <>
          {spec.knobs.map((k) => (
            <KnobControl
              key={k.key}
              knob={k}
              value={state[k.key]!}
              onChange={(v) => setState((s) => ({ ...s, [k.key]: v }))}
            />
          ))}
          {/* Where the value is read out. A segmented control, not a select:
              every other knob in this row is one, and the three destinations are
              short enough to show at once — which also makes the choice visible
              instead of hidden behind a closed dropdown. `showReadoutToggle` is
              the mutually-exclusive branch, so "readout" cannot label two
              controls at the same time. */}
          {showReadoutPicker && (
            <Segmented
              label="readout"
              value={dest}
              options={READOUT_DESTINATIONS}
              onChange={(v) => setDest(v as "chart" | "panel" | "both")}
            />
          )}
          {showReadoutToggle && <Toggle label="readout chip" value={chipOn} onChange={setChipOn} />}
          {canAnimate && <Toggle label="animate" value={animate} onChange={setAnimate} />}
        </>
      }
      drawers={[
        ...(canFixture
          ? [
              {
                key: "data",
                label: "Data",
                badge: fixture === DEFAULT_FIXTURE ? undefined : fixture,
                content: (
                  <div className="px-4 py-3">
                    <Segmented
                      label="series"
                      value={fixture}
                      // Only the fixtures that provably change THIS chart.
                      options={[DEFAULT_FIXTURE, ...(caps?.fixtures ?? [])]}
                      onChange={setFixture}
                    />
                    <DrawerNote>
                      {FIXTURES.find((f) => f.key === fixture)?.note} This is the live component on
                      that series — the documented edge-case behavior, not a mock.
                    </DrawerNote>
                  </div>
                ),
              },
            ]
          : []),
        ...(offerFormat || offerLocale
          ? [
              {
                key: "format",
                label: "Numbers",
                badge:
                  formatKey === FORMATS[0]!.key && locale === DEFAULT_LOCALE
                    ? undefined
                    : `${formatKey === FORMATS[0]!.key ? "" : formatKey}${
                        locale === DEFAULT_LOCALE ? "" : ` ${locale}`
                      }`.trim(),
                content: (
                  <div className="flex flex-wrap items-start gap-x-6 gap-y-4 px-4 py-3">
                    {offerFormat && (
                      <Segmented
                        label="format"
                        value={formatKey}
                        options={FORMATS.map((f) => f.key)}
                        onChange={setFormatKey}
                      />
                    )}
                    {offerLocale && (
                      <Segmented
                        label="locale"
                        value={locale}
                        options={LOCALES}
                        onChange={setLocale}
                      />
                    )}
                    <DrawerNote>
                      {offerFormat ? (
                        <>
                          <code className="text-xs">format</code> takes{" "}
                          <code className="text-xs">Intl.NumberFormat</code> options (or your own
                          function)
                          {offerLocale ? ", and " : ". "}
                        </>
                      ) : (
                        <>
                          This chart&apos;s numbers are percentages, formatted by the library — no{" "}
                          <code className="text-xs">format</code> override applies, but{" "}
                        </>
                      )}
                      {offerLocale && (
                        <>
                          <code className="text-xs">locale</code> a BCP-47 tag.{" "}
                        </>
                      )}
                      Both flow through every painted number, the hover readout AND the
                      screen-reader announcement — one prop, not three.
                    </DrawerNote>
                  </div>
                ),
              },
            ]
          : []),
        {
          key: "theme",
          label: "Theme",
          badge: theme === DEFAULT_THEME ? undefined : theme,
          content: (
            <div className="px-4 py-3">
              <Segmented
                label="preset"
                value={theme}
                options={THEMES}
                onChange={(v) => setTheme(v as Theme)}
              />
              <DrawerNote>
                Presets are token bundles in <code className="text-xs">styles.css</code>, scoped by{" "}
                <code className="text-xs">data-mc-theme</code> — exactly what{" "}
                <code className="text-xs">MicroProvider</code> renders. They are visual only: no
                preset ever changes what the data means. Per-token control lives on{" "}
                <Link prefetch={false} href="/docs/theming" className="underline">
                  Theming
                </Link>
                .
              </DrawerNote>
            </div>
          ),
        },
        {
          key: "a11y",
          label: "Screen reader",
          // Badges mark an axis that is OFF its default — the defaults being
          // "the library's own naming, the chart's own title".
          badge:
            summaryMode !== "auto"
              ? `summary ${summaryMode}`
              : byId
                ? "id naming"
                : named
                  ? "title"
                  : undefined,
          content: (
            <A11yPane
              chartRef={previewRef}
              probeKey={dataKey}
              interactive={interactive}
              // Pickers announce every unit you rove to; lean scalars announce on
              // value change; the range primitive announces no unit at all.
              announce={isPicker ? "rove" : scalar ? "scalar" : "none"}
              hint={spec.interactiveHint}
              controls={
                <>
                  {/* `summary` is the accessible description (auto = describeSeries,
                      off = decorative); `title` names the chart; `id` switches the
                      static entry to <title>/<desc> + aria-labelledby. */}
                  {caps?.summary && (
                    <Segmented
                      label="summary"
                      value={summaryMode}
                      options={SUMMARY_MODES}
                      onChange={(v) => setSummaryMode(v as SummaryMode)}
                    />
                  )}
                  {caps?.title && <Toggle label="title" value={named} onChange={setNamed} />}
                  {/* `id` naming is a static-entry mode, and Delta and
                      TokenConfidence render inline HTML instead of <Chart> — so
                      neither has a <title>/<desc> pair to point at. */}
                  {!interactive && caps?.idNaming && (
                    <Toggle label="id naming" value={byId} onChange={setById} />
                  )}
                </>
              }
            />
          ),
        },
      ]}
      previewRef={previewRef}
      onReset={() => {
        setFixture(DEFAULT_FIXTURE);
        setFormatKey(FORMATS[0]!.key);
        setLocale(DEFAULT_LOCALE);
        setTheme(DEFAULT_THEME);
        setSummaryMode("auto");
        setNamed(false);
        setById(false);
      }}
      code={code}
    />
  );
}
