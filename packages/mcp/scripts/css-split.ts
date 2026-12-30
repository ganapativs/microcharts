/**
 * Pure gen-time CSS parser & splitter for `@microcharts/react`'s built
 * `dist/styles.css`.
 *
 * Splits the monolithic stylesheet (21 kB) into compact structured data so
 * `render_microchart` can emit valid standalone XML SVGs with ONLY the tokens
 * and rules each rendered chart actually uses (typically < 1.2 kB CSS instead
 * of 21 kB — ~95% smaller).
 *
 * Strips browser-interactive / inline-HTML-only constructs (`@property`,
 * `@keyframes`, `@supports`, `prefers-reduced-motion`, `[data-mc-host]`,
 * `[data-mc-active]`, `[data-mc-ui]`, `.mc-inline`, `.mc-group`,
 * `.mc-spark-readout`, `.mc-readout-rows`, `td:has(...)`, `.-live`,
 * `:focus-visible`) while preserving:
 *   - light / dark (`prefers-color-scheme: dark` + explicit `data-mc-theme`)
 *   - all 6 presets (`modern`, `editorial`, `mono`, `vivid`, `print`, `eink`)
 *     including `print`/`eink` dark twins
 *   - `@media (prefers-contrast: more)`
 *   - `@media (forced-colors: active)`
 *   - `@media print` (if present)
 *   - HTML chart rules (`.mc-delta`, `.mc-token-confidence`) in a separate bag
 */

import type { ExtractedStyles, PrunableRule, TokenTable } from "../src/types";

interface CssNode {
  kind: "at" | "rule";
  header: string;
  body: string;
  children?: CssNode[];
}

/** Skip a CSS string literal starting at `css[i]` (`"` or `'`). */
function skipString(css: string, start: number): number {
  const quote = css[start];
  let i = start + 1;
  while (i < css.length) {
    if (css[i] === "\\") {
      i += 2;
      continue;
    }
    if (css[i] === quote) return i + 1;
    i++;
  }
  return i;
}

/** Strip block comments `/* ... *\/` while respecting string literals. */
function stripComments(css: string): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '"' || ch === "'") {
      const end = skipString(css, i);
      out += css.slice(i, end);
      i = end;
      continue;
    }
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end === -1 ? css.length : end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Parse a CSS block body into top-level at-rules and style rules. */
function parseBlock(css: string): CssNode[] {
  const nodes: CssNode[] = [];
  let i = 0;
  const len = css.length;

  while (i < len) {
    while (i < len && /\s/.test(css[i]!)) i++;
    if (i >= len) break;

    const start = i;
    let paren = 0;
    let bracket = 0;

    while (i < len) {
      const ch = css[i]!;
      if (ch === '"' || ch === "'") {
        i = skipString(css, i);
        continue;
      }
      if (ch === "(") paren++;
      else if (ch === ")") paren = Math.max(0, paren - 1);
      else if (ch === "[") bracket++;
      else if (ch === "]") bracket = Math.max(0, bracket - 1);
      else if (paren === 0 && bracket === 0 && (ch === ";" || ch === "{")) break;
      i++;
    }

    if (i >= len) break;

    if (css[i] === ";") {
      // Statement at-rule like `@layer a,b,c;`
      nodes.push({ kind: "at", header: css.slice(start, i).trim(), body: "" });
      i++;
      continue;
    }

    // Found `{` — find matching `}`
    const header = css.slice(start, i).trim();
    const bodyStart = i + 1;
    let depth = 1;
    i++;
    while (i < len && depth > 0) {
      const ch = css[i]!;
      if (ch === '"' || ch === "'") {
        i = skipString(css, i);
        continue;
      }
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      i++;
    }
    const body = css.slice(bodyStart, i - 1).trim();

    if (header.startsWith("@")) {
      const lower = header.toLowerCase();
      const hasChildRules =
        lower.startsWith("@layer") || lower.startsWith("@media") || lower.startsWith("@supports");
      nodes.push({
        kind: "at",
        header,
        body,
        ...(hasChildRules ? { children: parseBlock(body) } : {}),
      });
    } else {
      nodes.push({ kind: "rule", header, body });
    }
  }
  return nodes;
}

/** Split top-level comma-separated list respecting `(...)`, `[...]`, quotes. */
function splitComma(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let paren = 0;
  let bracket = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"' || ch === "'") {
      i = skipString(text, i) - 1;
      continue;
    }
    if (ch === "(") paren++;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket = Math.max(0, bracket - 1);
    else if (ch === "," && paren === 0 && bracket === 0) {
      const s = text.slice(start, i).trim();
      if (s) parts.push(s);
      start = i + 1;
    }
  }
  const last = text.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

/** Parse CSS declarations (`--mc-foo: bar; ...`) into a key→value map. */
function parseDecls(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  let start = 0;
  let paren = 0;
  for (let i = 0; i <= body.length; i++) {
    const ch = body[i];
    if (ch === '"' || ch === "'") {
      i = skipString(body, i) - 1;
      continue;
    }
    if (ch === "(") paren++;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    if ((ch === ";" && paren === 0) || i === body.length) {
      const decl = body.slice(start, i).trim();
      start = i + 1;
      if (!decl) continue;
      const colon = decl.indexOf(":");
      if (colon === -1) continue;
      const prop = decl.slice(0, colon).trim();
      const val = decl.slice(colon + 1).trim();
      if (prop && val) out[prop] = val;
    }
  }
  return out;
}

/** Interactive / inline-HTML-only tokens that never apply to static renders. */
const DROPPED_SVG_TOKENS = new Set([
  "--mc-inline-nudge",
  "--mc-glyph-nudge",
  "--mc-surface",
  "--mc-surface-ink",
  "--mc-surface-edge",
  "--mc-surface-shadow",
  "--mc-duration",
  "--mc-easing",
]);

function filterTokens(decls: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(decls)) {
    if (!k.startsWith("--mc-") || DROPPED_SVG_TOKENS.has(k)) continue;
    out[k] = v;
  }
  return out;
}

const PRESET_NAMES = ["editorial", "mono", "vivid", "print", "eink"] as const;

function extractTokenLayer(nodes: CssNode[], tokens: TokenTable): void {
  for (const node of nodes) {
    if (
      node.kind === "at" &&
      /^@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/i.test(node.header)
    ) {
      for (const child of node.children ?? []) {
        if (child.kind !== "rule") continue;
        const decls = filterTokens(parseDecls(child.body));
        if (/:root\b/.test(child.header)) {
          Object.assign(tokens.dark, decls);
        } else {
          for (const preset of PRESET_NAMES) {
            if (new RegExp(`data-mc-(?:theme|preset)=["']?${preset}["']?\\]`).test(child.header)) {
              tokens.presetDark[preset] = { ...tokens.presetDark[preset], ...decls };
            }
          }
        }
      }
      continue;
    }

    if (node.kind !== "rule") continue;
    const sel = node.header;
    const decls = filterTokens(parseDecls(node.body));

    if (/:root\b/.test(sel)) {
      Object.assign(tokens.light, decls);
      continue;
    }
    // Explicit dark-scoped preset twins (`[data-mc-theme=dark] ... [data-mc-preset=print]`)
    if (/data-mc-theme=["']?dark["']?\]/.test(sel)) {
      let matchedPreset = false;
      for (const preset of PRESET_NAMES) {
        if (new RegExp(`data-mc-(?:theme|preset)=["']?${preset}["']?\\]`).test(sel)) {
          tokens.presetDark[preset] = { ...tokens.presetDark[preset], ...decls };
          matchedPreset = true;
        }
      }
      if (!matchedPreset) Object.assign(tokens.dark, decls);
      continue;
    }
    if (/data-mc-theme=["']?light["']?\]/.test(sel)) {
      Object.assign(tokens.light, decls);
      continue;
    }

    for (const preset of PRESET_NAMES) {
      if (new RegExp(`data-mc-(?:theme|preset)=["']?${preset}["']?\\]`).test(sel)) {
        tokens.presets[preset] = { ...tokens.presets[preset], ...decls };
      }
    }
  }
}

/** True when a selector belongs exclusively to interactive / browser-only chrome. */
function isDroppedSelector(sel: string): boolean {
  return (
    sel.includes("td:has(") ||
    sel.includes("data-mc-host") ||
    sel.includes("data-mc-active") ||
    sel.includes("data-mc-ui") ||
    sel.includes(".mc-inline") ||
    sel.includes(".mc-group") ||
    sel.includes(".mc-spark-readout") ||
    sel.includes(".mc-readout-rows") ||
    sel.includes(".mc-spark-interactive") ||
    sel.includes(".mc-minimap-live") ||
    sel.includes(".mc-tc-live") ||
    sel.includes("-live") ||
    sel.includes(".mc-hourglass-sand") ||
    sel.includes(".mc-status-halo") ||
    sel.includes(".mc-celebrate") ||
    sel.includes(":focus-visible")
  );
}

/** True when a selector styles one of the two HTML-rooted inline charts. */
function isHtmlChartSelector(sel: string): boolean {
  return sel.includes(".mc-delta") || sel.includes(".mc-token-confidence");
}

/** True when a body contains only animation / transition declarations. */
function isMotionOnlyBody(body: string): boolean {
  const decls = parseDecls(body);
  const keys = Object.keys(decls);
  return (
    keys.length > 0 &&
    keys.every(
      (k) =>
        k === "animation" ||
        k.startsWith("animation-") ||
        k === "transition" ||
        k.startsWith("transition-") ||
        k === "transform-box" ||
        k === "transform-origin",
    )
  );
}

/**
 * Expand comma-separated `:where(A, B, ...)` groups anywhere in a selector into
 * individual rules (e.g. `:where(.mc-trace,.mc-partition) :where(rect)` →
 * `:where(.mc-trace) :where(rect)` and `:where(.mc-partition) :where(rect)`),
 * so per-chart pruning drops unused branches individually and never ANDs across
 * comma-separated `:where(...)` alternatives.
 */
function expandWhereLists(selector: string): string[] {
  const trimmed = selector.trim();
  let i = 0;
  while (i < trimmed.length) {
    if (trimmed.startsWith(":where(", i)) {
      const open = i + 6;
      let depth = 1;
      let j = open + 1;
      while (j < trimmed.length && depth > 0) {
        const ch = trimmed[j]!;
        if (ch === '"' || ch === "'") {
          j = skipString(trimmed, j);
          continue;
        }
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        j++;
      }
      const inner = trimmed.slice(open + 1, j - 1);
      const parts = splitComma(inner);
      if (parts.length > 1) {
        const before = trimmed.slice(0, i);
        const after = trimmed.slice(j);
        return parts.flatMap((p) => expandWhereLists(`${before}:where(${p})${after}`));
      }
      i = j;
      continue;
    }
    i++;
  }
  return [trimmed];
}

/**
 * Rewrite ancestor-preset descendant selectors like
 * `:where([data-mc-preset=mono]) :where(.mc-root [data-mc-cat])` to also match
 * standalone SVGs where `data-mc-preset` sits directly on `.mc-root`.
 */
function normalizeStandalonePresetSelector(sel: string): string {
  const m = /^:where\(\[data-mc-preset=(["']?[a-z-]+["']?)\]\)\s+:where\(\.mc-root\s+(.+)\)$/.exec(
    sel,
  );
  if (!m) return sel;
  const presetVal = m[1]!.replace(/^["']|["']$/g, "");
  return `:where(.mc-root[data-mc-preset=${presetVal}] ${m[2]!})`;
}

function collectStyleRules(
  nodes: CssNode[],
  svgRules: PrunableRule[],
  htmlRules: PrunableRule[],
  seenSvg: Set<string>,
  media?: string,
): void {
  for (const node of nodes) {
    if (node.kind === "at") {
      const lower = node.header.toLowerCase();
      // Drop @property, @keyframes, @supports, @position-try, reduced-motion
      if (
        lower.startsWith("@property") ||
        lower.startsWith("@keyframes") ||
        lower.startsWith("@supports") ||
        lower.startsWith("@position-try")
      ) {
        continue;
      }
      if (lower.startsWith("@media")) {
        const cond = node.header.slice(6).trim();
        if (/prefers-reduced-motion/i.test(cond)) continue;
        // Keep prefers-contrast, forced-colors, print, etc.
        if (
          /prefers-contrast|forced-colors|\bprint\b/i.test(cond) &&
          node.children &&
          node.children.length > 0
        ) {
          collectStyleRules(node.children, svgRules, htmlRules, seenSvg, cond);
        }
        continue;
      }
      continue;
    }

    if (!node.body || isMotionOnlyBody(node.body)) continue;

    // Split comma-separated selectors, and unwrap `:where(a, b)` lists.
    const topSelectors = splitComma(node.header).flatMap(expandWhereLists);

    for (const rawSel of topSelectors) {
      const sel = normalizeStandalonePresetSelector(rawSel);
      if (isDroppedSelector(sel)) continue;
      // Strip `--mc-rest-opacity: 1` (only exists for interactive `:has([data-mc-active])`).
      if (node.body.replace(/\s+/g, "") === "--mc-rest-opacity:1") continue;

      const rule: PrunableRule = media
        ? { selector: sel, body: node.body, media }
        : { selector: sel, body: node.body };
      if (isHtmlChartSelector(sel)) {
        htmlRules.push(rule);
      } else {
        const dedupKey = `${media ?? ""}\0${sel.replace(/^:where\((.*)\)$/, "$1").replace(/["']/g, "")}\0${node.body}`;
        if (seenSvg.has(dedupKey)) continue;
        seenSvg.add(dedupKey);
        svgRules.push(rule);
      }
    }
  }
}

/**
 * Extract structured static SVG + HTML style data from built `dist/styles.css`.
 */
export function extractStyles(rawCss: string): ExtractedStyles {
  const clean = stripComments(rawCss);
  const topNodes = parseBlock(clean);

  const tokens: TokenTable = {
    light: {},
    dark: {},
    presets: {
      editorial: {},
      mono: {},
      vivid: {},
      print: {},
      eink: {},
    },
    presetDark: {},
  };
  const svgRules: PrunableRule[] = [];
  const htmlRules: PrunableRule[] = [];
  const seenSvg = new Set<string>();

  for (const node of topNodes) {
    if (node.kind !== "at") continue;
    const lower = node.header.toLowerCase();
    if (lower.startsWith("@property")) continue;
    if (lower === "@layer microcharts.tokens") {
      extractTokenLayer(node.children ?? [], tokens);
    } else if (
      lower === "@layer microcharts.base" ||
      lower === "@layer microcharts.charts" ||
      lower === "@layer microcharts.motion"
    ) {
      collectStyleRules(node.children ?? [], svgRules, htmlRules, seenSvg);
    } else if (
      lower.startsWith("@media") &&
      /prefers-contrast|forced-colors|\bprint\b/i.test(lower)
    ) {
      collectStyleRules(
        node.children ?? [],
        svgRules,
        htmlRules,
        seenSvg,
        node.header.slice(6).trim(),
      );
    }
  }

  return { tokens, svgRules, htmlRules };
}
