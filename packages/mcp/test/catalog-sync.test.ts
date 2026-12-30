import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import committed from "../src/catalog.generated.json";
import { catalog, LIBRARY_VERSION } from "../src/catalog";
import { ANNOTATION_HOSTS, STYLES_DATA } from "../src/assets.generated";
import { AGENT_SETUP } from "../src/agent-setup.generated";
import { SHARED_PROPS } from "../../../apps/docs/src/lib/charts/shared-props";
import { extractAgentSetupPrompt } from "../../../apps/docs/src/lib/agent-setup";
import { extractStyles } from "../scripts/css-split";
import { discoverAnnotationHosts } from "../scripts/gen";
import { projectCatalog, type RegistryEntry } from "../scripts/project";

/**
 * Drift guard. The committed snapshots (`catalog.generated.json`,
 * `assets.generated.ts`, `agent-setup.generated.ts`) are produced by
 * `scripts/gen.ts` from the docs registry + the built library. This re-reads
 * those live sources and asserts the snapshots still match — so a chart added
 * to the registry, or a stylesheet change, that wasn't followed by `pnpm gen`
 * fails here, not silently in a shipped-stale MCP catalog.
 */
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const docs = resolve(root, "apps/docs");
const read = (p: string): string => readFileSync(p, "utf8");

describe("catalog snapshot is in sync with the source of truth", () => {
  it("is exactly the projection of the live registry (run `pnpm gen` if this fails)", () => {
    const liveEntries = JSON.parse(
      read(resolve(docs, "src/lib/charts/entries.generated.json")),
    ) as RegistryEntry[];
    expect(committed).toEqual(projectCatalog(liveEntries, SHARED_PROPS));
  });

  it("holds no version stamp — the library version is a build-time define", () => {
    expect(committed).not.toHaveProperty("library");
  });

  it("stamps the library version the repo is currently at", () => {
    const { version } = JSON.parse(read(resolve(root, "package.json"))) as { version: string };
    expect(LIBRARY_VERSION).toBe(version);
    expect(catalog.library).toBe(version);
  });

  it("extracted stylesheet tables match the built styles.css", () => {
    expect(STYLES_DATA).toEqual(extractStyles(read(resolve(root, "dist/styles.css"))));
  });

  it("annotation host list matches static chart sources", () => {
    expect(ANNOTATION_HOSTS).toEqual(discoverAnnotationHosts(root));
  });

  it("agent-setup prompt matches quickstart.mdx", () => {
    const live = extractAgentSetupPrompt(read(resolve(docs, "content/docs/quickstart.mdx")));
    expect(AGENT_SETUP).toBe(live.trim() + "\n");
  });
});
