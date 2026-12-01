import { describe, expect, it } from 'vitest';
import { freshAnswer, freshRestaurantPreferences } from '../instant/discovery';
import type { ScheduleOption } from '../schedule';
import { eligibleJiyugaokaMealSlot, retainedJiyugaokaSelection, jiyugaokaMealCandidates, jiyugaokaMealCatalog, jiyugaokaMealGenres, jiyugaokaMealVenue } from './jiyugaoka-restaurant';

const config={areaId:'jiyugaoka',mode:'食事',radius:500,partySize:2,catalog:'jiyugaoka-real' as const};
const slot:ScheduleOption={id:'dinner',date:'2026-12-05',period:'custom',start:'17:00',end:'18:00'};
const tz='Asia/Tokyo';
const answer=(budget='1500')=>({...freshAnswer(),budget,restaurant:freshRestaurantPreferences()});
const candidates=(option:ScheduleOption|null=slot,budget='1500')=>
  jiyugaokaMealCandidates(config,[answer(budget),answer(budget)],option,option ? tz : '');
const ids=(option:ScheduleOption|null=slot,budget='1500')=>candidates(option,budget).map(candidate=>candidate.shopId);

describe('Freedom Hills real meal catalog (Jiyugaoka)',()=>{
  it('has real branch, coordinate, hours, menus and booking evidence without samples',()=>{
    expect(ids()).toHaveLength(12);
    expect(jiyugaokaMealCatalog).toHaveLength(14);
    expect(new Set(jiyugaokaMealCatalog.map(venue=>venue.id)).size).toBe(14);
    expect(ids(slot,'10000')).not.toContain('gonzo-jiyugaoka');
    expect(jiyugaokaMealVenue('gonzo-jiyugaoka')?.reservationUrl).toContain('tablecheck.com');
    expect(jiyugaokaMealCatalog.filter(venue=>Boolean(venue.reservationUrl)).length).toBeGreaterThan(1);
    for(const venue of jiyugaokaMealCatalog){
      expect(venue.address).toMatch(/東京都(?:目黒|世田谷)区/);
      expect(venue.evidence.coordinates.checkedAt).toMatch(/^2026-(11-30|12-01)$/);
      expect(venue.evidence.address.source).toMatch(/^https:\/\//);
      expect(venue.meals.every(item=>item.evidence.source?.startsWith('https://')&&item.price>0)).toBe(true);
    }
    expect(candidates().every(candidate=>candidate.source==='verified-pilot'&&!candidate.shop.photos)).toBe(true);
  });
  it('keeps only verified dishes for price filters and never assumes dietary or heat safety',()=>{
    expect(ids(slot,'399')).toEqual([]);
    expect(retainedJiyugaokaSelection('saizeriya-jiyugaoka')?.shop.menus).toEqual([]);
    expect(retainedJiyugaokaSelection('saizeriya-jiyugaoka')?.groupReason).toContain('22時以降');
    expect(ids(slot,'299')).toEqual([]);
    expect(jiyugaokaMealCandidates(config,[answer(),{...answer(),diet:['vegetarian']}],slot,tz)).toEqual([]);
    expect(jiyugaokaMealCandidates(config,[answer(),{...answer(),heat:'1'}],slot,tz)).toEqual([]);
    expect(jiyugaokaMealCandidates({...config,radius:1},[answer(),answer()],slot,tz)).toEqual([]);
    expect(jiyugaokaMealGenres(config,answer()).map(genre=>genre.id)).toEqual(expect.arrayContaining(['italian','thai','burger','pizza']));
  });
  it('does not surface unverifiable branch pricing for a cuisine preference',()=>{
    const italian={...answer(),restaurant:{...freshRestaurantPreferences(),genres:['italian'],important:['italian']}};
    expect(jiyugaokaMealCandidates(config,[italian,answer()],slot,tz).some(c=>c.shopId==='saizeriya-jiyugaoka')).toBe(false);
  });
  it('uses separate closing, food last order, and verified price windows without inventing an L.O.',()=>{
    expect(ids({...slot,start:'21:29',end:'22:00'})).toContain('ootoya-jiyugaoka-minami');
    expect(ids({...slot,start:'21:30',end:'22:00'})).not.toContain('ootoya-jiyugaoka-minami');
    expect(ids({...slot,date:'2026-12-04',start:'21:45',end:'22:50'})).not.toContain('matsuya-jiyugaoka');
    expect(ids({...slot,date:'2026-12-04',start:'22:00',end:'22:50'})).not.toContain('bamiyan-jiyugaoka-ekimae');
    expect(ids({...slot,date:'2026-12-03'})).not.toContain('usubane-jiyugaoka');
    expect(ids({...slot,date:'2026-12-04'})).not.toContain('usubane-jiyugaoka');
    expect(eligibleJiyugaokaMealSlot({...slot,date:'2026-12-31'},tz)).toBe(false);
    expect(jiyugaokaMealCandidates(config,[answer(),answer()],slot,'UTC')).toEqual([]);
    expect(jiyugaokaMealVenue('saizeriya-jiyugaoka')?.standardHours.lastOrder).toBeNull();
  });
  it('can show real stores with no slot without guaranteeing event-time service or base price',()=>{
    expect(ids(null)).toHaveLength(12);
    expect(candidates(null).every(candidate=>candidate.groupReason.includes('集合時の営業・空席は未確認'))).toBe(true);
    expect(candidates(null).find(candidate=>candidate.shopId==='matsuya-jiyugaoka')?.groupReason).toContain('通常時間帯の価格');
  });
  it('lists price references after branch-specific examples without promoting them as proven matches',()=>{
    const result=candidates();
    const reference=result.filter(candidate=>candidate.priceReference);
    expect(reference).toHaveLength(5);
    expect(result.slice(-reference.length)).toEqual(reference);
    expect(reference.every(candidate=>candidate.groupReason.includes('この店舗の価格は要確認'))).toBe(true);
  });
});
