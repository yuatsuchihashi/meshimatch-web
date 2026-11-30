import { describe, expect, it } from 'vitest';
import { freshAnswer, freshRestaurantPreferences } from '../instant/discovery';
import { sharedShopInvitation } from './shared-shop-invitation';
import { eligibleUenoMealSlot, uenoMealCandidates, uenoMealGenres, uenoMealVenue } from './real-restaurant';
import type { ScheduleOption } from '../schedule';
import type { ShopPoll } from '../shop-poll';

const c={areaId:'ueno',mode:'食事',radius:1000,partySize:2,catalog:'ueno-real' as const};
const slot:ScheduleOption={id:'meal',date:'2026-12-05',period:'custom',start:'17:00',end:'18:00'};
const tz='Asia/Tokyo';
const a=(budget='1500')=>({...freshAnswer(),budget,restaurant:freshRestaurantPreferences()});
const search=(option=slot,budget='1500')=>uenoMealCandidates(c,[a(budget),a(budget)],option,tz);
const ids=(option=slot,budget='1500')=>search(option,budget).map(x=>x.shopId);

describe('official Ueno meal pilot',()=>{
  it('uses real evidence for the supported slot, brands and order examples',()=>{
    expect(eligibleUenoMealSlot(slot,tz)).toBe(true);
    expect(ids()).toEqual(['ootoya-ueno-koen','sushiro-ueno']);
    const meals=search().flatMap(x=>x.shop.menus);
    expect(meals.map(x=>x.price)).toEqual([1060,1230,750]);
    for(const m of meals)expect(m.evidence.source).toMatch(/^https:\/\/www\.(ootoya\.com|akindo-sushiro\.co\.jp)\//);
    expect(search().every(x=>x.source==='verified-pilot'&&!x.shop.photos)).toBe(true);
  });
  it('applies each check conservatively and never fills no matches with samples',()=>{
    expect(ids(slot,'800')).toEqual(['sushiro-ueno']);
    expect(ids(slot,'749')).toEqual([]);
    expect(uenoMealCandidates(c,[a(),{...a(),diet:['vegetarian']}],slot,tz)).toEqual([]);
    expect(uenoMealCandidates(c,[a(),{...a(),heat:'1'}],slot,tz)).toEqual([]);
    expect(uenoMealCandidates(c,[a()],slot,tz)).toEqual([]);
    expect(uenoMealCandidates({...c,areaId:'shinjuku'},[a(),a()],slot,tz)).toEqual([]);
    expect(uenoMealCandidates(c,[a(),a()],slot,'UTC')).toEqual([]);
    expect(ids({...slot,date:'2026-12-24'})).toEqual([]);
  });
  it('uses verified locations and does not claim opening at an unspecified meeting time',()=>{
    const result=uenoMealCandidates(c,[a(),a()],null,'');
    expect(result.map(x=>x.shopId)).toEqual(['ootoya-ueno-koen','sushiro-ueno']);
    expect(result[0].shop.coordinates).toEqual({lat:35.70956,lng:139.773148});
    expect(result.every(x=>x.groupReason.includes('集合時の営業・空席は未確認'))).toBe(true);
  });
  it('uses branch hours and last order, including a different weekend opening',()=>{
    expect(ids({...slot,start:'10:30',end:'11:30'})).toEqual(['ootoya-ueno-koen','sushiro-ueno']);
    expect(ids({...slot,date:'2026-12-04',start:'10:30',end:'11:30'})).toEqual(['ootoya-ueno-koen']);
    expect(ids({...slot,start:'22:29',end:'23:00'})).toHaveLength(2);
    expect(ids({...slot,start:'22:30',end:'23:00'})).toEqual([]);
    expect(ids({...slot,start:'22:00',end:'23:01'})).toEqual([]);
  });
  it('uses only known genres and a verified restaurant invitation',()=>{
    const wanted={...a(),restaurant:{...freshRestaurantPreferences(),genres:['sushi'],important:['sushi']}};
    expect(uenoMealGenres(c,a()).map(x=>x.id)).toEqual(['sushi']);
    const candidates=uenoMealCandidates(c,[wanted,a()],slot,tz);
    expect(candidates[0].shopId).toBe('sushiro-ueno');
    const poll={id:'sourced-meal',scheduleId:'s1',title:'実店舗',dateOption:slot,timezone:tz,config:c,
      contextKey:'k',shortlistVersion:'v',participants:[],candidates,suggestions:[],selectedShopId:candidates[0].shopId} satisfies ShopPoll;
    const invite=sharedShopInvitation(poll);
    expect(invite?.sample).toBeUndefined();
    expect(invite?.place).toContain('上野オリエンタルビルB1');
    expect(invite?.reservationUrl).toBe(uenoMealVenue('sushiro-ueno')?.reservationUrl);
    expect(sharedShopInvitation({...poll,selectedShopId:'ootoya-ueno-koen'})?.reservationUrl).toBeUndefined();
  });
});
