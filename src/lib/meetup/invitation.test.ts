import { describe, expect, it } from 'vitest';
import { meetupCriteriaKey, meetupInvitation, meetupInvitePreviewPath, receiveMeetupInvite } from './invitation';
import type { Criteria } from './decision';
describe('meetup invitation',()=>{
  it('shares time, exact branch address and an externally usable map link only',()=>{
    const r=meetupInvitation('sanrio-garden-ueno','サンリオキャラクターズ ガーデンカフェ','17:45',4);
    expect(r.text).toContain('2026年12月5日（土） 17:45 集合（日本時間）');
    expect(r.text).toContain('東京都台東区上野2-14-30');
    expect(r.text).toContain('4人で集合予定・予約状況は幹事に確認');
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

describe('sessionless invitation preview',()=>{
  const hash=(path:string|null)=>path?.slice(path.indexOf('#'))??'';
  it('round-trips only selected venue, Tokyo time and guest count',()=>{
    const path=meetupInvitePreviewPath('dandelion-kuramae','17:05',3);
    expect(path).toBe('/meetup/invite#v1/2026-12-05/dandelion-kuramae/17:05/3');
    const first=receiveMeetupInvite(hash(path));
    expect(first?.text).toContain('2026年12月5日（土） 17:05 集合（日本時間）');
    expect(first?.place).toBe('東京都台東区蔵前4-14-6');
    expect(first?.text).not.toMatch(/E09|E11|drink|together|127\.0\.0\.1/);
    expect(new URL(first!.mapUrl!).searchParams.get('query')).toContain('蔵前4-14-6');
    const next=receiveMeetupInvite(hash(meetupInvitePreviewPath('sanrio-garden-ueno','18:10',5)));
    expect(next?.timeLabel).toBe('18:10 集合（日本時間）');
    expect(next?.count).toBe(5);
    expect(first?.timeLabel).toBe('17:05 集合（日本時間）');
    expect(first?.count).toBe(3);
  });
  it.each(['','#v0/2026-12-05/umezono-asakusa/17:00/3',
    '#v1/2026-12-06/umezono-asakusa/17:00/3','#v1/2026-12-05/constructor/17:00/3',
    '#v1/2026-12-05/umezono-asakusa/16:60/3','#v1/2026-12-05/umezono-asakusa/19:01/3',
    '#v1/2026-12-05/umezono-asakusa/17:00/9','#v1/2026-12-05/umezono-asakusa/17:00/3/E09',
    '#'+ 'x'.repeat(150)])('rejects broken or untrusted input %s',value=>{
    expect(receiveMeetupInvite(value)).toBeNull();
  });
});
