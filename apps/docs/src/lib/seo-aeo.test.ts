import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { COLLECTIONS } from "./collections.ts";
import { SITE } from "./site.ts";

/**
 * Permanent SEO + AEO/GEO CI gate over the full built static export (`out/`).
 *
 * Every check runs against the real HTML, sitemap.xml, robots.txt, llms.txt,
 * and OG assets Next.js emits — catching title/description regressions,
 * heading skips, broken canonicals, stale fallback dates, malformed JSON-LD,
 * missing alternate links, and font preload bloat in CI.
 *
 * Skipped without a build (like `metadata.test.ts` and `agent-surface.test.ts`).
 */
const out = fileURLToPath(new URL("../../out", import.meta.url));
const rootPkgPath = fileURLToPath(new URL("../../../../package.json", import.meta.url));
const hasBuild = existsSync(out);
const read = (rel: string) => readFileSync(join(out, rel), "utf8");

function collectHtml(dir: string, base = ""): string[] {
  const res: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (rel === "_next") continue;
      res.push(...collectHtml(join(dir, entry.name), rel));
    } else if (entry.name.endsWith(".html")) {
      res.push(rel);
    }
  }
  return res.sort();
}

function decodeEntities(s: string): string {
  return s
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function htmlRelToUrl(rel: string): string {
  if (rel === "index.html") return `${SITE.url}/`;
  return `${SITE.url}/${rel.replace(/\.html$/, "")}`;
}

function extractJsonLd(html: string): Record<string, unknown>[] {
  const blocks: Record<string, unknown>[] = [];
  for (const match of html.matchAll(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    const parsed = JSON.parse(match[1]!) as Record<string, unknown>;
    blocks.push(parsed);
  }
  return blocks;
}

const SKIP_HTML = new Set(["404.html", "_not-found.html", "_not-found/index.html"]);

describe.skipIf(!hasBuild)("SEO + AEO/GEO static export gate", () => {
  const allHtml = hasBuild ? collectHtml(out) : [];
  const indexablePages = allHtml.filter((rel) => {
    if (SKIP_HTML.has(rel)) return false;
    const html = read(rel);
    if (/http-equiv=["']refresh["']/i.test(html)) return false;
    if (/<meta name="robots" content="noindex/i.test(html)) return false;
    return true;
  });

  const libVersion = (JSON.parse(readFileSync(rootPkgPath, "utf8")) as { version: string }).version;

  it("ships all indexable pages (including shadcn, tremor, and RSC guides) in sitemap parity with 0 fallback dates", () => {
    expect(indexablePages.length).toBeGreaterThanOrEqual(151);

    for (const slug of ["vs-shadcn-charts", "vs-tremor", "rsc-charts"]) {
      expect(existsSync(join(out, `docs/${slug}.html`)), slug).toBe(true);
      expect(existsSync(join(out, `docs/${slug}.md`)), `${slug}.md`).toBe(true);
    }

    const sitemap = read("sitemap.xml");
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]!);

    // 0 duplicate <loc> entries
    expect(new Set(locs).size).toBe(locs.length);
    // Every <loc> has a real commit date — zero frozen "2026-07-07" fallbacks
    expect(lastmods.length).toBe(locs.length);
    expect(lastmods.filter((d) => d === "2026-07-07")).toEqual([]);

    // Exact 1:1 parity between sitemap and indexable HTML pages
    const expectedUrls = new Set(indexablePages.map(htmlRelToUrl));
    const sitemapUrls = new Set(locs);
    expect([...expectedUrls].filter((u) => !sitemapUrls.has(u))).toEqual([]);
    expect([...sitemapUrls].filter((u) => !expectedUrls.has(u))).toEqual([]);
  });

  it("keeps every indexable page title 15–65 chars and description 110–160 chars with 0 duplicates", () => {
    const titleOwners = new Map<string, string[]>();
    const descOwners = new Map<string, string[]>();
    const badTitles: string[] = [];
    const badDescs: string[] = [];

    for (const rel of indexablePages) {
      const html = read(rel);
      const tm = html.match(/<title>([^<]*)<\/title>/);
      const dm = html.match(/<meta name="description" content="([^"]*)"/);
      const title = tm ? decodeEntities(tm[1]!) : "";
      const desc = dm ? decodeEntities(dm[1]!) : "";

      if (title.length < 15 || title.length > 65)
        badTitles.push(`${rel} (${title.length}): ${title}`);
      if (desc.length < 110 || desc.length > 160) badDescs.push(`${rel} (${desc.length}): ${desc}`);

      titleOwners.set(title, [...(titleOwners.get(title) ?? []), rel]);
      descOwners.set(desc, [...(descOwners.get(desc) ?? []), rel]);
    }

    expect(badTitles, "titles out of 15–65 range").toEqual([]);
    expect(badDescs, "descriptions out of 110–160 range").toEqual([]);

    const dupTitles = [...titleOwners.entries()].filter(([, pages]) => pages.length > 1);
    const dupDescs = [...descOwners.entries()].filter(([, pages]) => pages.length > 1);
    expect(dupTitles, "duplicate titles").toEqual([]);
    expect(dupDescs, "duplicate descriptions").toEqual([]);
  });

  it("enforces canonical, single h1, 0 heading skips in <main>, OG/Twitter, and all 3 alternate links on every page", () => {
    const failures: string[] = [];

    for (const rel of indexablePages) {
      const html = read(rel);
      const expectedCanonical = rel === "index.html" ? SITE.url : htmlRelToUrl(rel);
      const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(
        (m) => m[1]!,
      );
      if (
        canonicals.length !== 1 ||
        (canonicals[0] !== expectedCanonical &&
          !(rel === "index.html" && canonicals[0] === `${SITE.url}/`))
      ) {
        failures.push(
          `${rel}: canonical=${JSON.stringify(canonicals)} expected=${expectedCanonical}`,
        );
      }

      const h1s = html.match(/<h1\b/g) ?? [];
      if (h1s.length !== 1) failures.push(`${rel}: expected 1 h1, found ${h1s.length}`);

      // Heading hierarchy check inside <main> (no h1→h3 or h2→h4 skips)
      const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/);
      if (mainMatch) {
        const levels = [...mainMatch[1]!.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
        for (let i = 1; i < levels.length; i++) {
          if (levels[i]! > levels[i - 1]! + 1) {
            failures.push(`${rel}: heading skip h${levels[i - 1]} -> h${levels[i]} inside <main>`);
          }
        }
      }

      // OG + Twitter tags
      for (const prop of ["og:title", "og:description", "og:image", "og:url"]) {
        if (!html.includes(`property="${prop}"`)) failures.push(`${rel}: missing ${prop}`);
      }
      for (const name of [
        "twitter:card",
        "twitter:title",
        "twitter:description",
        "twitter:image",
      ]) {
        if (!html.includes(`name="${name}"`)) failures.push(`${rel}: missing ${name}`);
      }

      // All 3 alternate link types on every indexable page
      for (const type of ["text/markdown", "application/atom+xml", "text/plain"]) {
        if (!html.includes(`rel="alternate" type="${type}"`)) {
          failures.push(`${rel}: missing alternate ${type}`);
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it("ships custom OG cards for /charts and every /charts/<collection> hub", () => {
    expect(existsSync(join(out, "og/charts/image.png"))).toBe(true);
    expect(read("charts.html")).toContain(`${SITE.url}/og/charts/image.png`);
    for (const c of COLLECTIONS) {
      const ogRel = `og/charts/${c.key}/image.png`;
      expect(existsSync(join(out, ogRel)), ogRel).toBe(true);
      expect(read(`charts/${c.key}.html`), c.key).toContain(`${SITE.url}/${ogRel}`);
    }
  });

  it("keeps JSON-LD valid, unified (@graph), versioned, accurate, and complete across all pages", () => {
    const errors: string[] = [];

    for (const rel of indexablePages) {
      const html = read(rel);
      const blocks = extractJsonLd(html);
      if (blocks.length === 0) {
        errors.push(`${rel}: no JSON-LD blocks`);
        continue;
      }

      const rawAll = JSON.stringify(blocks);
      if (rawAll.includes("/animate")) {
        errors.push(`${rel}: stale /animate reference in JSON-LD`);
      }

      // Site-wide @graph (Organization + WebSite) on every page
      const graphBlock = blocks.find((b) => Array.isArray(b["@graph"]));
      if (!graphBlock) {
        errors.push(`${rel}: missing site-wide @graph JSON-LD`);
      } else {
        const graph = graphBlock["@graph"] as Record<string, unknown>[];
        const hasOrg = graph.some(
          (n) => n["@type"] === "Organization" && n["@id"] === `${SITE.url}/#org`,
        );
        const hasWeb = graph.some(
          (n) => n["@type"] === "WebSite" && n["@id"] === `${SITE.url}/#website`,
        );
        if (!hasOrg || !hasWeb) errors.push(`${rel}: @graph missing Organization or WebSite @id`);
      }

      // SoftwareApplication / SoftwareSourceCode should live on `/` (not duplicated on every route)
      const topTypes = blocks.map((b) => b["@type"]);
      if (rel === "index.html") {
        const swApp = blocks.find((b) => b["@type"] === "SoftwareApplication");
        const swSrc = blocks.find((b) => b["@type"] === "SoftwareSourceCode");
        if (swApp?.softwareVersion !== libVersion) {
          errors.push(
            `index.html: SoftwareApplication.softwareVersion=${String(swApp?.softwareVersion)} expected ${libVersion}`,
          );
        }
        if (swSrc?.version !== libVersion) {
          errors.push(
            `index.html: SoftwareSourceCode.version=${String(swSrc?.version)} expected ${libVersion}`,
          );
        }
      } else {
        if (topTypes.includes("SoftwareApplication") || topTypes.includes("SoftwareSourceCode")) {
          errors.push(`${rel}: unexpected top-level SoftwareApplication/SoftwareSourceCode`);
        }
      }

      // BreadcrumbList invariants
      for (const b of blocks.filter((x) => x["@type"] === "BreadcrumbList")) {
        const list = b.itemListElement as {
          position: number;
          item: { "@id": string; name: string };
        }[];
        if (!Array.isArray(list) || list.length < 2) {
          errors.push(`${rel}: BreadcrumbList has < 2 items`);
        } else if (list[0]?.item?.name !== "Home" || list[0]?.item?.["@id"] !== `${SITE.url}/`) {
          errors.push(`${rel}: BreadcrumbList does not start at Home`);
        }
      }

      // TechArticle invariants
      for (const b of blocks.filter((x) => x["@type"] === "TechArticle")) {
        const pub = String(b.datePublished ?? "");
        const mod = String(b.dateModified ?? "");
        if (!pub || !mod) errors.push(`${rel}: TechArticle missing datePublished/dateModified`);
        if (mod === "2026-07-07") errors.push(`${rel}: TechArticle using fallback date`);
        if (pub > mod)
          errors.push(`${rel}: TechArticle datePublished (${pub}) > dateModified (${mod})`);
        if (!b.dependencies) errors.push(`${rel}: TechArticle missing dependencies`);
      }

      // /examples ItemList SoftwareApplication offers + operatingSystem
      if (rel === "examples.html") {
        const list = blocks.find((b) => b["@type"] === "ItemList");
        const items = (list?.itemListElement ?? []) as { item?: Record<string, unknown> }[];
        if (items.length === 0) errors.push("examples.html: empty ItemList");
        for (const entry of items) {
          const app = entry.item;
          if (app?.operatingSystem !== "Any")
            errors.push(`examples.html: missing operatingSystem on ${String(app?.name)}`);
          const offers = app?.offers as Record<string, unknown> | undefined;
          if (offers?.price !== 0 || offers?.priceCurrency !== "USD") {
            errors.push(`examples.html: missing free USD Offer on ${String(app?.name)}`);
          }
        }
      }
    }

    expect(errors).toEqual([]);
  });

  it("caps font preloads at <= 3 on the homepage", () => {
    const html = read("index.html");
    const fontPreloads = html.match(/<link[^>]*rel="preload"[^>]*as="font"[^>]*>/g) ?? [];
    expect(fontPreloads.length).toBeLessThanOrEqual(3);
  });

  it("welcomes major AI crawlers in robots.txt and includes upgraded sections in llms.txt", () => {
    const robots = read("robots.txt");
    for (const agent of [
      "GPTBot",
      "OAI-SearchBot",
      "ClaudeBot",
      "Claude-SearchBot",
      "PerplexityBot",
      "Google-Extended",
      "Applebot",
      "Applebot-Extended",
      "DuckAssistBot",
      "Meta-ExternalAgent",
      "MistralAI-User",
      "Amazonbot",
    ]) {
      expect(robots, agent).toContain(agent);
    }
    expect(robots).toContain(`${SITE.url}/sitemap.xml`);

    const llms = read("llms.txt");
    expect(llms).toContain("## Quick Install & First Chart");
    expect(llms).toContain("## Key Facts & Comparison Snapshot");
    expect(llms).toContain("## Collections");
    for (const c of COLLECTIONS) {
      expect(llms).toContain(`${SITE.url}/charts/${c.key}.md`);
    }
  });
});
