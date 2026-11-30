export type VisitSignal = 'pass' | 'fail' | 'unknown';
export type VisitCheck = { key: string; priority: 'must' | 'prefer'; signal: VisitSignal };
export type VisitBucket = 'main' | 'needs_confirmation' | 'excluded';

export function classifyVisit(checks: readonly VisitCheck[]) {
  const unmet = checks.filter(c => c.priority === 'must' && c.signal === 'fail').map(c => c.key);
  const unconfirmed = checks.filter(c => c.priority === 'must' && c.signal === 'unknown').map(c => c.key);
  const preferenceMatches = checks.filter(c => c.priority === 'prefer' && c.signal === 'pass').map(c => c.key);
  const bucket: VisitBucket = unmet.length ? 'excluded' : unconfirmed.length ? 'needs_confirmation' : 'main';
  return { bucket, unmet, unconfirmed, preferenceMatches };
}

export type VisitFact<T> = {
  value: T;
  source: 'official_site' | 'venue_confirmation' | 'staff_observation' | 'member_report';
  // Caller must check conflict, collection time, and applicability to the particular visit.
  applicability: 'current' | 'unconfirmed' | 'conflicting' | 'stale' | 'out_of_scope';
};

function assess<T>(fact: VisitFact<T> | null | undefined, passes: (v: T) => boolean): VisitSignal {
  if (!fact || fact.source === 'member_report' || fact.applicability !== 'current') return 'unknown';
  return passes(fact.value) ? 'pass' : 'fail';
}

export function assessFeature(requiredValue: boolean, fact?: VisitFact<boolean> | null): VisitSignal {
  return assess(fact, value => value === requiredValue);
}

export function assessGroupSize(partySize: number, maxTogether?: VisitFact<number> | null): VisitSignal {
  if (!Number.isSafeInteger(partySize) || partySize < 1) throw new RangeError('Invalid party size');
  // Only a verified maximum for this service/reservation scope, never total seats.
  if (maxTogether && (!Number.isSafeInteger(maxTogether.value) || maxTogether.value < 1)) return 'unknown';
  return assess(maxTogether, max => max >= partySize);
}
