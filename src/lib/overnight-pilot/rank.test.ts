import { describe, expect, it } from 'vitest';
import { comparePilotRanks, summarizeAccess, type PilotRankCandidate } from './rank';

const venue = (
  id: string,
  baselineScore: number,
  accessMinutes: readonly (number | null)[],
  eligibility: PilotRankCandidate['eligibility'] = 'main',
) => ({id, baselineScore, accessMinutes, eligibility});
const ids = (candidates: readonly PilotRankCandidate[]) => candidates.map(candidate => candidate.id);

describe('comparePilotRanks', () => {
  it('compares unchanged baseline order with fairness-first travel order', () => {
    const input = Object.freeze([venue('shortest-average', 10, [0, 14]), venue('lowest-worst', 5, [9, 10])]);
    const {baseline, withTravel} = comparePilotRanks(input);
    expect(ids(baseline)).toEqual(['shortest-average', 'lowest-worst']);
    expect(ids(withTravel)).toEqual(['lowest-worst', 'shortest-average']);
    expect(ids(input)).toEqual(['shortest-average', 'lowest-worst']);
  });

  it('breaks equal worst times by average, then baseline score, then input order', () => {
    const {withTravel} = comparePilotRanks([
      venue('higher-average', 10, [12, 12]),
      venue('lower-baseline', 2, [0, 12]),
      venue('earlier-tie', 3, [0, 12]),
      venue('later-tie', 3, [0, 12]),
    ]);
    expect(ids(withTravel)).toEqual(['earlier-tie', 'later-tie', 'lower-baseline', 'higher-average']);
  });

  it('keeps unknown routes behind complete ones but uses the baseline between unknowns', () => {
    const {withTravel} = comparePilotRanks([
      venue('unknown-first', 10, [0, null]), venue('known', 1, [25, 25]), venue('unknown-second', 5, []),
    ]);
    expect(ids(withTravel)).toEqual(['known', 'unknown-first', 'unknown-second']);
  });

  it('preserves eligibility buckets and never promotes by travel outside the main bucket', () => {
    const {baseline, withTravel} = comparePilotRanks([
      venue('excluded', 20, [0], 'excluded'),
      venue('fast-unverified', 5, [0], 'needs_confirmation'),
      venue('higher-unverified', 10, [8], 'needs_confirmation'),
      venue('main-missing-route', 1, [null]),
    ]);
    const expected = ['main-missing-route', 'higher-unverified', 'fast-unverified', 'excluded'];
    expect(ids(baseline)).toEqual(expected);
    expect(ids(withTravel)).toEqual(expected);
  });
});

describe('summarizeAccess', () => {
  it('preserves known zero and rejects missing or invalid travel times', () => {
    expect(summarizeAccess([0, 10])).toEqual({worst: 10, average: 5});
    expect(summarizeAccess([0, 0])).toEqual({worst: 0, average: 0});
    for (const invalid of [[], [0, null], [Infinity], [NaN], [-1]]) expect(summarizeAccess(invalid)).toBeNull();
  });
});
