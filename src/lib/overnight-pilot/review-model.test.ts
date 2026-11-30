import {describe,expect,it} from 'vitest';
import {makeReview,type ReviewInput} from './review-model';
import travel from '../../../data/overnight-travel.json';
import facts from '../../../data/overnight-venue-snapshot.json';

const input={travel,facts} satisfies ReviewInput;
const ids=(rows: ReturnType<typeof makeReview>['baseline'])=>rows.map(v=>v.id);
describe('MeshiMatch overnight review using sourced data',()=>{
  it('has one row per participant and venue, with matching IDs and auditable estimates',()=>{
    expect(travel.venues.map(v=>v.id).sort()).toEqual(facts.map(v=>v.id).sort());
    expect(travel.participants).toHaveLength(3);
    expect(travel.venues).toHaveLength(3);
    for (const v of travel.venues) for (const p of travel.participants) {
      const legs=travel.journeys.filter(j=>j.leg==='inbound'&&j.venueId===v.id&&j.participantId===p.id);
      expect(legs).toHaveLength(1);
      const [leg]=legs;
      if (leg.status==='estimate') {
        expect(leg.minutes).toBe((leg.railMinutes??0)+(leg.walkMinutes??0)+(leg.waitMinutes??0));
        expect(leg.sourceUrls.length).toBeGreaterThan(1);
      } else expect(leg.minutes).toBeNull();
    }
  });
  it('changes neutral baseline order while displaying the incomplete venue after measured estimates',()=>{
    const {baseline,withTravel}=makeReview(input,'none');
    expect(ids(baseline)).toEqual(['dandelion-kuramae','sanrio-garden-ueno','umezono-asakusa']);
    expect(ids(withTravel)).toEqual(['sanrio-garden-ueno','dandelion-kuramae','umezono-asakusa']);
    expect(withTravel.map(v=>v.stats?.worst??null)).toEqual([14,18,null]);
  });
  it('honors factual feature evidence and preserves unverified seating',()=>{
    const feature=makeReview(input,'children').withTravel;
    expect(ids(feature.filter(v=>v.eligibility==='main'))).toEqual(['sanrio-garden-ueno']);
    expect(feature.filter(v=>v.eligibility==='needs_confirmation')).toHaveLength(2);
    expect(makeReview(input,'six').withTravel.every(v=>v.eligibility==='needs_confirmation')).toBe(true);
  });
  it('uses the Saturday hours without inferring a last order from closing',()=>{
    const rows=makeReview(input,'food').withTravel;
    expect(ids(rows.filter(v=>v.eligibility==='main'))).toEqual(['sanrio-garden-ueno']);
    expect(rows.filter(v=>v.eligibility==='needs_confirmation')).toHaveLength(2);
  });
});
