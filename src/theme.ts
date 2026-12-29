// @microcharts/react/theme — `defineTheme({ accent })` → `--mc-*` vars/style/css().
// CVD-safe cats + dark twins in OKLCH; valence hues fixed. Zero dependencies.

// The shipped default accent (= SEMANTIC.accent in core/color.ts). Inlined so
// this opt-in module pulls in nothing else; theme.test.ts guards the match.
const DEFAULT_ACCENT = "#1f6091";

/** Built-in bundle to start from before applying overrides. */
export type ThemePreset = "modern" | "editorial" | "mono" | "vivid" | "print" | "eink";

/** Dark-mode strategy: derive twins (`"auto"`), override some, or omit (`false`). */
export type DarkSpec = Partial<ThemeSpec> | "auto" | false;

/** The intent you describe; every field is optional and maps to one `--mc-*`. */
export interface ThemeSpec {
  /** Start from a preset bundle, then override. Folded into `vars` — no attribute needed. */
  extends?: ThemePreset;
  /** Brand emphasis colour. Seeds the derived palette + dark twins. */
  accent?: string;
  /** Primary data ink. */
  stroke?: string;
  /** Good-direction valence (kept on a CVD-safe bluish-green unless you set it). */
  positive?: string;
  /** Bad-direction valence (kept on a CVD-safe vermillion unless you set it). */
  negative?: string;
  /** No-valence marks and baselines. */
  neutral?: string;
  /** Normal-range / area shading. */
  band?: string;
  /** MoonPhase lit area. */
  moon?: string;
  /**
   * Categorical series palette. An array is used verbatim; a number derives that
   * many harmonized tones from `accent`. Omitted with an `accent` present (and
   * `derive` not `false`) derives six.
   */
  cat?: readonly string[] | number;
  /** Base font shorthand for chart text. */
  font?: string;
  /** Face for tabular figures + labels (defaults to `font`). */
  fontNumeric?: string;
  /** Label size (a CSS length, e.g. `"0.8em"`) — `--mc-label-size`. It reaches
   *  the readout chip and any chart text the library did not size itself. A
   *  chart that reserves a gutter for its label computes that size in geometry
   *  and pins it, so raise the floor there with the chart's `labelSize` PROP (a
   *  number, in viewBox units); this token cannot move a gutter. */
  labelSize?: string;
  /** Label weight. */
  labelWeight?: number | string;
  /** Base data stroke weight (maps to `--mc-stroke-width`). */
  strokeWidth?: number | string;
  /** Uniform density scalar — compact (`< 1`) vs comfortable (`> 1`). */
  density?: number;
  /** Small-multiple gap (a CSS length). */
  gap?: string;
  /** Motion duration (a CSS time). */
  duration?: string;
  /** Motion easing. */
  easing?: string;
  /** Readout-chip surface, ink, and edge. */
  surface?: string;
  surfaceInk?: string;
  surfaceEdge?: string;
  /** Ink for labels painted on top of saturated data fills. */
  onFill?: string;
  /**
   * Ink for labels painted on top of a CATEGORICAL fill (PartitionStrip). A
   * separate token from `onFill` because the categorical family is mid-tone by
   * construction where the semantic fills are deep, so the two want opposite
   * inks — see `--mc-on-cat` in styles.css.
   *
   * Left unset with a derived palette, the better of the two default inks is
   * chosen from the derived cats' own lightness. Set it explicitly if your
   * palette sits near the middle of the lightness range, where NEITHER ink
   * clears 4.5:1 on a label-bearing fill and the honest fix is a lighter or
   * darker categorical family rather than a different ink.
   */
  onCat?: string;
  /** Turn accent-seeded derivation on/off (defaults on when `accent` is set). */
  derive?: boolean;
  /** Dark-mode overrides. Defaults to `"auto"` — derived twins of every hex token. */
  dark?: DarkSpec;
}

type Vars = Record<string, string>;

/** The compiled theme: token maps plus ways to apply them. */
export interface Theme {
  /** Light-mode `--mc-*` properties. */
  readonly vars: Readonly<Vars>;
  /** Dark-mode `--mc-*` properties (empty when `dark` is `false`). */
  readonly darkVars: Readonly<Vars>;
  /** Alias of `vars`, ready for `style={theme.style}` or `<MicroProvider style>`. */
  readonly style: Readonly<Vars>;
  /** Serialize to CSS: `selector { … }` plus a `prefers-color-scheme: dark` twin. */
  css(selector?: string): string;
  /** Derive a new theme from this one with further overrides. */
  extend(spec: ThemeSpec): Theme;
  /** Same as `css(":root")`. */
  toString(): string;
}

// Preset bundles (mirror styles.css; theme.test.ts keeps them honest).
const MONO_CATS: Vars = Object.fromEntries([
  ["--mc-on-cat", "var(--mc-stroke)"],
  ...[28, 22, 16, 11, 7, 3].flatMap((p, i) => [
    [`--mc-cat-${i + 1}`, `color-mix(in oklab, var(--mc-stroke) ${p}%, transparent)`],
    [`--mc-on-cat-${i + 1}`, "var(--mc-stroke)"],
  ]),
]);
const PRESETS: Record<ThemePreset, Vars> = {
  modern: {},
  editorial: { "--mc-accent": "#a32236", "--mc-stroke-width": "1" },
  mono: {
    "--mc-positive": "var(--mc-stroke)",
    "--mc-negative": "var(--mc-stroke)",
    "--mc-accent": "var(--mc-stroke)",
    "--mc-neutral": "var(--mc-stroke)",
    "--mc-moon": "var(--mc-stroke)",
    ...MONO_CATS,
  },
  vivid: { "--mc-positive": "#057e5c", "--mc-negative": "#c8381b", "--mc-stroke-width": "2" },
  print: {
    "--mc-stroke": "#1a1a1a",
    "--mc-neutral": "#666666",
    "--mc-positive": "#0c6249",
    "--mc-negative": "#a33f22",
    "--mc-accent": "#14507a",
    "--mc-moon": "#7a5a12",
    "--mc-band": "color-mix(in oklab, #1a1a1a 9%, transparent)",
    "--mc-stroke-width": "1.25",
  },
  eink: {
    "--mc-stroke": "#000000",
    "--mc-positive": "#000000",
    "--mc-negative": "#595959",
    "--mc-neutral": "#666666",
    "--mc-accent": "#000000",
    "--mc-moon": "#000000",
    "--mc-band": "color-mix(in oklab, #000000 14%, transparent)",
    "--mc-stroke-width": "2",
    ...MONO_CATS,
  },
};
const PRESET_DARK: Partial<Record<ThemePreset, Vars>> = {
  editorial: { "--mc-accent": "#e06072" },
  print: {
    "--mc-stroke": "#e8e6e1",
    "--mc-neutral": "#9a958c",
    "--mc-positive": "#4aa588",
    "--mc-negative": "#e08a63",
    "--mc-accent": "#6aa9d3",
    "--mc-moon": "#e0be6f",
    "--mc-band": "color-mix(in oklab, #e8e6e1 9%, transparent)",
  },
  eink: {
    "--mc-stroke": "#ffffff",
    "--mc-positive": "#ffffff",
    "--mc-negative": "#b0b0b0",
    "--mc-neutral": "#808080",
    "--mc-accent": "#ffffff",
    "--mc-moon": "#ffffff",
    "--mc-band": "color-mix(in oklab, #ffffff 14%, transparent)",
  },
};

// sRGB ↔ OKLab (Björn Ottosson).
function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function toGamma(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}
function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1]!.length === 3 ? m[1]!.replace(/./g, (d) => d + d) : m[1]!;
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function toHex(r: number, g: number, b: number): string {
  const ch = (x: number) =>
    Math.round(Math.min(1, Math.max(0, x)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}
function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function oklabToRgb(okl: number, oka: number, okb: number): [number, number, number] {
  const l = (okl + 0.3963377774 * oka + 0.2158037573 * okb) ** 3;
  const m = (okl - 0.1055613458 * oka - 0.0638541728 * okb) ** 3;
  const s = (okl - 0.0894841775 * oka - 1.291485548 * okb) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

interface Oklch {
  L: number;
  C: number;
  H: number;
}
function hexToOklch(hex: string): Oklch | null {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const [L, a, b] = rgbToOklab(rgb[0], rgb[1], rgb[2]);
  return { L, C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180) / Math.PI };
}
/** OKLCH → hex, reducing chroma toward gray until the colour is inside sRGB. */
function oklchToHex({ L, C, H }: Oklch): string {
  const h = (H * Math.PI) / 180;
  const cos = Math.cos(h);
  const sin = Math.sin(h);
  const fits = (c: number): boolean =>
    oklabToRgb(L, c * cos, c * sin).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let c = C;
  if (!fits(c)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    c = lo;
  }
  const [r, g, b] = oklabToRgb(L, c * cos, c * sin);
  return toHex(r, g, b);
}

const isHex = (v: string): boolean => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());

/**
 * Dark twin of a light-mode colour: near-black ink lifts to a warm off-white;
 * mid-tones brighten for a dark surface while holding hue and chroma. Mirrors
 * the shape of the hand-tuned dark tokens; override any twin via `dark`.
 */
function darkTwin(hex: string): string {
  const c = hexToOklch(hex);
  if (!c) return hex;
  if (c.L < 0.35) return oklchToHex({ L: 0.94 - c.L * 0.12, C: Math.min(c.C, 0.015), H: c.H });
  return oklchToHex({ L: Math.min(0.82, Math.max(0.62, c.L + 0.18)), C: c.C * 0.94, H: c.H });
}

/**
 * Harmonized categorical palette seeded from `accent`: `n` hues rotated around
 * the wheel at a matte lightness/chroma, so series stay distinct but share the
 * house finish. Light mode alternates L 0.50 / 0.64 so every hue clears both
 * >= 4.5:1 on its own knockout ink and >= 3:1 against white across 360°.
 */
function deriveCats(accent: string, n: number, dark: boolean): string[] {
  const seed = hexToOklch(accent) ?? { L: 0.5, C: 0.11, H: 250 };
  const L = dark ? 0.72 : 0.57;
  const d = dark ? 0.05 : 0.07;
  return Array.from({ length: n }, (_, i) =>
    oklchToHex({ L: L + (i % 2 ? -d : d), C: 0.108, H: (seed.H + (i * 360) / (n || 1)) % 360 }),
  );
}

/** The two default categorical inks, mirroring `--mc-on-cat` / `--mc-on-fill`. */
const INK_DARK = "rgba(0, 0, 0, 0.9)";
const INK_LIGHT = "rgba(255, 255, 255, 0.96)";

const lum = (r: number, g: number, b: number) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/** Pick whichever of INK_DARK / INK_LIGHT has higher exact WCAG contrast on `hex`. */
function pickInk(hex: string): string {
  const rgb = parseHex(hex);
  if (!rgb) return INK_DARK;
  const bg = lum(rgb[0], rgb[1], rgb[2]);
  const cr = (v: number, a: number) => {
    const fg = lum(v * a + rgb[0] * (1 - a), v * a + rgb[1] * (1 - a), v * a + rgb[2] * (1 - a));
    return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
  };
  return cr(0, 0.9) >= cr(1, 0.96) ? INK_DARK : INK_LIGHT;
}

function setCats(out: Vars, cats: readonly string[], onCat?: string): void {
  cats.forEach((c, i) => {
    out[`--mc-cat-${i + 1}`] = c;
    out[`--mc-on-cat-${i + 1}`] = onCat ?? pickInk(c);
  });
  out["--mc-on-cat"] =
    onCat ??
    pickInk(cats.reduce((a, b) => ((hexToOklch(a)?.L ?? 1) < (hexToOklch(b)?.L ?? 1) ? a : b)));
}

const num = (v: number | string): string => (typeof v === "number" ? String(v) : v);

const FKEYS: (keyof ThemeSpec)[] = [
  "stroke",
  "positive",
  "negative",
  "neutral",
  "accent",
  "band",
  "moon",
  "font",
  "fontNumeric",
  "labelSize",
  "labelWeight",
  "strokeWidth",
  "density",
  "gap",
  "duration",
  "easing",
  "surface",
  "surfaceInk",
  "surfaceEdge",
  "onFill",
  "onCat",
];

/** Map a spec's colour/typography fields onto their `--mc-*` names (no derivation). */
function directVars(spec: ThemeSpec): Vars {
  const v: Vars = {};
  for (const k of FKEYS) {
    const val = spec[k];
    if (val !== undefined) {
      v["--mc-" + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())] = num(val as string | number);
    }
  }
  return v;
}

function serialize(selector: string, vars: Vars): string {
  const body = Object.entries(vars)
    .map(([k, val]) => `  ${k}: ${val};`)
    .join("\n");
  return `${selector} {\n${body}\n}`;
}

function build(spec: ThemeSpec): Theme {
  const derive = spec.derive ?? spec.accent !== undefined;
  const seedAccent = spec.accent ?? DEFAULT_ACCENT;
  const catCount = typeof spec.cat === "number" ? spec.cat : 6;
  const deriveCatsWanted =
    !Array.isArray(spec.cat) &&
    (typeof spec.cat === "number" || (spec.accent !== undefined && derive));

  // Light vars: preset base < derived cats < explicit fields (later wins).
  const preset = spec.extends ?? "modern";
  const vars: Vars = { ...PRESETS[preset] };

  if (Array.isArray(spec.cat)) {
    spec.cat.forEach((c, i) => (vars[`--mc-cat-${i + 1}`] = c));
  } else if (deriveCatsWanted) {
    setCats(vars, deriveCats(seedAccent, catCount, false), spec.onCat);
  }
  Object.assign(vars, directVars(spec));
  if (spec.onFill === undefined && vars["--mc-accent"] && isHex(vars["--mc-accent"])) {
    vars["--mc-on-fill"] = pickInk(vars["--mc-accent"]);
  }

  // Dark vars: preset dark twin + auto-twinned hex colours, then explicit overrides.
  const darkVars: Vars = {};
  if (spec.dark !== false) {
    for (const [k, val] of Object.entries(vars)) {
      if (isHex(val)) darkVars[k] = darkTwin(val);
    }
    if (PRESET_DARK[preset]) Object.assign(darkVars, PRESET_DARK[preset]);
    const darkOver = spec.dark && spec.dark !== "auto" ? directVars(spec.dark) : undefined;
    if (deriveCatsWanted) {
      setCats(darkVars, deriveCats(seedAccent, catCount, true), darkOver?.["--mc-on-cat"]);
    }
    if (darkOver) Object.assign(darkVars, darkOver);
    if (
      darkOver?.["--mc-on-fill"] === undefined &&
      darkVars["--mc-accent"] &&
      isHex(darkVars["--mc-accent"])
    ) {
      darkVars["--mc-on-fill"] = pickInk(darkVars["--mc-accent"]);
    }
  }

  const frozen = Object.freeze(vars);
  const frozenDark = Object.freeze(darkVars);

  const css = (selector = ":root"): string => {
    let out = serialize(selector, frozen);
    if (Object.keys(frozenDark).length) {
      out += `\n@media (prefers-color-scheme: dark) {\n${serialize(selector, frozenDark).replace(/^/gm, "  ")}\n}`;
    }
    return out;
  };

  return {
    vars: frozen,
    darkVars: frozenDark,
    style: frozen,
    css,
    toString: () => css(),
    extend: (over) => build(mergeSpecs(spec, over)),
  };
}

function mergeSpecs(base: ThemeSpec, over: ThemeSpec): ThemeSpec {
  const merged: ThemeSpec = { ...base, ...over };
  if (base.dark && over.dark && typeof base.dark === "object" && typeof over.dark === "object") {
    merged.dark = { ...base.dark, ...over.dark };
  }
  return merged;
}

/**
 * Compile a `ThemeSpec` into a {@link Theme}. Called with no accent it simply
 * echoes the fields you set; called with one it derives a full palette.
 */
export function defineTheme(spec: ThemeSpec = {}): Theme {
  return build(spec);
}
