import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Permanent engineering and accessibility guard for the docs surface.
 *
 * Keeps `transition-all` out of docs chrome, ensures `:root[data-rail-scrolled]
 * .glass-rail` drops backdrop-filter under reduced-transparency and high-contrast
 * modes, guards hoisted `.docs-h1` / dead `--text-fluid-*` tokens, bans Fumadocs'
 * Shiki WASM `DynamicCodeBlock`, and prevents curved bottom-shadow bowls
 * (`inset 0 -1.5px` / `inset 0 -2px`) on rounded controls in `global.css`.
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

describe("docs surface engineering & a11y invariants", () => {
  it("keeps transition-all count at 0 across app/ and components/", () => {
    const hits: string[] = [];
    for (const file of surfaceFiles()) {
      const matches = stripComments(readFileSync(file, "utf8")).match(/\btransition-all\b/g);
      if (matches?.length) hits.push(`${file.replace(`${srcRoot}/`, "")}(${matches.length})`);
    }
    expect(hits, "transition-all drift detected").toEqual([]);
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

  it("prevents curved bottom-shadow bowls (inset 0 -1.5px / -2px) on rounded controls in global.css", () => {
    const css = stripComments(readFileSync(globalCssPath, "utf8"));
    expect(css).not.toMatch(/inset\s+0\s+-1\.5px\b/);
    expect(css).not.toMatch(/inset\s+0\s+-2px\b/);
  });
});
