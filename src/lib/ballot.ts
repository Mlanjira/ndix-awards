import type { Ballot, Category, NomineeResult } from "@/lib/awards";

/**
 * Keeps only picks that point at a real nominee in the matching category.
 * Anything else (unknown category, nominee from another category, wrong type)
 * is dropped, so a stale or tampered ballot can never show a phantom vote.
 */
export function sanitizeBallot(value: unknown, catalog: Category[]): Ballot {
  if (!value || typeof value !== "object") return {};
  const picks = value as Record<string, unknown>;
  return Object.fromEntries(
    catalog.flatMap((category) => {
      const pick = picks[category.id];
      return typeof pick === "string" && category.nominees.some((n) => n.id === pick)
        ? [[category.id, pick]]
        : [];
    }),
  );
}

/**
 * Turns raw vote counts into the rows the results bars draw. `counts` maps a
 * nominee id to how many people voted for them (missing means zero).
 */
export function resultsFor(category: Category, counts: Record<string, number>): NomineeResult[] {
  const counted = category.nominees.map((nominee) => ({
    nominee,
    count: Math.max(0, counts[nominee.id] ?? 0),
  }));
  const total = counted.reduce((sum, row) => sum + row.count, 0);
  return counted.map(({ nominee, count }) => ({
    ...nominee,
    count,
    percentage: total > 0 ? (count / total) * 100 : 0,
  }));
}

export function totalVotes(results: NomineeResult[]): number {
  return results.reduce((sum, row) => sum + row.count, 0);
}

/** How far through the ballot someone is. An empty catalog is never "complete". */
export function ballotProgress(ballot: Ballot, catalog: Category[]) {
  const total = catalog.length;
  const voted = catalog.filter((category) => ballot[category.id]).length;
  return { voted, total, complete: total > 0 && voted === total };
}
