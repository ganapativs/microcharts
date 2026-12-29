import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Permanent guard for the `DESIGN.md` "Bringing the docs into the language"
 * unification pass. Locks all 9 visual/motion drift counters at 0, pins
 * `@keyframes` in `global.css` to the exempted set, and guards a11y header
 * fallbacks and hoisted typography tokens against regressions.
 */

const srcRoot = resolve(process.cwd(), "src");
const globalCssPath = join(srcRoot, "app/global.css");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(tsx?|css)$/.test(entry.name) && !entry.name.includes(".test.")) out.push(full);
  }
  return out;
}

const surfaceFiles = () => [...walk(join(srcRoot, "app")), ...walk(join(srcRoot, "components"))];

const stripComments = (src: string) =>
  src.replace(/^\s*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");

const DRIFT_PATTERNS: readonly [string, RegExp][] = [
  ["transition-all", /\btransition-all\b/g],
  ["hover:-translate-y", /hover:-translate-y-[^\s"'`]+/g],
  ["bg-fd-primary/", /bg-fd-primary\/[^\s"'`]+/g],
  ["glass-lift", /\bglass-lift\b/g],
  ["cta-accent", /\bcta-accent\b/g],
  ["cta-ghost", /\bcta-ghost\b/g],
  ["pop-in", /\bpop-in\b/g],
  ["chip-pop", /\bchip-pop\b/g],
  ["animate-pulse", /\banimate-pulse\b/g],
];

const EXEMPT_KEYFRAMES = new Set([
  "live-dot",
  "site-nav-sheet-in",
  "mc-morph",
  "mc-tok-in",
  "mc-stream-in",
]);

describe("docs surface DESIGN.md invariants", () => {
  for (const [label, pattern] of DRIFT_PATTERNS) {
    it(`keeps ${label} count at 0 across app/ and components/`, () => {
      const hits: string[] = [];
      for (const file of surfaceFiles()) {
        const matches = stripComments(readFileSync(file, "utf8")).match(pattern);
        if (matches?.length) hits.push(`${file.replace(`${srcRoot}/`, "")}(${matches.length})`);
      }
      expect(hits, `${label} drift detected`).toEqual([]);
    });
  }

  it("restricts @keyframes in global.css to the exempted set", () => {
    const css = stripComments(readFileSync(globalCssPath, "utf8"));
    const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]!);
    const unexpected = names.filter((n) => !EXEMPT_KEYFRAMES.has(n));
    expect(unexpected, `unexempt @keyframes in global.css: ${unexpected.join(", ")}`).toEqual([]);
  });

  it("targets :root[data-rail-scrolled] .glass-rail in reduced-transparency and high-contrast fallbacks", () => {
    const css = stripComments(readFileSync(globalCssPath, "utf8"));
    expect(css).not.toContain(".glass-rail[data-scrolled]");

    const reducedTrans =
      /@media\s*\(prefers-reduced-transparency:\s*reduce\)\s*\{([\s\S]*?)\n\}/.exec(css)?.[1];
    expect(reducedTrans).toMatch(
      /:root\[data-rail-scrolled\]\s+\.glass-rail\s*\{[^}]*backdrop-filter:\s*none/,
    );

    const highContrast = /@media\s*\(prefers-contrast:\s*more\)\s*\{([\s\S]*?)\n\}/.exec(css)?.[1];
    expect(highContrast).toMatch(
      /:root\[data-rail-scrolled\]\s+\.glass-rail\s*\{[^}]*backdrop-filter:\s*none/,
    );
  });

  it("hoists .docs-h1 and deletes dead --text-fluid-* tokens", () => {
    const css = stripComments(readFileSync(globalCssPath, "utf8"));
    expect(css).toContain(".docs-h1");
    expect(css).not.toContain("--text-fluid-hero");
    expect(css).not.toContain("--text-fluid-h2");
    for (const rel of ["app/docs/[[...slug]]/page.tsx", "components/chart-doc-page.tsx"]) {
      const code = stripComments(readFileSync(join(srcRoot, rel), "utf8"));
      expect(code, rel).toContain("docs-h1");
      expect(code, rel).not.toContain("text-[2.15em]");
    }
  });

  it("keeps Fumadocs DynamicCodeBlock (Shiki WASM) out of src/", () => {
    const offenders = surfaceFiles().filter((f) =>
      readFileSync(f, "utf8").includes("fumadocs-ui/components/dynamic-codeblock"),
    );
    expect(offenders).toEqual([]);
  });
});
