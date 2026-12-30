import type { Knob, KnobValue } from "@/lib/charts/types";
import {
  DEFAULT_FIXTURE,
  DEFAULT_LOCALE,
  DEFAULT_THEME,
  FIXTURES,
  FORMATS,
  LOCALES,
  THEMES,
  type Theme,
} from "./playground-options";

export interface PlaygroundUrlValues {
  mode: "static" | "interactive";
  theme: Theme;
  format: string;
  locale: string;
  fixture: string;
  animate: boolean;
  knobs: Record<string, KnobValue>;
}

export interface DecodedPlaygroundUrl {
  mode?: "static" | "interactive";
  theme?: Theme;
  format?: string;
  locale?: string;
  fixture?: string;
  animate?: boolean;
  knobs: Record<string, KnobValue>;
}

const VALID_THEMES = new Set<string>(THEMES);
const VALID_FORMATS = new Set<string>(FORMATS.map((f) => f.key));
const VALID_LOCALES = new Set<string>(LOCALES);
const VALID_FIXTURES = new Set<string>(FIXTURES.map((f) => f.key));
const DEFAULT_FORMAT = FORMATS[0]!.key;

/**
 * Serialize only non-default playground state into a query string (`?…`) so
 * every default chart URL stays clean and shareable links stay short.
 */
export function encodePlaygroundSearch(
  current: PlaygroundUrlValues,
  defaults: { mode: "static" | "interactive" },
  knobs: readonly Knob[],
): string {
  const params = new URLSearchParams();

  if (current.mode !== defaults.mode) params.set("mode", current.mode);
  if (current.theme !== DEFAULT_THEME) params.set("theme", current.theme);
  if (current.format !== DEFAULT_FORMAT) params.set("format", current.format);
  if (current.locale !== DEFAULT_LOCALE) params.set("locale", current.locale);
  if (current.fixture !== DEFAULT_FIXTURE) params.set("fixture", current.fixture);
  if (current.animate) params.set("animate", "1");

  for (const knob of knobs) {
    const val = current.knobs[knob.key];
    if (val === undefined || val === knob.init) continue;
    if (knob.kind === "toggle") {
      params.set(`k.${knob.key}`, val ? "1" : "0");
    } else {
      params.set(`k.${knob.key}`, String(val));
    }
  }

  const str = params.toString();
  return str ? `?${str}` : "";
}

/**
 * Parse and validate playground overrides from `location.search`. Invalid or
 * unknown parameters are silently ignored so crafted URLs never throw.
 */
export function decodePlaygroundSearch(
  search: string,
  knobs: readonly Knob[],
): DecodedPlaygroundUrl {
  const params = new URLSearchParams(search);
  const out: DecodedPlaygroundUrl = { knobs: {} };

  const mode = params.get("mode");
  if (mode === "static" || mode === "interactive") out.mode = mode;

  const theme = params.get("theme");
  if (theme && VALID_THEMES.has(theme)) out.theme = theme as Theme;

  const format = params.get("format");
  if (format && VALID_FORMATS.has(format)) out.format = format;

  const locale = params.get("locale");
  if (locale && VALID_LOCALES.has(locale)) out.locale = locale;

  const fixture = params.get("fixture");
  if (fixture && VALID_FIXTURES.has(fixture)) out.fixture = fixture;

  const animate = params.get("animate");
  if (animate === "1" || animate === "true") out.animate = true;
  else if (animate === "0" || animate === "false") out.animate = false;

  for (const knob of knobs) {
    const raw = params.get(`k.${knob.key}`);
    if (raw === null) continue;
    if (knob.kind === "toggle") {
      if (raw === "1" || raw === "true") out.knobs[knob.key] = true;
      else if (raw === "0" || raw === "false") out.knobs[knob.key] = false;
    } else if (knob.kind === "segmented") {
      if (knob.options.includes(raw)) out.knobs[knob.key] = raw;
    } else if (knob.kind === "range") {
      if (raw.trim() === "") continue;
      const n = Number(raw);
      if (Number.isFinite(n)) {
        const clamped = Math.min(knob.max, Math.max(knob.min, n));
        const step = knob.step && knob.step > 0 ? knob.step : 1;
        const snapped = knob.min + Math.round((clamped - knob.min) / step) * step;
        const decimals = (String(step).split(".")[1] ?? "").length;
        const clean = decimals > 0 ? Number(snapped.toFixed(decimals)) : snapped;
        out.knobs[knob.key] = Math.min(knob.max, Math.max(knob.min, clean));
      }
    }
  }

  return out;
}
