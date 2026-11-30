export type PilotEligibility = 'main' | 'needs_confirmation' | 'excluded';

export interface PilotRankCandidate {
  id: string;
  eligibility: PilotEligibility;
  /** Higher is better; scores are calculated without travel time. */
  baselineScore: number;
  /** One value per participant; null denotes an unavailable route. */
  accessMinutes: readonly (number | null)[];
}

const bucketOrder: Record<PilotEligibility, number> = {main: 0, needs_confirmation: 1, excluded: 2};

export function summarizeAccess(minutes: readonly (number | null)[]) {
  if (!minutes.length) return null;
  let worst = 0;
  let total = 0;
  for (const value of minutes) {
    if (value == null || !Number.isFinite(value) || value < 0) return null;
    worst = Math.max(worst, value);
    total += value;
  }
  return {worst, average: total / minutes.length};
}

export function comparePilotRanks<T extends PilotRankCandidate>(candidates: readonly T[]): {
  baseline: T[];
  withTravel: T[];
} {
  const rows = candidates.map((candidate, index) => ({
    candidate, index, access: summarizeAccess(candidate.accessMinutes),
  }));
  type Row = (typeof rows)[number];
  const compareBucket = (a: Row, b: Row) => bucketOrder[a.candidate.eligibility] - bucketOrder[b.candidate.eligibility];
  const compareBaseline = (a: Row, b: Row) =>
    b.candidate.baselineScore - a.candidate.baselineScore || a.index - b.index;
  const baseline = [...rows].sort((a, b) => compareBucket(a,b) || compareBaseline(a,b));
  const withTravel = [...rows].sort((a, b) => {
    const bucket = compareBucket(a,b);
    if (bucket) return bucket;
    if (a.candidate.eligibility !== 'main') return compareBaseline(a,b);
    if (!a.access || !b.access) {
      if (a.access) return -1;
      if (b.access) return 1;
      return compareBaseline(a,b);
    }
    return a.access.worst - b.access.worst ||
      a.access.average - b.access.average ||
      compareBaseline(a,b);
  });
  return {baseline: baseline.map(row => row.candidate), withTravel: withTravel.map(row => row.candidate)};
}
