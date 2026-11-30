import type { Journey, TravelFixture } from '../overnight-pilot/review-model';

export const SERVICE_DATE = '2026-12-05';
export const FIRST_MEETING = '16:00';
export const LAST_MEETING = '19:00';
export const ORIGINS = {
  E08: '本郷三丁目（大江戸線）', E09: '上野御徒町（大江戸線）',
  E10: '新御徒町（大江戸線）', E11: '蔵前（大江戸線）',
  E12: '両国（大江戸線）', A17: '蔵前（浅草線）',
} as const;
export type Origin = keyof typeof ORIGINS;
type RailStop = Origin | 'A18';
type Timetable = { minutes: number[]; source: string };
const eodo = (stop: string, dir: 'A' | 'B', phase: number): Timetable => ({
  source: `https://www.kotsu.metro.tokyo.jp/subway/timetable/oedo/${stop}${dir}H.html`,
  minutes: [15,16,17,18].flatMap(h => Array.from({length: 10}, (_,i) => h*60+phase+i*6)),
});
const oedoOrder: Origin[] = ['E08','E09','E10','E11','E12'];
const oedo: Partial<Record<Origin, Partial<Record<'A'|'B', Timetable>>>> = {
  E08: {B:eodo('E08','B',5)}, E09: {A:eodo('E09','A',4), B:eodo('E09','B',1)},
  E10: {A:eodo('E10','A',3), B:eodo('E10','B',3)},
  E11: {A:eodo('E11','A',1), B:eodo('E11','B',5)}, E12: {A:eodo('E12','A',4)},
};
const asakusa = {
  source: 'https://www.kotsu.metro.tokyo.jp/subway/timetable/asakusa/A17NH.html',
  minutes: [
    [6,12,17,22,26,31,36,44,48,52,57],
    [2,7,12,17,26,32,37,42,46,51,56],
    [4,7,12,17,22,27,32,37,46,51,57],
    [2,7,12,17,25,29,33,37,42,47,52,57],
  ].flatMap((row,i)=>row.map(m=>(i+15)*60+m)),
};
const toeiGuide='https://www.kotsu.metro.tokyo.jp/toei-guide/guide2026.pdf';
const kuramaeMap='https://www.kotsu.metro.tokyo.jp/subway/stations/kuramae.html';
const venueGuide='https://www.kotsu.metro.tokyo.jp/pickup_information/magazine/fureai/web/thema/2026-02/';
const INTERNAL_EXIT = 3; // explicitly an assumption, from arrival platform to exit
const TRANSFER = 8; // deliberately a provisional platform-to-platform allowance
type Path = {start: number; end: number; notes: string; sources: string[]; boardings:number[]; transfer: boolean};
function clock(m:number) { return `${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`; }
export function parseMeeting(value: string) {
  if (!/^\d\d:\d\d$/.test(value)) return null;
  const [h,m]=value.split(':').map(Number);
  return h>=16 && h<=19 && m<60 && (h<19 || m===0) ? h*60+m : null;
}
export function isOrigin(value: string): value is Origin { return Object.hasOwn(ORIGINS,value); }

function rides(from: RailStop,to: RailStop,ready: number | null): Path[] {
  if(from===to) return [];
  const a=oedoOrder.indexOf(from as Origin), b=oedoOrder.indexOf(to as Origin);
  const schedule=(from==='A17'&&to==='A18') ? asakusa : a>=0&&b>=0 ? oedo[from as Origin]?.[a<b?'B':'A'] : undefined;
  if (!schedule) return [];
  const ride=a>=0&&b>=0 ? Math.abs(a-b)*2 : 2;
  return schedule.minutes.filter(t=>ready===null || t>=ready).map(t=>({
    start:t,end:t+ride,notes:`${from} ${clock(t)}発 → ${to}（乗車約${ride}分）`,
    sources:[schedule.source,toeiGuide],boardings:[t],transfer:false,
  }));
}

export const DESTINATIONS: Record<string, {stop: RailStop; walk:number; exit:string; source:string}[]> = {
  'sanrio-garden-ueno': [{stop:'E09',walk:4,exit:'A5',source:'https://paselabo.pasela.co.jp/sanriocharacters-garden-cafe/'}],
  'dandelion-kuramae': [{stop:'E11',walk:7,exit:'A6',source:venueGuide},{stop:'A17',walk:3,exit:'A0・A3',source:venueGuide}],
  'umezono-asakusa': [{stop:'A18',walk:5,exit:'A4',source:venueGuide}],
};
function pathsTo(from: Origin,to: RailStop, deadline: number): Path[] {
  if(from===to) return [{start:deadline,end:deadline,notes:'出発駅と到着駅が同じ（乗車なし）',sources:[],boardings:[],transfer:false}];
  const direct=rides(from,to,null);
  const transferFrom=from==='A17'?'A17':'E11';
  const transferTo=from==='A17'?'E11':'A17';
  if((from==='A17' && to==='A18') || (from!=='A17' && to.startsWith('E'))) return direct;
  const first=from===transferFrom
    ? [{start:deadline-TRANSFER,end:deadline-TRANSFER,notes:'',sources:[],boardings:[],transfer:false}]
    : rides(from,transferFrom,null);
  // When starting at the transfer platform, begin walking just before the chosen connecting train.
  if (from===transferFrom && to!==transferTo) {
    return rides(transferTo,to,null).map(p=>({...p,start:p.start-TRANSFER, notes:`蔵前で地上連絡（仮${TRANSFER}分） → ${p.notes}`,sources:[kuramaeMap,...p.sources],transfer:true}));
  }
  return first.flatMap(p=>{
    const ready=p.end+TRANSFER;
    const second=to===transferTo ? [{start:ready,end:ready,notes:'',sources:[],boardings:[],transfer:false}]
      : rides(transferTo,to,ready).slice(0,1);
    return second.map(q=>({start:p.start,end:q.end,
      notes:[p.notes,`蔵前で地上連絡（仮${TRANSFER}分）`,q.notes].filter(Boolean).join(' → '),
      sources:[...p.sources,kuramaeMap,...q.sources],boardings:[...p.boardings,...q.boardings],transfer:true}));
  });
}

export function estimateRoute(from: Origin,venueId: string,meetingAt: string) {
  const minute=parseMeeting(meetingAt);
  if(minute===null||!isOrigin(from)) return null;
  const routes=(DESTINATIONS[venueId]??[]).flatMap(d =>
    pathsTo(from,d.stop,minute-d.walk-INTERNAL_EXIT)
      .map(p=>({...p,door:p.end+d.walk+INTERNAL_EXIT,d})).filter(p=>p.door<=minute));
  routes.sort((a,b)=>b.start-a.start||a.door-b.door||Number(a.transfer)-Number(b.transfer));
  const best=routes[0];
  if(!best) return null;
  return {
    minutes:best.door-best.start, buffer:minute-best.door, departure:best.start, arrival:best.door,
    ...best,
    note:`${clock(best.start)} ホームから → ${clock(best.door)} 店着の目安。 ${best.notes}。 ${best.d.exit}出口まで仮${INTERNAL_EXIT}分＋出口から徒歩約${best.d.walk}分。`,
    sourceUrls:[...new Set([...best.sources,best.d.source])],
  };
}

export function buildMeetupTravel(base:TravelFixture,origins: Origin[],meetingAt:string):TravelFixture{
  const participants=origins.map((o,i)=>({ id:`guest-${i+1}`, label:`${i+1}人目`,origin:{stationId:o,label:ORIGINS[o]}}));
  const journeys:Journey[]=participants.flatMap((p,i)=>base.venues.map(v=>{
    const r=estimateRoute(origins[i],v.id,meetingAt);
    return {participantId:p.id,venueId:v.id,leg:'inbound',status:r?'estimate':'unknown',minutes:r?.minutes??null,
      notes:r?.note??'この範囲では経路を推定できません。',sourceUrls:r?.sourceUrls??[]};
  }));
  return {...base,participants,journeys,scenario:{date:SERVICE_DATE,timezone:'Asia/Tokyo',meetingAt,description:'上野・浅草・蔵前の土曜ダイヤを使った目安。'}};
}
