import { describe, expect, it } from 'vitest';
import { freshAnswer, freshCafePreferences } from '../instant/discovery';
import { eligibleUenoSlot, uenoCafeCandidates } from './real-cafe';
import type { ScheduleOption } from '../schedule';

const slot:ScheduleOption={id:'date',date:'2026-12-12',period:'custom',start:'17:25',end:'18:45'};
const config={areaId:'ueno',mode:'カフェ・軽食',radius:1000,partySize:2};
const guest=()=>({...freshAnswer(),cafe:freshCafePreferences()});
describe('sourced Ueno cafe pilot',()=>{
  it('observes December exceptions, time zone, last order and party duration',()=>{
    expect(eligibleUenoSlot(slot,'Asia/Tokyo')).toBe(true);
    expect(eligibleUenoSlot({...slot,date:'2026-12-11'},'Asia/Tokyo')).toBe(false);
    expect(eligibleUenoSlot({...slot,start:'20:30',end:'21:00'},'Asia/Tokyo')).toBe(false);
    expect(eligibleUenoSlot({...slot,end:'19:00'},'Asia/Tokyo')).toBe(false);
    expect(eligibleUenoSlot({...slot,date:'2026-12-24'},'Asia/Tokyo')).toBe(false);
    expect(eligibleUenoSlot(slot,'UTC')).toBe(false);
  });
  it('does not fill missing facts with mock menu or dietary matches',()=>{
    const result=uenoCafeCandidates(config,[guest(),{...guest(),budget:'700'}],slot,'Asia/Tokyo');
    expect(result[0]).toMatchObject({source:'verified-pilot',shop:{menus:[{price:700,kind:'drink'}]}});
    for(const blocked of [{...guest(),budget:'699'},{...guest(),diet:['vegetarian']},
      {...guest(),cafe:{...freshCafePreferences(),important:['dessert']}},
      {...guest(),cafe:{...freshCafePreferences(),plan:'drink-dessert' as const}}]){
      expect(uenoCafeCandidates(config,[guest(),blocked],slot,'Asia/Tokyo')).toEqual([]);
    }
  });
});
