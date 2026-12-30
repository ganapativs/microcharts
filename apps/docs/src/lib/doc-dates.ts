import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Honest last-modified dates for docs pages, read from git history at build time.
 *
 * Both the sitemap (`<lastmod>`) and the per-page `TechArticle` JSON-LD
 * (`dateModified`) need a real modification date — a frozen constant is a
 * staleness signal to crawlers and drifts from reality. Static export runs on
 * Node, so we resolve dates from `git log` once per process and memoize.
 *
 * Keyed by Fumadocs `page.path` (relative to the content dir, e.g. `ai.mdx` or
 * `charts/sparkline.mdx`) — the same value used to build the "edit on GitHub"
 * link in the docs page.
 */

const CONTENT_DIR = "apps/docs/content/docs";

/** Fallback when git history is unavailable (not a repo, or a shallow CI clone
 *  with no history for the file). A fixed date avoids per-build sitemap churn. */
const FALLBACK = "2026-07-07";

let rootCache: string | null | undefined;
let modifiedCache: Map<string, string> | null = null;
let publishedCache: Map<string, string> | null = null;

function repoRoot(): string | null {
  if (rootCache !== undefined) return rootCache;
  try {
    rootCache = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    rootCache = null;
  }
  return rootCache;
}

function buildModifiedMap(): Map<string, string> {
  const map = new Map<string, string>();
  const root = repoRoot();
  if (!root) return map;
  try {
    // One walk of the docs subtree: each commit prints its ISO date, then the
    // files it touched (repo-root-relative). The first (newest) date seen for a
    // file wins, since `git log` lists commits newest-first.
    const out = execFileSync("git", ["log", "--format=%cI", "--name-only", "--", CONTENT_DIR], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });

    let date = "";
    for (const line of out.split("\n")) {
      if (!line) continue;
      if (/^\d{4}-\d{2}-\d{2}T/.test(line)) {
        date = line.trim();
      } else if (line.startsWith(`${CONTENT_DIR}/`)) {
        const rel = line.slice(CONTENT_DIR.length + 1);
        if (!map.has(rel)) map.set(rel, date);
      }
    }
  } catch {
    // Leave the map empty; callers fall back to FALLBACK.
  }
  return map;
}

function buildPublishedMap(): Map<string, string> {
  const map = new Map<string, string>();
  const root = repoRoot();
  if (!root) return map;
  try {
    // Walk added commits newest-first and overwrite so the oldest (first
    // added) commit date wins for every docs page.
    const out = execFileSync(
      "git",
      ["log", "--diff-filter=A", "--format=%cI", "--name-only", "--", CONTENT_DIR],
      {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        maxBuffer: 64 * 1024 * 1024,
      },
    );

    let date = "";
    for (const line of out.split("\n")) {
      if (!line) continue;
      if (/^\d{4}-\d{2}-\d{2}T/.test(line)) {
        date = line.trim();
      } else if (line.startsWith(`${CONTENT_DIR}/`)) {
        const rel = line.slice(CONTENT_DIR.length + 1);
        map.set(rel, date);
      }
    }
  } catch {
    // Leave the map empty; callers fall back to docLastModified.
  }
  return map;
}

/** ISO-8601 datetime of a docs page's last git commit, or file mtime if new/uncommitted. */
export function docLastModified(pagePath: string): string {
  modifiedCache ??= buildModifiedMap();
  const hit = modifiedCache.get(pagePath);
  if (hit) return hit;
  const root = repoRoot();
  if (root) {
    const absPath = join(root, CONTENT_DIR, pagePath);
    if (existsSync(absPath)) {
      try {
        return statSync(absPath).mtime.toISOString();
      } catch {
        // Fall through to FALLBACK.
      }
    }
  }
  return FALLBACK;
}

/** ISO-8601 datetime of a docs page's first git commit, or its last-modified date. */
export function docFirstPublished(pagePath: string): string {
  publishedCache ??= buildPublishedMap();
  const modified = docLastModified(pagePath);
  const published = publishedCache.get(pagePath);
  if (!published) return modified;
  return published <= modified ? published : modified;
}

const fileCache = new Map<string, string>();

/**
 * Last git-commit date of any repo file (repo-root-relative), for routes that
 * aren't docs pages (home, gallery, brand). Using the source file's real commit
 * date instead of a build-time `new Date()` keeps `<lastmod>` from churning on
 * every unchanged rebuild — a frozen build date trains crawlers to distrust it.
 */
export function fileLastModified(repoRelPath: string): string {
  const hit = fileCache.get(repoRelPath);
  if (hit) return hit;
  let date = FALLBACK;
  const root = repoRoot();
  if (root) {
    try {
      const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", repoRelPath], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        // Route source paths contain `[...]` (Next dynamic segments) which git
        // would treat as pathspec glob magic; force literal matching.
        env: { ...process.env, GIT_LITERAL_PATHSPECS: "1" },
      }).trim();
      if (/^\d{4}-\d{2}-\d{2}T/.test(out)) date = out;
    } catch {
      // Leave FALLBACK.
    }
  }
  fileCache.set(repoRelPath, date);
  return date;
}
