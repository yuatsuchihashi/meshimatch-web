import { describe, expect, it } from 'vitest';
import { freshAnswer, freshCafePreferences } from '../instant/discovery';
import { eligibleUenoSlot, uenoCafeCandidates } from './real-cafe';
import { sharedShopInvitation } from './shared-shop-invitation';
import type { ScheduleOption } from '../schedule';
import type { ShopPoll } from '../shop-poll';

const TZ='Asia/Tokyo';
const slot:ScheduleOption={id:'date',date:'2026-12-12',period:'custom',start:'17:25',end:'18:45'};
const config={areaId:'ueno',mode:'カフェ・軽食',radius:1000,partySize:2};
const guest=(budget='1000')=>({...freshAnswer(),budget,cafe:freshCafePreferences()});
const search=(date=slot,budget='1000')=>uenoCafeCandidates(config,[guest(budget),guest(budget)],date,TZ);
const ids=(result:ReturnType<typeof search>)=>result.map(x=>x.shopId);
const all=['sanrio-garden-ueno','mihashi-ueno-honten','everyones-ueno-park'];
describe('sourced Ueno cafe pilot',()=>{
  it('compares three Saturday choices and keeps two after the Friday Sanrio closure',()=>{
    const friday={...slot,date:'2026-12-11'};
    expect(eligibleUenoSlot(friday,TZ)).toBe(true);
    expect(ids(search())).toEqual(all);
    expect(ids(search(friday))).toEqual(all.slice(1));
    expect(ids(search({...slot,end:'19:00'}))).toEqual(all.slice(1)); // Sanrio 90-minute limit
    expect(eligibleUenoSlot({...slot,date:'2026-12-24'},TZ)).toBe(false);
    expect(eligibleUenoSlot(slot,'UTC')).toBe(false);
    expect(eligibleUenoSlot({...slot,start:'17:99'},TZ)).toBe(false);
    expect(ids(search({...slot,start:'20:10',end:'20:50'}))).toEqual(all.slice(0,2));
  });
  it('applies distinct prices and leaves dietary requirements unverified',()=>{
    expect(ids(search(slot,'679'))).toEqual([]);
    expect(ids(search(slot,'699'))).toEqual([all[1]]);
    expect(ids(search(slot,'849'))).toEqual(all.slice(0,2));
    expect(ids(search(slot,'850'))).toEqual(all);
    expect(uenoCafeCandidates(config,[guest(),{...guest(),diet:['vegetarian']}],slot,TZ)).toEqual([]);
  });
  it('uses combined order prices and does not let a drink cover a dessert requirement',()=>{
    const dessert=(budget:string)=>({...guest(budget),cafe:{...freshCafePreferences(),plan:'drink-dessert'}});
    const desserts=(budget:string,option=slot)=>uenoCafeCandidates(config,[dessert(budget),dessert(budget)],option,TZ);
    expect(ids(desserts('1359'))).toEqual([]);
    expect(ids(desserts('1360'))).toEqual([all[1]]);
    expect(ids(desserts('2429'))).toEqual([all[1]]);
    expect(ids(desserts('2430'))).toEqual(all.slice(1));
    expect(ids(desserts('2330',{...slot,date:'2026-12-11'}))).toEqual(all.slice(1));
  });
  it('generates a different exact address for each selected venue without fabricated reservations',()=>{
    const poll:ShopPoll={id:'demo',scheduleId:'demo',source:'schedule',title:'',dateOption:slot,timezone:TZ,config,
      contextKey:'test',shortlistVersion:'test',participants:[],candidates:search(),suggestions:[],selectedShopId:null};
    expect(sharedShopInvitation(poll)).toBeNull();
    for(const [i,address] of ['上野2-14-30','上野4-9-7','上野公園8-4'].entries()){
      const invite=sharedShopInvitation({...poll,selectedShopId:all[i]})!;
      expect(invite.sample).toBeUndefined();
      expect(new URL(invite.mapUrl!).searchParams.get('query')).toContain(address);
      expect(Boolean(invite.reservationUrl)).toBe(i===0);
      expect(invite.text).toContain('17:25–18:45（日本時間）');
    }
  });
});
