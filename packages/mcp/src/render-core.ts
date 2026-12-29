import type { CSSProperties, ComponentType, ReactElement } from "react";
import { ANNOTATION_HOSTS, STYLES_DATA } from "./assets.generated";
import { catalog, getEntry, LIBRARY_VERSION } from "./catalog";
import { buildEmbeddedCss, type ThemeMode } from "./css-prune";
import { closestName, unknownChartMessage } from "./slug";
import type { ChartEntry, ChartProp, ThemePresetName } from "./types";

/**
 * Static render to self-contained SVG (carry model A: runtime `@microcharts/react`).
 * Default `svg` embeds per-chart pruned CSS in `<style><![CDATA[...]]></style>`;
 * `bare` omits embedded CSS. `summary` is read from markup.
 * React, annotations, and theme modules load lazily on first use.
 */

export type RenderFormat = "svg" | "bare";
export type RenderTheme = ThemeMode;
export type RenderPreset = ThemePresetName;

export type RenderAnnotation =
  | { type: "threshold"; y: number; label?: string | undefined; color?: string | undefined }
  | {
      type: "target-zone";
      y: [number, number];
      label?: string | undefined;
      color?: string | undefined;
    }
  | {
      type: "marker";
      x: number;
      label?: string | undefined;
      color?: string | undefined;
      celebrate?: boolean | undefined;
    }
  | {
      type: "callout";
      x: number;
      y?: number | undefined;
      label: string;
      color?: string | undefined;
    };

export interface RenderResult {
  /** SVG or inline HTML (delta, token-confidence) — see `mimeType`. */
  svg: string;
  mimeType: "image/svg+xml" | "text/html";
  summary: string;
  width: number;
  height: number;
  library: string;
  /** Non-fatal layout or prop warnings (omitted when empty). */
  warnings?: string[];
}

export interface RenderInput {
  type: string;
  data?: unknown;
  props?: Record<string, unknown> | undefined;
  format?: RenderFormat | undefined;
  theme?: RenderTheme | undefined;
  preset?: RenderPreset | undefined;
  accent?: string | undefined;
  density?: number | undefined;
  annotations?: readonly RenderAnnotation[] | undefined;
}

// Abuse / footgun guards. A microchart is a word-sized mark: nothing legitimate
// needs thousands of points, a giant prop bag, or a megabyte of output.
const MAX_DATA_POINTS = 5000;
const MAX_DATA_BYTES = 256_000;
const MAX_PROPS_BYTES = 20_000;
const MAX_OUTPUT_BYTES = 512_000;

const VALID_THEMES = new Set<RenderTheme>(["auto", "light", "dark"]);
const VALID_PRESETS = new Set<RenderPreset>([
  "modern",
  "editorial",
  "mono",
  "vivid",
  "print",
  "eink",
]);
const ANNOTATION_HOST_SET = new Set(ANNOTATION_HOSTS);
const UNSAFE_CSS_VALUE_RE = /[;{}<>"'\\]|\/\*|\*\/|[\r\n]|url\s*\(/i;

function isSafeCssColor(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && !UNSAFE_CSS_VALUE_RE.test(value);
}

/** Short deterministic class name (`mc-a-<base36>`) to scope custom-accent `<style>` blocks. */
function accentScopeClass(accent: string): string {
  let hash = 2166136261;
  for (let i = 0; i < accent.length; i++) {
    hash ^= accent.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `mc-a-${(hash >>> 0).toString(36)}`;
}

const TOP_LEVEL_PROP_REDIRECTS: Record<string, string> = {
  theme: "theme",
  "data-mc-theme": "theme",
  preset: "preset",
  "data-mc-preset": "preset",
  accent: "accent",
  density: "density",
  annotations: "annotations",
};

const componentCache = new Map<string, ComponentType<Record<string, unknown>>>();

let reactRuntime:
  | Promise<{
      createElement: typeof import("react").createElement;
      renderToStaticMarkup: typeof import("react-dom/server").renderToStaticMarkup;
    }>
  | undefined;

let annotationsRuntime:
  | Promise<{
      Threshold: ComponentType<Record<string, unknown>>;
      TargetZone: ComponentType<Record<string, unknown>>;
      Marker: ComponentType<Record<string, unknown>>;
      Callout: ComponentType<Record<string, unknown>>;
    }>
  | undefined;

let themeRuntime:
  | Promise<{
      defineTheme: (spec: { extends?: RenderPreset; accent?: string; dark?: "auto" | false }) => {
        readonly vars: Readonly<Record<string, string>>;
        readonly darkVars: Readonly<Record<string, string>>;
      };
    }>
  | undefined;

function loadReact(): NonNullable<typeof reactRuntime> {
  reactRuntime ??= Promise.all([import("react"), import("react-dom/server")]).then(
    ([react, server]) => ({
      createElement: react.createElement,
      renderToStaticMarkup: server.renderToStaticMarkup,
    }),
  );
  return reactRuntime;
}

function loadAnnotations(): NonNullable<typeof annotationsRuntime> {
  annotationsRuntime ??= import("@microcharts/react/annotations").then((mod) => ({
    Threshold: mod.Threshold as unknown as ComponentType<Record<string, unknown>>,
    TargetZone: mod.TargetZone as unknown as ComponentType<Record<string, unknown>>,
    Marker: mod.Marker as unknown as ComponentType<Record<string, unknown>>,
    Callout: mod.Callout as unknown as ComponentType<Record<string, unknown>>,
  }));
  return annotationsRuntime;
}

function loadTheme(): NonNullable<typeof themeRuntime> {
  themeRuntime ??= import("@microcharts/react/theme").then((mod) => ({
    defineTheme: mod.defineTheme,
  }));
  return themeRuntime;
}

async function loadComponent(
  slug: string,
  importPath: string,
  name: string,
): Promise<ComponentType<Record<string, unknown>>> {
  const cached = componentCache.get(slug);
  if (cached) return cached;
  const mod = (await import(importPath)) as Record<string, unknown>;
  const Comp = mod[name];
  if (typeof Comp !== "function")
    throw new Error(`render_microchart: "${name}" not exported from ${importPath}`);
  const typed = Comp as ComponentType<Record<string, unknown>>;
  componentCache.set(slug, typed);
  return typed;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Extract the accessible summary from rendered markup.
 *
 * No `id` ⇒ `aria-label`; with `id` ⇒ join `<title>`/`<desc>` referenced by
 * `aria-labelledby`. Built with a single linear scan (zero dynamic `RegExp`),
 * so arbitrary `id` characters (`(`, `[`, `.*`, `$`, `&`, `"`) never throw or
 * trigger ReDoS.
 */
function extractSummary(markup: string): string {
  const label = /aria-label="([^"]*)"/.exec(markup);
  if (label?.[1]) return decodeEntities(label[1]);

  const labelledBy = /aria-labelledby="([^"]*)"/.exec(markup)?.[1];
  if (labelledBy) {
    const byId = new Map<string, string>();
    for (const m of markup.matchAll(/<(?:title|desc)\b([^>]*)>([^<]*)<\/(?:title|desc)>/g)) {
      const idMatch = /\bid="([^"]*)"/.exec(m[1]!);
      if (idMatch?.[1] && m[2]) byId.set(idMatch[1], m[2]);
    }
    const parts = labelledBy
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => byId.get(id) ?? "")
      .filter(Boolean);
    if (parts.length > 0) return decodeEntities(parts.join(" "));
  }

  const title = /<title[^>]*>([^<]*)<\/title>/.exec(markup);
  return title?.[1] ? decodeEntities(title[1]) : "";
}

function extractSize(rootTag: string): { width: number; height: number } {
  const w = /\bwidth="(-?[\d.]+)"/.exec(rootTag)?.[1];
  const h = /\bheight="(-?[\d.]+)"/.exec(rootTag)?.[1];
  if (w !== undefined && h !== undefined) return { width: Number(w), height: Number(h) };
  const vb = /\bviewBox="[\d.-]+ [\d.-]+ (-?[\d.]+) (-?[\d.]+)"/.exec(rootTag);
  return { width: Number(vb?.[1] ?? 0), height: Number(vb?.[2] ?? 0) };
}

function sizeOf(value: unknown): number {
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    throw new Error("render_microchart: props/data must be plain JSON (a cycle was found)");
  }
}

/** Expand compound catalog prop names like `"xLabel / yLabel"` into individual keys. */
function declaredPropsMap(entry: ChartEntry): Map<string, ChartProp> {
  const map = new Map<string, ChartProp>();
  for (const p of [...catalog.sharedProps, ...entry.props]) {
    const names = p.name.includes("/") ? p.name.split(/\s*\/\s*/).filter(Boolean) : [p.name];
    for (const n of names) map.set(n, p);
  }
  return map;
}

function missingRequired(entry: ChartEntry, props: Record<string, unknown>): string[] {
  return entry.props
    .filter((p) => p.required && !p.interactive && props[p.name] === undefined)
    .map((p) => p.name);
}

function splitTopLevel(type: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < type.length; i++) {
    const ch = type[i];
    if (ch === "(" || ch === "[" || ch === "{" || ch === "<") depth++;
    else if (ch === ")" || ch === "]" || ch === "}" || ch === ">") depth--;
    else if (ch === sep && depth === 0) {
      out.push(type.slice(start, i));
      start = i + 1;
    }
  }
  out.push(type.slice(start));
  return out;
}

function alternatives(type: string): string[] {
  return splitTopLevel(type, "|");
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Named catalog data-shape aliases expanded for element/object validation. */
const NAMED_TYPES: Record<string, string> = {
  TimeInRangeDatum:
    "{ severeBelow?: number; below: number; in: number; above: number; severeAbove?: number }",
  RawPair: "{ p: number; outcome: number | boolean }",
  BinnedRow: "{ predicted: number; observed: number; count: number }",
  Span: "{ label: string; start: number; duration: number; depth: number; parent?: number | string; critical?: boolean }",
};

/** Known array-valued keys inside shorthand object shapes (`{ label; values }[]`, etc.). */
const ARRAY_VALUED_KEYS = new Set(["values", "events", "demand", "supply", "labels", "counts"]);

function splitObjectFields(inner: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "(" || ch === "[" || ch === "{" || ch === "<") depth++;
    else if (ch === ")" || ch === "]" || ch === "}" || ch === ">") depth--;
    else if ((ch === ";" || ch === ",") && depth === 0) {
      const part = inner.slice(start, i).trim();
      if (part) out.push(part);
      start = i + 1;
    }
  }
  const last = inner.slice(start).trim();
  if (last) out.push(last);
  return out;
}

/**
 * Validate `value` against a catalog TypeScript type expression.
 * Returns `null` when valid, or a short reason string on mismatch.
 */
function checkTypeExpr(
  rawType: string,
  value: unknown,
  allowNullInNumberArray = false,
): string | null {
  let t = rawType.trim();
  if (!t || t === "unknown" || t === "any" || t === "per chart") return null;

  // Strip leading `readonly `
  if (t.startsWith("readonly ")) t = t.slice(9).trim();

  // Strip outer parentheses wrapping the whole expression: `(number | null)`
  while (t.startsWith("(") && t.endsWith(")")) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === "(") depth++;
      else if (t[i] === ")") {
        depth--;
        if (depth === 0 && i < t.length - 1) {
          wrapsAll = false;
          break;
        }
      }
    }
    if (!wrapsAll) break;
    t = t.slice(1, -1).trim();
  }

  // Named aliases (e.g. `TimeInRangeDatum`, `Span`)
  if (NAMED_TYPES[t]) return checkTypeExpr(NAMED_TYPES[t]!, value, allowNullInNumberArray);

  // Union: `A | B`
  const alts = alternatives(t)
    .map((a) => a.trim())
    .filter((a) => a && !a.includes("=>") && a !== "fn");
  if (alts.length > 1) {
    let firstReason: string | null = null;
    for (const alt of alts) {
      const err = checkTypeExpr(alt, value, allowNullInNumberArray);
      if (err === null) return null;
      firstReason ??= err;
    }
    return firstReason ?? `expected ${rawType}`;
  }
  if (alts.length === 1 && alts[0] !== t) {
    return checkTypeExpr(alts[0]!, value, allowNullInNumberArray);
  }

  // String literal: `"smooth"` or `'smooth'`
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    const lit = t.slice(1, -1);
    return value === lit ? null : `expected ${t}`;
  }

  // Number literal: `0`, `1`, `3`, `5`
  if (/^-?\d+(?:\.\d+)?$/.test(t)) {
    return value === Number(t) ? null : `expected ${t}`;
  }

  // Boolean literals & null
  if (t === "false") return value === false ? null : "expected false";
  if (t === "true") return value === true ? null : "expected true";
  if (t === "null") return value === null ? null : "expected null";

  // Primitives
  if (t === "number") return typeof value === "number" ? null : "expected number";
  if (t === "boolean") return typeof value === "boolean" ? null : "expected boolean";
  if (t === "string") return typeof value === "string" ? null : "expected string";
  if (t === "Date")
    return typeof value === "string" || value instanceof Date ? null : "expected ISO date string";

  // Plain object types (`CSSProperties`, `Intl.NumberFormatOptions`, `Record<...>`)
  if (t === "CSSProperties" || t === "Intl.NumberFormatOptions" || t.startsWith("Record<")) {
    return isPlainObject(value) ? null : `expected an object (${t})`;
  }

  // Array: `T[]`
  if (t.endsWith("[]")) {
    if (!Array.isArray(value)) return `expected ${rawType}`;
    const elemType = t.slice(0, -2).trim();
    const allowNull = allowNullInNumberArray || elemType === "number";
    for (let i = 0; i < value.length; i++) {
      const el = value[i];
      if (allowNull && elemType === "number" && el === null) continue;
      const err = checkTypeExpr(elemType, el, false);
      if (err !== null) {
        return `element [${i}] invalid (${err})`;
      }
    }
    return null;
  }

  // Tuple: `[T1, T2, ...]` (also handles `[min, max]` from sharedProps)
  if (t.startsWith("[") && t.endsWith("]")) {
    const items = splitTopLevel(t.slice(1, -1), ",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!Array.isArray(value) || value.length !== items.length) {
      return `expected a ${items.length}-element tuple ${t}`;
    }
    for (let i = 0; i < items.length; i++) {
      const itemType = items[i] === "min" || items[i] === "max" ? "number" : items[i]!;
      const err = checkTypeExpr(itemType, value[i], false);
      if (err !== null) return `tuple index [${i}] invalid (${err})`;
      if ((items[i] === "min" || items[i] === "max") && !Number.isFinite(value[i] as number)) {
        return `tuple index [${i}] must be a finite number`;
      }
    }
    return null;
  }

  // Object shape: `{ label; value }` or `{ x: number; y?: number }`
  if (t.startsWith("{") && t.endsWith("}")) {
    if (!isPlainObject(value)) return `expected an object matching ${t}`;
    const fields = splitObjectFields(t.slice(1, -1));
    for (const f of fields) {
      const m = /^([a-zA-Z0-9_]+)(\?)?(?:\s*:\s*(.+))?$/.exec(f);
      if (!m) continue;
      const key = m[1]!;
      const optional = m[2] === "?";
      const fieldType = m[3]?.trim();
      const fieldVal = value[key];

      if (fieldVal === undefined) {
        if (!optional) return `missing required key \`${key}\``;
        continue;
      }
      if (fieldVal === null) {
        if (fieldType && /\bnull\b/.test(fieldType)) continue;
        if (!optional) return `key \`${key}\` cannot be null`;
        continue;
      }
      if (fieldType) {
        const err = checkTypeExpr(fieldType, fieldVal, false);
        if (err !== null) return `key \`${key}\` invalid (${err})`;
      } else if (ARRAY_VALUED_KEYS.has(key) && !Array.isArray(fieldVal)) {
        return `key \`${key}\` must be an array`;
      }
    }
    return null;
  }

  // Unrecognized domain alias (permissive fallback so we never false-reject)
  return null;
}

function describeValue(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "an array";
  return typeof v;
}

/** Validate both chart-specific props and sharedProps against catalog types. */
function typeMismatches(entry: ChartEntry, props: Record<string, unknown>): string[] {
  const declared = declaredPropsMap(entry);
  const wrong: string[] = [];

  for (const [name, value] of Object.entries(props)) {
    if (value === undefined) continue;
    const p = declared.get(name);
    if (!p || p.interactive) continue;
    // `width`/`height`/`size` have dedicated positive-finite checks below;
    // skip `data` if it fell through to the generic sharedProps description.
    if (name === "width" || name === "height" || name === "size") continue;
    if (name === "data" && p.type.includes("per-chart shape")) continue;

    const err = checkTypeExpr(p.type, value);
    if (err !== null) {
      wrong.push(`\`${name}\` must be ${p.type.trim()}, got ${describeValue(value)} (${err})`);
    }
  }
  return wrong;
}

/** Static entry over JSON — reject functions, children, interactive-only props. */
function unsupportedProps(entry: ChartEntry, props: Record<string, unknown>): string[] {
  const declared = declaredPropsMap(entry);
  const out: string[] = [];

  if (props.children !== undefined)
    out.push(
      "`children` — React children cannot cross JSON; use the top-level `annotations` parameter for Threshold, TargetZone, Marker, and Callout",
    );
  for (const name of ["strings", "seriesStrings"])
    if (props[name] !== undefined)
      out.push(
        `\`${name}\` — a table of functions; pass \`locale\` for number formatting, or set \`summary\` to supply the sentence yourself`,
      );

  for (const [name, value] of Object.entries(props)) {
    if (value === undefined) continue;
    const p = declared.get(name);
    if (!p) continue;
    if (p.interactive) {
      out.push(`\`${name}\` — interactive-only; this tool renders the static chart`);
      continue;
    }
    const alts = alternatives(p.type);
    if (alts.length > 0 && alts.every((a) => a.includes("=>")))
      out.push(`\`${name}\` — a function, which cannot cross JSON`);
  }
  return out;
}

/** Reject hallucinated or typo prop names with actionable closest-match hints. */
function unknownProps(entry: ChartEntry, props: Record<string, unknown>): string[] {
  const declared = declaredPropsMap(entry);
  const validNames = [...declared.entries()].filter(([, p]) => !p.interactive).map(([n]) => n);
  const out: string[] = [];

  for (const [name, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (declared.has(name) || name === "children") continue;

    const topLevel = TOP_LEVEL_PROP_REDIRECTS[name];
    if (topLevel) {
      out.push(`\`${name}\` — pass top-level \`${topLevel}\` instead of putting it in \`props\``);
      continue;
    }
    if (name === "smooth" && declared.has("curve")) {
      out.push('`smooth` — unknown prop; did you mean `curve: "smooth"`?');
      continue;
    }
    const hint = closestName(name, validNames);
    out.push(
      hint
        ? `\`${name}\` — unknown prop on ${entry.name}; did you mean \`${hint}\`?`
        : `\`${name}\` — unknown prop on ${entry.name}`,
    );
  }
  return out;
}

function validateAnnotations(entry: ChartEntry, annotations: readonly RenderAnnotation[]): void {
  if (!ANNOTATION_HOST_SET.has(entry.slug)) {
    throw new Error(
      `render_microchart: "${entry.slug}" does not host annotations. ` +
        `Supported annotation hosts (${ANNOTATION_HOSTS.length}): ${ANNOTATION_HOSTS.join(", ")}.`,
    );
  }
  for (let i = 0; i < annotations.length; i++) {
    const a = annotations[i];
    if (!a || typeof a !== "object") {
      throw new Error(`render_microchart: annotations[${i}] must be an object.`);
    }
    if (a.color !== undefined && !isSafeCssColor(a.color)) {
      throw new Error(
        `render_microchart: annotations[${i}] has invalid \`color\` (${JSON.stringify(a.color)}) — pass a plain CSS color string.`,
      );
    }
    if (a.label !== undefined && typeof a.label !== "string") {
      throw new Error(`render_microchart: annotations[${i}] \`label\` must be a string.`);
    }
    switch (a.type) {
      case "threshold":
        if (typeof a.y !== "number" || !Number.isFinite(a.y)) {
          throw new Error(
            `render_microchart: annotations[${i}] (threshold) needs a finite numeric \`y\`.`,
          );
        }
        break;
      case "target-zone":
        if (
          !Array.isArray(a.y) ||
          a.y.length !== 2 ||
          typeof a.y[0] !== "number" ||
          typeof a.y[1] !== "number" ||
          !Number.isFinite(a.y[0]) ||
          !Number.isFinite(a.y[1])
        ) {
          throw new Error(
            `render_microchart: annotations[${i}] (target-zone) needs \`y: [min, max]\` of finite numbers.`,
          );
        }
        break;
      case "marker":
        if (typeof a.x !== "number" || !Number.isFinite(a.x)) {
          throw new Error(
            `render_microchart: annotations[${i}] (marker) needs a finite numeric \`x\`.`,
          );
        }
        break;
      case "callout":
        if (typeof a.x !== "number" || !Number.isFinite(a.x)) {
          throw new Error(
            `render_microchart: annotations[${i}] (callout) needs a finite numeric \`x\`.`,
          );
        }
        if (a.y !== undefined && (typeof a.y !== "number" || !Number.isFinite(a.y))) {
          throw new Error(
            `render_microchart: annotations[${i}] (callout) \`y\` must be a finite number.`,
          );
        }
        if (typeof a.label !== "string" || !a.label.trim()) {
          throw new Error(
            `render_microchart: annotations[${i}] (callout) needs a non-empty \`label\`.`,
          );
        }
        break;
      default:
        throw new Error(
          `render_microchart: annotations[${i}] has unknown type ${JSON.stringify((a as { type?: unknown }).type)} ` +
            '— expected "threshold", "target-zone", "marker", or "callout".',
        );
    }
  }
}

export async function renderChart(input: RenderInput): Promise<RenderResult> {
  const {
    type,
    data,
    props = {},
    format = "svg",
    theme = "auto",
    preset,
    accent,
    density,
    annotations,
  } = input;

  const entry = getEntry(type);
  if (!entry) throw new Error(unknownChartMessage(type, "render_microchart: unknown chart"));
  if (entry.status !== "stable")
    throw new Error(`render_microchart: "${entry.slug}" is not a stable, renderable chart`);

  if (!VALID_THEMES.has(theme)) {
    throw new Error(
      `render_microchart: invalid \`theme\` (${JSON.stringify(theme)}) — expected "auto", "light", or "dark".`,
    );
  }
  if (preset !== undefined && !VALID_PRESETS.has(preset)) {
    throw new Error(
      `render_microchart: invalid \`preset\` (${JSON.stringify(preset)}) — expected one of: modern, editorial, mono, vivid, print, eink.`,
    );
  }
  if (accent !== undefined && !isSafeCssColor(accent)) {
    throw new Error(
      `render_microchart: invalid \`accent\` (${JSON.stringify(accent)}) — pass a CSS color or hex string like "#7c3aed".`,
    );
  }
  if (
    density !== undefined &&
    (typeof density !== "number" || !Number.isFinite(density) || density <= 0)
  ) {
    throw new Error(
      `render_microchart: invalid \`density\` (${JSON.stringify(density)}) — must be a positive, finite number (e.g. 0.8–1.5).`,
    );
  }
  if (data !== undefined && props.data !== undefined) {
    throw new Error(
      `render_microchart: "${entry.slug}" received both top-level \`data\` and \`props.data\` — pass series data in one place only.`,
    );
  }

  const finalProps: Record<string, unknown> = {
    ...(data !== undefined ? { data } : {}),
    ...props,
  };

  // `data` gets the roomy cap wherever the caller put it; everything else stays small.
  const { data: series, ...config } = finalProps;
  if (Array.isArray(series) && series.length > MAX_DATA_POINTS)
    throw new Error(`render_microchart: data exceeds ${MAX_DATA_POINTS} points`);
  if (sizeOf(series) > MAX_DATA_BYTES)
    throw new Error(`render_microchart: data exceeds ${MAX_DATA_BYTES / 1000} kB`);
  if (sizeOf(config) > MAX_PROPS_BYTES)
    throw new Error("render_microchart: props payload too large");

  if (annotations && annotations.length > 0) {
    validateAnnotations(entry, annotations);
  }

  const missing = missingRequired(entry, finalProps);
  if (missing.length > 0)
    throw new Error(
      `render_microchart: "${entry.slug}" needs ${missing.map((m) => `\`${m}\``).join(", ")}. ` +
        `Data shape: ${entry.dataShape}. ` +
        `Call get_microchart("${entry.slug}") for a ready-to-render \`sample\`.`,
    );

  const unsupported = unsupportedProps(entry, finalProps);
  if (unsupported.length > 0)
    throw new Error(
      `render_microchart: these props can't cross a tool call — ${unsupported.join("; ")}. ` +
        "Drop them, or import the component and pass them in your own code.",
    );

  const unknown = unknownProps(entry, finalProps);
  if (unknown.length > 0)
    throw new Error(
      `render_microchart: "${entry.slug}" — ${unknown.join("; ")}. ` +
        `Call get_microchart("${entry.slug}") to see every supported prop.`,
    );

  const wrong = typeMismatches(entry, finalProps);
  if (wrong.length > 0)
    throw new Error(
      `render_microchart: "${entry.slug}" — ${wrong.join("; ")}. Data shape: ${entry.dataShape}. ` +
        `Call get_microchart("${entry.slug}") for a ready-to-render \`sample\`.`,
    );

  for (const side of ["width", "height", "size"] as const) {
    const v = finalProps[side];
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v <= 0))
      throw new Error(
        `render_microchart: "${entry.slug}" was given an invalid \`${side}\` (${JSON.stringify(v)}) — ` +
          "a box must be a positive, finite number.",
      );
  }

  // Non-fatal warnings for authored max box guidance.
  const warnings: string[] = [];
  if (
    entry.maxWidth !== undefined &&
    typeof finalProps.width === "number" &&
    finalProps.width > entry.maxWidth
  ) {
    warnings.push(
      `width (${finalProps.width}) exceeds ${entry.name}'s authored maxWidth (${entry.maxWidth}) — past it geometry stops scaling and extra box is whitespace; scale with CSS instead.`,
    );
  }
  if (
    entry.maxHeight !== undefined &&
    typeof finalProps.height === "number" &&
    finalProps.height > entry.maxHeight
  ) {
    warnings.push(
      `height (${finalProps.height}) exceeds ${entry.name}'s authored maxHeight (${entry.maxHeight}) — scale with CSS instead.`,
    );
  }

  // Lazily load React, the chart component, and (only when requested) theme/annotations.
  const [{ createElement, renderToStaticMarkup }, Comp, compiledTheme, annMod] = await Promise.all([
    loadReact(),
    loadComponent(entry.slug, entry.staticImport, entry.name),
    accent !== undefined
      ? loadTheme().then(({ defineTheme }) =>
          defineTheme({
            ...(preset ? { extends: preset } : {}),
            accent: accent.trim(),
            dark: theme === "light" ? false : "auto",
          }),
        )
      : Promise.resolve(undefined),
    annotations && annotations.length > 0 ? loadAnnotations() : Promise.resolve(undefined),
  ]);

  const accentVars = compiledTheme
    ? { light: { ...compiledTheme.vars }, dark: { ...compiledTheme.darkVars } }
    : undefined;

  // Apply density (and accent vars in bare mode) onto a shallow copy of props.style.
  let renderProps = finalProps;
  const extraStyle: Record<string, string> = {};
  if (density !== undefined) extraStyle["--mc-density"] = String(density);
  if (format === "bare" && accentVars) {
    Object.assign(
      extraStyle,
      theme === "dark" ? { ...accentVars.light, ...accentVars.dark } : accentVars.light,
    );
  }
  if (Object.keys(extraStyle).length > 0) {
    const existing = isPlainObject(finalProps.style)
      ? (finalProps.style as CSSProperties)
      : undefined;
    renderProps = {
      ...finalProps,
      style: { ...extraStyle, ...existing } as CSSProperties,
    };
  }

  const annotationEls: ReactElement[] = [];
  if (annotations && annMod) {
    for (let i = 0; i < annotations.length; i++) {
      const a = annotations[i]!;
      switch (a.type) {
        case "threshold":
          annotationEls.push(
            createElement(annMod.Threshold, {
              key: i,
              y: a.y,
              ...(a.label !== undefined ? { label: a.label } : {}),
              ...(a.color !== undefined ? { color: a.color } : {}),
            }),
          );
          break;
        case "target-zone":
          annotationEls.push(
            createElement(annMod.TargetZone, {
              key: i,
              y: a.y,
              ...(a.label !== undefined ? { label: a.label } : {}),
              ...(a.color !== undefined ? { color: a.color } : {}),
            }),
          );
          break;
        case "marker":
          annotationEls.push(
            createElement(annMod.Marker, {
              key: i,
              x: a.x,
              ...(a.label !== undefined ? { label: a.label } : {}),
              ...(a.color !== undefined ? { color: a.color } : {}),
              ...(a.celebrate !== undefined ? { celebrate: a.celebrate } : {}),
            }),
          );
          break;
        case "callout":
          annotationEls.push(
            createElement(annMod.Callout, {
              key: i,
              x: a.x,
              ...(a.y !== undefined ? { y: a.y } : {}),
              label: a.label,
              ...(a.color !== undefined ? { color: a.color } : {}),
            }),
          );
          break;
      }
    }
  }

  let markup: string;
  try {
    markup = renderToStaticMarkup(
      annotationEls.length > 0
        ? createElement(Comp, renderProps, ...annotationEls)
        : createElement(Comp, renderProps),
    );
  } catch (err) {
    throw new Error(
      `render_microchart: ${entry.name} failed to render — ${(err as Error).message}`,
      { cause: err },
    );
  }

  if (markup.length > MAX_OUTPUT_BYTES)
    throw new Error(
      `render_microchart: "${entry.slug}" produced ${Math.round(markup.length / 1000)} kB of markup ` +
        `(limit ${MAX_OUTPUT_BYTES / 1000} kB) — a microchart is a word-sized mark; send fewer points.`,
    );

  const rootTag = /^<[a-zA-Z][^>]*>/.exec(markup)?.[0] ?? "";
  const rootIsSvg = rootTag.startsWith("<svg");
  const summary = extractSummary(markup);
  const { width, height } = extractSize(rootTag);

  if (rootIsSvg && !(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0))
    throw new Error(
      `render_microchart: "${entry.slug}" produced an invalid ${width}×${height} box — ` +
        "check that `width`/`height` and any domain props are positive, finite numbers.",
    );

  // Build root-tag attributes to inject (xmlns, explicit theme, preset, accent scope class).
  const accentClass =
    format === "svg" && accentVars && accent ? accentScopeClass(accent.trim()) : undefined;
  if (accentClass) {
    const rootEnd = markup.indexOf(">");
    const head = markup.slice(0, rootEnd);
    const classMatch = /\bclass="([^"]*)"/.exec(head);
    if (classMatch) {
      const updated = `${head.slice(0, classMatch.index)}class="${classMatch[1]} ${accentClass}"${head.slice(classMatch.index + classMatch[0].length)}`;
      markup = updated + markup.slice(rootEnd);
    } else {
      const firstSpaceOrEnd = /^<[a-zA-Z]+/.exec(markup)?.[0].length ?? 0;
      markup =
        markup.slice(0, firstSpaceOrEnd) +
        ` class="${accentClass}"` +
        markup.slice(firstSpaceOrEnd);
    }
  }

  const rootAdditions: string[] = [];
  if (rootIsSvg && !/\bxmlns=/.test(rootTag))
    rootAdditions.push('xmlns="http://www.w3.org/2000/svg"');
  if (theme !== "auto" && !/\bdata-mc-theme=/.test(rootTag))
    rootAdditions.push(`data-mc-theme="${theme}"`);
  if (preset !== undefined && !/\bdata-mc-preset=/.test(rootTag))
    rootAdditions.push(`data-mc-preset="${preset}"`);

  if (rootAdditions.length > 0) {
    const firstSpaceOrEnd = /^<[a-zA-Z]+/.exec(markup)?.[0].length ?? 0;
    markup =
      markup.slice(0, firstSpaceOrEnd) +
      " " +
      rootAdditions.join(" ") +
      markup.slice(firstSpaceOrEnd);
  }

  // Self-contained: embed per-chart pruned stylesheet.
  if (format === "svg") {
    const style = buildEmbeddedCss(STYLES_DATA, markup, {
      isSvg: rootIsSvg,
      theme,
      preset,
      accentVars,
      accentClass,
    });
    if (rootIsSvg) {
      const tagEnd = markup.indexOf(">") + 1;
      markup = markup.slice(0, tagEnd) + style + markup.slice(tagEnd);
    } else {
      markup = style + markup;
    }
  }

  return {
    svg: markup,
    mimeType: rootIsSvg ? "image/svg+xml" : "text/html",
    summary,
    width,
    height,
    library: LIBRARY_VERSION,
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}
