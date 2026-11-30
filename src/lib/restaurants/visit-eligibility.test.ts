import { describe, expect, it } from 'vitest';
import { assessFeature, assessGroupSize, classifyVisit, type VisitFact } from './visit-eligibility.mjs';

const observed = <T>(value: T): VisitFact<T> => ({value, source:'venue_confirmation', applicability:'current'});

describe('restaurant visit eligibility', () => {
  it('keeps preference misses or unknowns eligible and counts confirmed preference matches only', () => {
    expect(classifyVisit([
      {key:'seats', priority:'must', signal:assessGroupSize(6, observed(6))},
      {key:'quiet', priority:'prefer', signal:'unknown'},
      {key:'terrace', priority:'prefer', signal:'fail'},
      {key:'wifi', priority:'prefer', signal:'pass'},
    ])).toMatchObject({bucket:'main', preferenceMatches:['wifi']});
    expect(classifyVisit([]).bucket).toBe('main');
  });

  it('separates unknown musts and excludes verified mismatches even if another must is unknown', () => {
    const seats = {key:'seats', priority:'must', signal:assessGroupSize(6)} as const;
    expect(classifyVisit([seats])).toMatchObject({bucket:'needs_confirmation', unconfirmed:['seats']});
    expect(classifyVisit([seats, {key:'stroller', priority:'must', signal:assessFeature(true, observed(false))}]))
      .toMatchObject({bucket:'excluded', unmet:['stroller']});
    expect(assessGroupSize(6, observed(4))).toBe('fail');
  });

  it('treats unqualified, dated, conflicting and out-of-scope facts as unknown', () => {
    expect(assessFeature(true, {...observed(true), source:'member_report'})).toBe('unknown');
    for (const applicability of ['stale','out_of_scope','conflicting','unconfirmed'] as const) {
      expect(assessGroupSize(6, {...observed(4), applicability})).toBe('unknown');
    }
    expect(assessFeature(false, observed(false))).toBe('pass');
    expect(assessFeature(false, null)).toBe('unknown');
  });
});
