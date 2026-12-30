import type { ChartCollection } from "@/lib/charts/types";
import { CATALOG } from "@/lib/docs-facts";
import { COLLECTION_COPY } from "./collections-meta";

export type CollectionDef = {
  key: ChartCollection;
  label: string;
  /** One-line shelf label in the full-catalog grid. */
  blurb: string;
  /** SEO + hub H1 support. */
  title: string;
  description: string;
  /** Short editorial intro on the hub page. */
  intro: string;
  goodFor: string;
  notFor: string;
};

/** Catalog shelves — shared by /charts, /charts/[collection], and the dock. */
export const COLLECTIONS: readonly CollectionDef[] = COLLECTION_COPY.map((c) => ({
  key: c.key,
  label: c.label,
  blurb: c.blurb,
  title: c.title,
  description: c.descriptionTemplate.replace("{count}", String(CATALOG.collections[c.key])),
  intro: c.intro,
  goodFor: c.goodFor,
  notFor: c.notFor,
}));

export const COLLECTION_KEYS = COLLECTIONS.map((c) => c.key);

export function getCollection(key: string): CollectionDef | undefined {
  return COLLECTIONS.find((c) => c.key === key);
}

export function isChartCollection(key: string): key is ChartCollection {
  return COLLECTION_KEYS.includes(key as ChartCollection);
}

export const COLLECTION_ORDER: Record<ChartCollection, number> = {
  core: 0,
  decision: 1,
  expressive: 2,
  frontier: 3,
};
