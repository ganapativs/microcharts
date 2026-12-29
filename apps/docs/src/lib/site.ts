/** Deployed site identity. Override origin via `NEXT_PUBLIC_SITE_URL`. */
const RAW_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://microcharts.dev";

export const SITE = {
  /** Absolute origin, no trailing slash. */
  url: RAW_URL.replace(/\/+$/, ""),
  name: "microcharts",
  tagline: "Word-sized charts for React.",
  description:
    "Word-sized React charts and tiny SVG sparklines. 106 types, zero runtime dependencies, ~1–4 kB static, accessible by default, and RSC-safe.",
  pkg: "@microcharts/react",
  repo: "https://github.com/ganapativs/microcharts",
  npm: "https://www.npmjs.com/package/@microcharts/react",
  /** The MCP server package — the other half of what this project publishes. */
  npmMcp: "https://www.npmjs.com/package/@microcharts/mcp",
  /** Published project contact, the same address SECURITY.md and package.json carry. */
  email: "vsg.inbox@gmail.com",
  /** Third-party read on the published package — dependency count and the size
   *  of the root entry, measured by someone other than us. */
  bundlephobia: "https://bundlephobia.com/package/@microcharts/react",
  author: "Ganapati V S",
  authorUrl: "https://meetguns.com",
  authorX: "https://x.com/ganapativs",
  authorXHandle: "@ganapativs",
  authorGithub: "https://github.com/ganapativs",
  ogImageAlt: "microcharts: tiny accessible React charts rendered inline",
} as const;

/** Build an absolute URL for a site-relative path. */
export function abs(path: string): string {
  return new URL(path, SITE.url).toString();
}
