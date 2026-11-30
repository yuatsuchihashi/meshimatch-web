import { describe,expect,it } from 'vitest';
import { estimateRoute,ORIGINS,parseMeeting,buildMeetupTravel,type Origin } from './local-transit';
import { canChooseMeetupVenue, decideMeetup } from './decision';
import base from '../../../data/overnight-travel.json';
import facts from '../../../data/overnight-venue-snapshot.json';
const three:Origin[]=['E08','E10','E12'];
const at=(time:string,origins=three)=>({travel:buildMeetupTravel(base,origins,time),facts});
describe('specific Saturday timetable from selected platforms to venue',()=>{
  it('covers all selectable origins and endpoints in its advertised window',()=>{
    for(const origin of Object.keys(ORIGINS) as Origin[]) for(const id of base.venues.map(v=>v.id)) for(const time of ['16:00','17:00','18:43','19:00']){
      const r=estimateRoute(origin,id,time);
      expect(r,`${origin} ${id} ${time}`).not.toBeNull();
      expect(r!.arrival).toBeLessThanOrEqual(parseMeeting(time)!);
      expect(r!.minutes).toBeGreaterThan(0);
    }
  });
  it('changes trains with the chosen meeting time',()=>{
    const a=estimateRoute('E08','sanrio-garden-ueno','17:00')!;
    const b=estimateRoute('E08','sanrio-garden-ueno','17:06')!;
    expect(a.boardings).toEqual([16*60+47]);expect(b.boardings).toEqual([16*60+53]);
  });
  it('does not send the passenger to the other Kuramae line exit or make them board from the correct platform',()=>{
    const r=estimateRoute('A17','dandelion-kuramae','17:00')!;
    expect(r.d.exit).toBe('A0・A3');
    expect(r.boardings).toEqual([]);expect(r.transfer).toBe(false);
    expect(estimateRoute('E11','dandelion-kuramae','17:00')!.d.exit).toBe('A6');
  });
  it('counts the outdoor transfer, chooses boarding times in order, and skips the nonstopping train',()=>{
    const r=estimateRoute('E10','umezono-asakusa','17:00')!;
    expect(r.transfer).toBe(true);expect(r.boardings).toHaveLength(2);
    expect(r.boardings[1]-r.boardings[0]).toBeGreaterThanOrEqual(10);
    const a=estimateRoute('A17','umezono-asakusa','16:33')!;
    expect(a.boardings).toEqual([16*60+17]); // 16:21 Airport Limited Express is not a Kuramae departure.
  });
  it('returns unknown for unverified time or venue inputs',()=>{
    expect(estimateRoute('E08','umezono-asakusa','19:01')).toBeNull();
    expect(estimateRoute('E08','other','17:00')).toBeNull();
    expect(parseMeeting('16:60')).toBeNull();
  });
});
describe('shared decision without assuming availability',()=>{
  it('recommends all three within the normal opening hours for the sample',()=>{
    expect(decideMeetup(at('17:00'),{needs:['any','any','any'],together:false,kids:false}).eligible).toHaveLength(3);
  });
  it('splits closed venues and keeps every unknown seating case out of the decision list',()=>{
    const result=decideMeetup(at('18:05'),{needs:['any','any','any'],together:true,kids:false});
    expect(result.eligible).toHaveLength(0);
    expect(result.uncertain).toHaveLength(2);
    expect(result.excluded.map(v=>v.id)).toEqual(['umezono-asakusa']);
  });
  it('requires all hard needs and does not equate being open with accepting food orders',()=>{
    const result=decideMeetup(at('17:00'),{needs:['food','drink','any'],together:false,kids:true});
    expect(result.eligible.map(v=>v.id)).toEqual(['sanrio-garden-ueno']);
    expect(result.uncertain).toHaveLength(2);
  });
});

describe('manual confirmation is limited to the selected venue and outstanding requirements',()=>{
  it('accepts known conditions without requiring manual confirmation',()=>{
    expect(canChooseMeetupVenue({missing:[],failed:[]},[])).toBe(true);
  });
  it('requires all uncertain conditions to be checked, but never overrides a known incompatibility',()=>{
    const v={missing:['席','食事'],failed:[]};
    expect(canChooseMeetupVenue(v,[])).toBe(false);
    expect(canChooseMeetupVenue(v,['席','無関係'])).toBe(false);
    expect(canChooseMeetupVenue(v,['席','食事'])).toBe(true);
    expect(canChooseMeetupVenue({...v,failed:['営業時間外']},['席','食事'])).toBe(false);
  });
  it('does not conflate unknown food and drink cutoffs',()=>{
    const r=decideMeetup(at('17:00'),{needs:['food','drink','any'],together:false,kids:false});
    expect(r.uncertain.find(v=>v.id==='dandelion-kuramae')?.missing).toEqual(['集合時刻に食事を注文できるか','集合時刻に飲み物を注文できるか']);
  });
});
