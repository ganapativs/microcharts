import type { ExtractedStyles, PrunableRule, ThemePresetName } from "./types";

export type ThemeMode = "auto" | "light" | "dark";

export interface EmbedCssOptions {
  /** True for `<svg>` charts; false for inline HTML charts (`delta`, `token-confidence`). */
  isSvg: boolean;
  theme: ThemeMode;
  preset?: ThemePresetName | undefined;
  /** Compiled `defineTheme()` light/dark token overrides when custom `accent` is set. */
  accentVars?: { light: Record<string, string>; dark: Record<string, string> } | undefined;
  /** Short deterministic class added to the root element when custom `accent` is set. */
  accentClass?: string | undefined;
}

/** Split top-level comma-separated list respecting `(...)`, `[...]`, quotes. */
function splitTopLevelComma(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let paren = 0;
  let bracket = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < text.length) {
        if (text[i] === "\\") i += 2;
        else if (text[i] === q) break;
        else i++;
      }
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

/**
 * Extract top-level `:where(...)` and `:is(...)` inner lists and strip
 * `:where(...)`, `:is(...)`, and `:not(...)` from the outer selector string so
 * flat token/tag/attribute checks never AND across alternative branches or
 * match tags inside `:is(...)` / `:not(...)`.
 */
function extractFunctionalPseudo(selector: string): { outer: string; groups: string[] } {
  let outer = "";
  const groups: string[] = [];
  let i = 0;
  while (i < selector.length) {
    const m = /^:(where|is|not)\(/.exec(selector.slice(i));
    if (m) {
      const kind = m[1]!;
      const openIdx = i + m[0].length - 1;
      let depth = 1;
      let j = openIdx + 1;
      while (j < selector.length && depth > 0) {
        const ch = selector[j]!;
        if (ch === '"' || ch === "'") {
          const q = ch;
          j++;
          while (j < selector.length) {
            if (selector[j] === "\\") j += 2;
            else if (selector[j] === q) {
              j++;
              break;
            } else j++;
          }
          continue;
        }
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        j++;
      }
      const inner = selector.slice(openIdx + 1, j - 1);
      if (kind === "where" || kind === "is") groups.push(inner);
      outer += " ";
      i = j;
      continue;
    }
    outer += selector[i]!;
    i++;
  }
  return { outer, groups };
}

/** Match a flat selector fragment (no `:where` / `:is` / `:not` groups remaining). */
function matchesFlatTokens(s: string, markup: string): boolean {
  // 1. Class checks (other than `.mc-root`, which every SVG root carries).
  const classes = s.match(/\.mc-[a-z0-9-]+/g);
  if (classes) {
    for (const cls of classes) {
      if (cls === ".mc-root") continue;
      if (!markup.includes(cls.slice(1))) return false;
    }
  }

  // 2. Valued `data-mc-*` attributes: `[data-mc-ink=data]` or `[data-mc-cat="1"]`.
  const valuedAttrs = s.matchAll(/\[(data-mc-[a-z0-9-]+)=(?:"([^"]+)"|'([^']+)'|([^\]]+))\]/g);
  for (const m of valuedAttrs) {
    const attr = m[1]!;
    const val = m[2] ?? m[3] ?? m[4]!;
    if (!markup.includes(`${attr}="${val}"`)) return false;
  }

  // 3. Presence-only `data-mc-*` attributes: `[data-mc-cell-mix]`, `[data-mc-w]`, etc.
  const bareAttrs = s.matchAll(/\[(data-mc-[a-z0-9-]+)\]/g);
  for (const m of bareAttrs) {
    if (!markup.includes(`${m[1]!}=`)) return false;
  }

  // 4. Special attribute predicates used in `styles.css`.
  if (s.includes("[fill=none]") || s.includes('[fill="none"]')) {
    if (!markup.includes('fill="none"')) return false;
  }
  if (s.includes('width^="0."')) {
    if (!markup.includes('width="0.')) return false;
  }
  if (s.includes('height^="0."')) {
    if (!markup.includes('height="0.')) return false;
  }

  // 5. Direct element tag tokens (at start or after combinator/space).
  const tagMatches = s.matchAll(
    /(?:^|[\s(+>~,])(text|rect|line|circle|path|polyline|ellipse|polygon)(?=[\s[:.)+>~,]|$)/g,
  );
  for (const m of tagMatches) {
    if (!markup.includes(`<${m[1]!}`)) return false;
  }

  return true;
}

/**
 * Check whether a CSS selector can match any element in `markup`.
 *
 * Conservative: returns `true` whenever a selector *might* match, and `false`
 * only when a required class, attribute, or element tag is provably absent from
 * the rendered markup. Evaluates comma-separated `:where(...)` / `:is(...)`
 * branch lists with OR semantics so multi-chart and multi-tag selectors never
 * get dropped.
 */
function selectorMatchesMarkup(selector: string, markup: string): boolean {
  const trimmed = selector.trim();
  if (!trimmed || trimmed === ":where(.mc-root)") return true;

  const topBranches = splitTopLevelComma(trimmed);
  if (topBranches.length > 1) {
    return topBranches.some((b) => selectorMatchesMarkup(b, markup));
  }

  const { outer, groups } = extractFunctionalPseudo(trimmed);
  if (!matchesFlatTokens(outer, markup)) return false;

  for (const inner of groups) {
    const branches = splitTopLevelComma(inner);
    if (branches.length > 0 && !branches.some((b) => selectorMatchesMarkup(b, markup))) {
      return false;
    }
  }

  return true;
}

const VAR_REF_RE = /var\(\s*(--mc-[a-z0-9-]+)/g;

function collectVarRefs(text: string, out: Set<string>): void {
  for (const m of text.matchAll(VAR_REF_RE)) {
    out.add(m[1]!);
  }
}

function serializeVars(vars: Record<string, string>, needed: Set<string>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(vars)) {
    if (needed.has(k)) parts.push(`${k}:${v}`);
  }
  return parts.join(";");
}

function pruneRuleBody(body: string, needed: Set<string>): string {
  // For `:where(.mc-root)` inside `prefers-contrast:more`, prune unused `--mc-*` overrides
  // (e.g. `--mc-band` when the chart has no band).
  if (!body.includes("--mc-")) return body;
  const parts = body
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((decl) => {
      const colon = decl.indexOf(":");
      if (colon === -1) return true;
      const prop = decl.slice(0, colon).trim();
      if (!prop.startsWith("--mc-")) return true;
      if (prop === "--mc-sw") return true;
      return needed.has(prop);
    });
  return parts.join(";");
}

/**
 * Build a minimal, self-contained `<style>` block for one rendered chart.
 *
 * - SVG roots receive `<style><![CDATA[...]]></style>` (guaranteed valid XML;
 *   any defensive `]]>` sequence is split as `]]]]><![CDATA[>`).
 * - HTML roots (`delta`, `token-confidence`) receive raw `<style>...</style>`
 *   (HTML5 raw-text element — CDATA is invalid in HTML `<style>`).
 */
export function buildEmbeddedCss(
  styles: ExtractedStyles,
  markup: string,
  opts: EmbedCssOptions,
): string {
  const sourceRules = opts.isSvg ? styles.svgRules : styles.htmlRules;

  // 1. Filter rules to only those whose selectors can match `markup`.
  const matched: PrunableRule[] = [];
  for (const rule of sourceRules) {
    if (selectorMatchesMarkup(rule.selector, markup)) matched.push(rule);
  }

  // 2. Collect every `--mc-*` token referenced by `markup` or `matched` rules.
  const needed = new Set<string>();
  collectVarRefs(markup, needed);
  for (const r of matched) collectVarRefs(r.body, needed);
  // If `--mc-sw` is referenced (always on `.mc-root`), ensure its inputs are included.
  if (needed.has("--mc-sw")) {
    needed.add("--mc-stroke-width");
    needed.add("--mc-density");
  }

  // 3. Build resolved light & dark token tables for the active preset + accent.
  const preset = opts.preset && opts.preset !== "modern" ? opts.preset : undefined;
  const lightTokens: Record<string, string> = {
    ...styles.tokens.light,
    ...(preset ? styles.tokens.presets[preset] : {}),
    ...(opts.accentVars ? opts.accentVars.light : {}),
  };
  const darkBase: Record<string, string> = {
    ...styles.tokens.light,
    ...styles.tokens.dark,
    ...(preset ? styles.tokens.presets[preset] : {}),
    ...(preset && styles.tokens.presetDark[preset] ? styles.tokens.presetDark[preset] : {}),
    ...(opts.accentVars ? { ...opts.accentVars.light, ...opts.accentVars.dark } : {}),
  };
  // For `theme: "auto"`, dark media block only needs tokens that differ from light.
  const darkDelta: Record<string, string> = {};
  for (const [k, v] of Object.entries(darkBase)) {
    if (lightTokens[k] !== v) darkDelta[k] = v;
  }

  // 4. Transitive closure: if a needed token references another `--mc-*`, add it too.
  let grew = true;
  while (grew) {
    grew = false;
    for (const key of Array.from(needed)) {
      for (const map of [lightTokens, darkBase]) {
        const val = map[key];
        if (!val) continue;
        for (const m of val.matchAll(VAR_REF_RE)) {
          const dep = m[1]!;
          if (!needed.has(dep)) {
            needed.add(dep);
            grew = true;
          }
        }
      }
    }
  }

  // 5. Emit scoped token declarations so multiple embedded SVGs on one HTML page
  //    with different theme/preset/accent values never collide.
  const baseRoot = opts.isSvg
    ? ":where(.mc-root)"
    : markup.includes("mc-token-confidence")
      ? ":where(.mc-token-confidence)"
      : ":where(.mc-delta)";
  let rootSel = baseRoot;
  if (opts.theme === "dark") rootSel += "[data-mc-theme=dark]";
  else if (opts.theme === "light") rootSel += "[data-mc-theme=light]";
  if (opts.preset) rootSel += `[data-mc-preset=${opts.preset}]`;
  if (opts.accentClass) rootSel += `.${opts.accentClass}`;

  const chunks: string[] = [];

  if (opts.theme === "dark") {
    const decls = serializeVars(darkBase, needed);
    if (decls) chunks.push(`${rootSel}{${decls}}`);
  } else if (opts.theme === "light") {
    const decls = serializeVars(lightTokens, needed);
    if (decls) chunks.push(`${rootSel}{${decls}}`);
  } else {
    const lightDecls = serializeVars(lightTokens, needed);
    if (lightDecls) chunks.push(`${rootSel}{${lightDecls}}`);
    const darkDecls = serializeVars(darkDelta, needed);
    if (darkDecls) chunks.push(`@media(prefers-color-scheme:dark){${rootSel}{${darkDecls}}}`);
  }

  // 6. Emit matched base/chart rules, grouping consecutive rules with identical `@media`.
  let openMedia: string | undefined;
  const closeMedia = () => {
    if (openMedia !== undefined) {
      chunks.push("}");
      openMedia = undefined;
    }
  };

  for (const r of matched) {
    const body = r.media ? pruneRuleBody(r.body, needed) : r.body;
    if (!body) continue;
    if (r.media !== openMedia) {
      closeMedia();
      if (r.media !== undefined) {
        chunks.push(`@media ${r.media}{`);
        openMedia = r.media;
      }
    }
    chunks.push(`${r.selector}{${body}}`);
  }
  closeMedia();

  const css = chunks.join("");
  if (opts.isSvg) {
    // Defensively split any `]]>` so CDATA can never terminate prematurely.
    const safe = css.replace(/\]\]>/g, "]]]]><![CDATA[>");
    return `<style><![CDATA[${safe}]]></style>`;
  }
  return `<style>${css}</style>`;
}
