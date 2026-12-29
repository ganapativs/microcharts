import { STABLE_CHARTS } from "../catalog";
import { matchConcepts, normalizeQueryCore, score, tokenize } from "../keywords";
import type { ChartEntry } from "../types";

export interface FindResult {
  slug: string;
  name: string;
  tagline: string;
  dataShape: string;
  why: string;
}

export interface FindOptions {
  dataShape?: string;
  limit?: number;
}

function normShape(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "");
}

function matchesDataShape(c: ChartEntry, rawFilter: string): boolean {
  const filter = normShape(rawFilter);
  if (!filter) return true;
  if (filter === "scalar" || filter === "singlevalue" || filter === "value") {
    return !c.props.some((p) => p.name === "data");
  }
  return normShape(c.dataShape).includes(filter);
}

/** Rank stable charts against a question — pure over the snapshot, no render. */
export function findChart(question: string, opts: FindOptions = {}): FindResult[] {
  const limit = Math.min(Math.max(opts.limit ?? 6, 1), 20);
  const shape = opts.dataShape?.trim();
  const pool = shape ? STABLE_CHARTS.filter((c) => matchesDataShape(c, shape)) : STABLE_CHARTS;

  // Empty question + dataShape filter acts as a catalog filter by shape.
  if (!question.trim()) {
    if (!shape) return [];
    return pool.slice(0, limit).map((c) => ({
      slug: c.slug,
      name: c.name,
      tagline: c.tagline,
      dataShape: c.dataShape,
      why: c.tagline,
    }));
  }

  const terms = tokenize(question);
  const concepts = matchConcepts(question);
  const queryCore = normalizeQueryCore(question);

  const scored = pool
    .map((c) => ({ c, ...score(c, terms, STABLE_CHARTS, concepts, queryCore) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ c, why }) => ({
    slug: c.slug,
    name: c.name,
    tagline: c.tagline,
    dataShape: c.dataShape,
    why,
  }));
}
