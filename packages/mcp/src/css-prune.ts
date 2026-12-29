import type { ExtractedStyles, PrunableRule, ThemePresetName } from "./types";

export type ThemeMode = "auto" | "light" | "dark";

export interface EmbedCssOptions {
  /** True for `<svg>` charts; false for inline HTML charts (`delta`, `token-confidence`). */
  isSvg: boolean;
  theme: ThemeMode;
  preset?: ThemePresetName | undefined;
  /** Compiled `defineTheme()` light/dark token overrides when custom `accent` is set. */
  accentVars?: { light: Record<string, string>; dark: Record<string, string> } | undefined;
}

/**
 * Check whether a CSS selector can match any element in `markup`.
 *
 * Conservative: returns `true` whenever a selector *might* match, and `false`
 * only when a required class, attribute, or element tag is provably absent from
 * the rendered markup. Keeps visual output 100% lossless while pruning ~90-96%
 * of unused rules.
 */
function selectorMatchesMarkup(selector: string, markup: string): boolean {
  // Always keep root-only rules (`:where(.mc-root)`).
  if (selector === ":where(.mc-root)") return true;

  // Strip `:where(` wrappers for token inspection, keeping `:is(...)` intact.
  const s = selector;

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

  // 5. `:is(tag1,tag2,...)` element sets.
  const isGroups = s.matchAll(/:is\(([^)]+)\)/g);
  for (const m of isGroups) {
    const tags = m[1]!.split(",").map((t) => t.trim());
    if (tags.every((t) => /^[a-z]+$/.test(t))) {
      if (!tags.some((t) => markup.includes(`<${t}`))) return false;
    }
  }

  // 6. Direct element tag tokens after combinator/space/open-paren (e.g. `text`, `rect`, `line`, `circle`, `path`).
  const tagMatches = s.matchAll(
    /(?:[\s(+>])(text|rect|line|circle|path|polyline|ellipse|polygon)(?=[\s[:.)+>,]|$)/g,
  );
  for (const m of tagMatches) {
    if (!markup.includes(`<${m[1]!}`)) return false;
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
  //    never overwrite each other's themes.
  const rootSel = opts.isSvg
    ? opts.theme === "dark"
      ? ":where(.mc-root[data-mc-theme=dark])"
      : opts.theme === "light"
        ? ":where(.mc-root[data-mc-theme=light])"
        : ":where(.mc-root)"
    : markup.includes("mc-token-confidence")
      ? ":where(.mc-token-confidence)"
      : ":where(.mc-delta)";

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
        chunks.push(`@media${r.media}{`);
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
