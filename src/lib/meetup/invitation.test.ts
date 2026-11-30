import { describe, expect, it } from 'vitest';
import { meetupCriteriaKey, meetupInvitation } from './invitation';
import type { Criteria } from './decision';
describe('meetup invitation',()=>{
  it('shares time, exact branch address and an externally usable map link only',()=>{
    const r=meetupInvitation('sanrio-garden-ueno','サンリオキャラクターズ ガーデンカフェ','17:45',4);
    expect(r.text).toContain('2026年12月5日（土） 17:45 集合（日本時間）');
    expect(r.text).toContain('東京都台東区上野2-14-30');
    expect(r.text).toContain('4人で集合予定・予約は未手配');
    expect(r.text).not.toContain('127.0.0.1');
    expect(new URL(r.mapUrl).searchParams.get('query')).toContain('上野2-14-30');
  });
  it('does not carry reservation links over between venues',()=>{
    expect(meetupInvitation('sanrio-garden-ueno','サンリオ','17:00',3).reservationUrl).toContain('sanriocharacters-gardencafe');
    for(const id of ['dandelion-kuramae','umezono-asakusa']){
      const r=meetupInvitation(id,id,'17:00',3);
      expect(r.officialUrl).toMatch(/^https:\/\//);
      expect(r.reservationUrl).toBeUndefined();
    }
  });
  it('retains manual confirmation only when the submitted plan is the same',()=>{
    const c:Criteria={needs:['drink','any'],together:true,kids:false};
    const k=meetupCriteriaKey('17:00',['E09','E11'],c);
    expect(meetupCriteriaKey('17:00',['E09','E11'],{...c})).toBe(k);
    expect(meetupCriteriaKey('17:05',['E09','E11'],c)).not.toBe(k);
    expect(meetupCriteriaKey('17:00',['E08','E11'],c)).not.toBe(k);
    expect(meetupCriteriaKey('17:00',['E09','E11'],{...c,kids:true})).not.toBe(k);
  });
});
