import { classifyVisit, type VisitSignal } from '../restaurants/visit-eligibility';
import { comparePilotRanks, summarizeAccess } from './rank';

export type Requirement = 'none' | 'food' | 'drink' | 'six' | 'children';
type Location = {stationId: string; label: string};
export type Journey = {
  participantId: string; venueId: string; leg: string; status: string;
  minutes: number | null; notes: string; sourceUrls: string[];
  mode?: string | null; railMinutes?: number | null; walkMinutes?: number | null; waitMinutes?: number | null;
};
export type TravelFixture = {
  scenario: {date: string; timezone: string; meetingAt: string; leaveAt?: string | null; description: string};
  participants: {id: string; label: string; origin: Location; onward?: Location | null}[];
  venues: {id: string; name: string; stationLinks: {stationId: string; label: string; exit: string | null; walkMinutes: number | null; sourceUrl: string}[]}[];
  journeys: Journey[];
};
type Hours = {
  weekday: number | null; localDate: string | null; closed: boolean; opensMin: number | null;
  closesMin: number | null; foodLastOrderMin: number | null; drinkLastOrderMin: number | null;
  sourceUrl: string; checkedOn: string;
};
export type VenueFacts = {id: string; name: string; url: string; hours: Hours[];
  access: {station: string; exit: string | null; walkMinutes: number | null; sourceUrl: string}[];
  maxTogether?: {count: number; sourceUrl: string}[];
  features?: {key: string; available: boolean; sourceUrl: string}[]};
export type ReviewInput = {travel: TravelFixture; facts: VenueFacts[]};

const timeLabel = (m: number) => String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');

function hardCheck(requirement: Requirement, facts: VenueFacts | undefined, date: string, minute: number):
  { signal: VisitSignal; reason: string; url?: string } {
  if (requirement === 'none') return {signal:'pass',reason:'今回、店舗の必須条件は指定なし'};
  if (requirement === 'six') {
    const capacity=facts?.maxTogether ?? [];
    if (capacity.length!==1) return {signal:'unknown',reason:'一緒に座れる最大人数が未確認'};
    return {signal:capacity[0].count>=6?'pass':'fail',reason:`一緒に座れる最大 ${capacity[0].count}人`,url:capacity[0].sourceUrl};
  }
  if (requirement === 'children') {
    const observation=facts?.features?.find(f=>f.key==='kids_menu_available');
    if (!observation) return {signal:'unknown',reason:'キッズメニューの有無が未確認'};
    return {signal:observation.available?'pass':'fail',reason:observation.available?'公式のキッズメニューあり':'キッズメニューなし',url:observation.sourceUrl};
  }
  const weekday = new Date(date+'T12:00:00Z').getUTCDay();
  const dated = facts?.hours.filter(h=>h.localDate===date) ?? [];
  const rows = dated.length ? dated : (facts?.hours.filter(h=>h.weekday===weekday) ?? []);
  if (rows.length!==1) return {signal:'unknown',reason:'この曜日・日の注文条件が未確認'};
  const h=rows[0];
  const cutoff=requirement==='food' ? h.foodLastOrderMin : h.drinkLastOrderMin;
  if (h.closed) return {signal:'fail',reason:'登録情報では休業',url:h.sourceUrl};
  if (h.opensMin===null || h.closesMin===null)
    return {signal:'unknown',reason:'営業時間が未確認',url:h.sourceUrl};
  if (minute<h.opensMin || minute>=h.closesMin)
    return {signal:'fail',reason:'登録営業時間外',url:h.sourceUrl};
  if (cutoff===null || minute===cutoff) return {signal:'unknown',reason:'この時刻の注文可否は未確認',url:h.sourceUrl};
  return {signal:minute<cutoff?'pass':'fail',reason:'登録ラストオーダー '+timeLabel(cutoff),url:h.sourceUrl};
}

export function makeReview(input: ReviewInput, requirement: Requirement) {
  const {travel,facts}=input;
  const [hour,minute]=travel.scenario.meetingAt.split(':').map(Number);
  const candidates=travel.venues.map((v,index)=>{
    const fact=facts.find(f=>f.id===v.id);
    const condition=hardCheck(requirement,fact,travel.scenario.date,hour*60+minute);
    const access=travel.participants.map((p)=>{
      const matches=travel.journeys.filter(j=>j.leg==='inbound' && j.participantId===p.id && j.venueId===v.id);
      return {person:p,journey:matches.length===1?matches[0]:null};
    });
    const accessMinutes=access.map(({journey:j})=>j?.status==='estimate' && j.minutes!==null && Number.isFinite(j.minutes) && j.minutes>=0?j.minutes:null);
    return {
      id:v.id,name:v.name,access,stationLinks:v.stationLinks,verifiedAccess:fact?.access ?? [],accessMinutes,condition,
      baselineScore:travel.venues.length-index,
      eligibility:classifyVisit(requirement==='none'?[]:[{key:requirement,priority:'must',signal:condition.signal}]).bucket,
      stats:summarizeAccess(accessMinutes),
    };
  });
  return comparePilotRanks(candidates);
}
