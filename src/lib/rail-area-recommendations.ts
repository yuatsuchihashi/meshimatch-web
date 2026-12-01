import { findCatalogStations } from './station-catalog';
import { railStationInterchangeGroups } from './rail-station-interchanges';

export const railTopologySources = [
  { name:'東急電鉄 路線図', url:'https://www.tokyu.co.jp/railway/map/' },
  { name:'東急電鉄 武蔵小杉駅の乗り換え案内', url:'https://www.tokyu.co.jp/area/musashi-kosugi/station/' },
  { name:'JR東日本 武蔵小杉駅構内図', url:'https://www.jreast.co.jp/estation/stations/1527.html' },
  { name:'JR東日本・川崎市 武蔵小杉駅周辺の案内図', url:'https://www.jreast.co.jp/press/2018/yokohama/20180717_y01.pdf#page=1' },
  { name:'東京メトロ 日比谷線', url:'https://www.tokyometro.jp/station/line_hibiya/index.html' },
] as const;

// Official station order, not samples of travel times. Each adjacent pair is one
// interstation section. No express, through-service, timed wait or general street-walking routes.
const lines = [
  { id:'TY', name:'東横線', operator:'東急電鉄', stations:'渋谷 代官山 中目黒 祐天寺 学芸大学 都立大学 自由が丘 田園調布 多摩川 新丸子 武蔵小杉 元住吉 日吉 綱島 大倉山 菊名 妙蓮寺 白楽 東白楽 反町 横浜' },
  { id:'TM', name:'東急多摩川線', operator:'東急電鉄', stations:'多摩川 沼部 鵜の木 下丸子 武蔵新田 矢口渡 蒲田' },
  { id:'MG', name:'目黒線', operator:'東急電鉄', stations:'目黒 不動前 武蔵小山 西小山 洗足 大岡山 奥沢 田園調布 多摩川 新丸子 武蔵小杉 元住吉 日吉' },
  // Ends at 二子玉川 because stopping patterns differ on the shared western segment.
  { id:'OM', name:'大井町線', operator:'東急電鉄', stations:'大井町 下神明 戸越公園 中延 荏原町 旗の台 北千束 大岡山 緑が丘 自由が丘 九品仏 尾山台 等々力 上野毛 二子玉川' },
  { id:'H', name:'日比谷線', operator:'東京メトロ', stations:'中目黒 恵比寿 広尾 六本木 神谷町 虎ノ門ヒルズ 霞ヶ関 日比谷 銀座 東銀座 築地 八丁堀 茅場町 人形町 小伝馬町 秋葉原 仲御徒町 上野 入谷 三ノ輪 南千住 北千住' },
] as const;
type Line = typeof lines[number];
type Station = { id:string; name:string };
type Node = { station:Station; line:Line; edges:Edge[] };
type Edge = { to:Node; stops:number; transfers:number };
type Cost = { stops:number; transfers:number };
type WalkingInterchange = 'jr-nambu-tokyu-musashi-kosugi' | 'jr-yokosuka-tokyu-musashi-kosugi';
type RailPath = Cost & { lines:string[]; transferStations:string[]; walkingInterchange?:WalkingInterchange };
type JrInterchange = { kind:WalkingInterchange; platformLabel:string; tokyuStationId:string };
const [musashiKosugiGroup,nakameguroGroup]=railStationInterchangeGroups;
const [tokyuMusashiKosugi,...jrMusashiKosugi]=musashiKosugiGroup.members;
export const musashiKosugiJrInterchanges: ReadonlyMap<string, JrInterchange> = new Map(
  jrMusashiKosugi.map(member=>[member.stationId,{
    kind:member.walkingConnection,platformLabel:member.label,tokyuStationId:tokyuMusashiKosugi.stationId,
  }]),
);
const nodesByStation = new Map<string,Node[]>();
const nodesByLineStation = new Map<string,Node>();
const stationCandidates = new Map<string,Station>();
const relate = (a:Node,b:Node,stops:number,transfers:number) => {
  a.edges.push({to:b,stops,transfers}); b.edges.push({to:a,stops,transfers});
};
for(const line of lines){
  let prior:Node|undefined;
  for(const name of line.stations.split(' ')){
    const matches=findCatalogStations(name).filter(station=>station.name===name&&station.operator===line.operator);
    if(matches.length!==1) throw new Error(`Unresolved rail station: ${line.id} ${name}`);
    const station={id:matches[0].id,name};
    stationCandidates.set(station.id,station);
    const node:Node={station,line,edges:[]};
    nodesByLineStation.set(`${line.id}:${name}`,node);
    nodesByStation.set(station.id,[...(nodesByStation.get(station.id)??[]),node]);
    if(prior) relate(prior,node,1,0);
    prior=node;
  }
}
// Explicit official interchanges only; duplicate names do not imply transfers.
for(const [name,services] of [
  ['中目黒',['TY','H']], ['自由が丘',['TY','OM']], ['多摩川',['TY','MG','TM']],
  ['田園調布',['TY','MG']], ['武蔵小杉',['TY','MG']], ['日吉',['TY','MG']], ['大岡山',['MG','OM']],
] as const){
  for(let i=0;i<services.length;i++) for(let j=i+1;j<services.length;j++){
    relate(nodesByLineStation.get(`${services[i]}:${name}`)!,nodesByLineStation.get(`${services[j]}:${name}`)!,0,1);
  }
}
export const railCoverage = lines.map(({name,operator,stations})=>{
  const names=stations.split(' ');
  return {name,operator,firstStation:names[0],lastStation:names[names.length-1]};
});

const costCompare = (a:Cost,b:Cost) => a.stops-b.stops || a.transfers-b.transfers;
function shortestPaths(originStationIds:readonly string[]): Map<string,RailPath> {
  const distances = new Map<Node,Cost>();
  const pending = new Set<Node>();
  const previous = new Map<Node,{ from:Node; transfer:boolean }>();
  for(const id of originStationIds) for(const node of nodesByStation.get(id)??[]){
    distances.set(node,{stops:0,transfers:0}); pending.add(node);
  }
  const paths = new Map<string,RailPath>();
  while(pending.size){
    let current:Node|undefined;
    for(const node of pending) if(!current || costCompare(distances.get(node)!,distances.get(current)!)<0) current=node;
    if(!current) break;
    pending.delete(current);
    const cost=distances.get(current)!;
    const id=mapJourneyStation(current.station.id);
    if(!paths.has(id)){
      const traversedLines:string[]=[];
      const transferStations:string[]=[];
      let end=current;
      let prev=previous.get(end);
      while(prev){
        if(prev.transfer) transferStations.unshift(end.station.name);
        else if(traversedLines[0]!==end.line.name) traversedLines.unshift(end.line.name);
        end=prev.from; prev=previous.get(end);
      }
      paths.set(id,{...cost,lines:traversedLines,transferStations});
    }
    for(const edge of current.edges){
      const updated={stops:cost.stops+edge.stops,transfers:cost.transfers+edge.transfers};
      const existing=distances.get(edge.to);
      if(!existing||costCompare(updated,existing)<0){
        distances.set(edge.to,updated); previous.set(edge.to,{from:current,transfer:!!edge.transfers}); pending.add(edge.to);
      }
    }
  }
  return paths;
}

export type RailStationParticipant = { originStationId:string; onwardStationId?:string|null };
export type RailAreaCandidate = {
  stationId:string;
  stationName:string;
  worstStops:number; totalStops:number;
  worstTransfers:number; totalTransfers:number;
  journeys:{ outbound:RailPath; onward:RailPath|null }[];
};
export type RailRecommendation =
  | {status:'ranked';candidates:RailAreaCandidate[];highlights:{fewestTransfersStationId:string|null;balancedStopsStationId:string|null}}
  | {status:'unsupported';stationIds:string[]};

// A departure or arrival at the shared 中目黒 station can use either line.
// A journey continuing through 中目黒 must traverse the explicit transfer edge.
const nakameguroIds:string[]=nakameguroGroup.members.map(member=>member.stationId);
function mapJourneyStation(id:string){ return nakameguroIds.includes(id)?nakameguroIds[0]:id; }
// JR endpoints are pendant walking edges terminating at the Tokyu station, not
// interchangeable IDs or JR rail links. Add one explicit interchange on each
// affected leg. A walk-only leg to the Tokyu meeting point still counts as one.
export function railEndpointCoverage(id:string): 'direct'|'walk-connection'|'unsupported' {
  if(nodesByStation.has(id)) return 'direct';
  if(musashiKosugiJrInterchanges.has(id)) return 'walk-connection';
  return 'unsupported';
}
function endpointRailStation(id:string){ return mapJourneyStation(musashiKosugiJrInterchanges.get(id)?.tokyuStationId??id); }
function includeEndpointWalk(path:RailPath,id:string,outbound:boolean):RailPath {
  const interchange=musashiKosugiJrInterchanges.get(id);
  const orderedStations=outbound ? path.transferStations : [...path.transferStations].reverse();
  const orderedLines=outbound ? path.lines : [...path.lines].reverse();
  if(!interchange) return outbound ? path : {...path,transferStations:orderedStations,lines:orderedLines};
  const transfer='武蔵小杉（JR・東急間の徒歩連絡）';
  return {...path,transfers:path.transfers+1,walkingInterchange:interchange.kind,
    transferStations:outbound ? [transfer,...orderedStations] : [...orderedStations,transfer],lines:orderedLines};
}
export function recommendRailAreas(participants:readonly RailStationParticipant[],candidateStations?:readonly string[]):RailRecommendation {
  const needed=[...new Set(participants.flatMap(({originStationId,onwardStationId})=>onwardStationId?[originStationId,onwardStationId]:[originStationId]))];
  const stationIds=needed.filter(id=>railEndpointCoverage(id)==='unsupported');
  if(!participants.length||stationIds.length) return {status:'unsupported',stationIds};
  const cache=new Map<string,Map<string,RailPath>>();
  for(const endpoint of needed.map(endpointRailStation)){
    if(!cache.has(endpoint)) cache.set(endpoint,shortestPaths(nakameguroIds.includes(endpoint)?nakameguroIds:[endpoint]));
  }
  const candidates:RailAreaCandidate[]=[];
  const ids=[...new Set((candidateStations??[...stationCandidates.keys()]).map(mapJourneyStation))];
  for(const stationId of ids){
    const station=stationCandidates.get(stationId);
    if(!station) continue;
    // Search once per participant station, rather than once per candidate.
    const lookup=(id:string)=>cache.get(endpointRailStation(id))?.get(stationId);
    const journeys:RailAreaCandidate['journeys']=[];
    for(const {originStationId,onwardStationId} of participants){
      const path=lookup(originStationId);
      const onward=onwardStationId ? lookup(onwardStationId) : null;
      if(!path||(onwardStationId&&!onward)) break;
      journeys.push({outbound:includeEndpointWalk(path,originStationId,true),onward:onward&&onwardStationId
        ? includeEndpointWalk(onward,onwardStationId,false) : null});
    }
    if(journeys.length!==participants.length) continue;
    const legs=journeys.flatMap(({outbound,onward})=>onward?[outbound,onward]:[outbound]);
    candidates.push({
      stationId,stationName:station.name,journeys,
      worstStops:Math.max(...legs.map(leg=>leg.stops)),totalStops:legs.reduce((sum,leg)=>sum+leg.stops,0),
      worstTransfers:Math.max(...legs.map(leg=>leg.transfers)),totalTransfers:legs.reduce((sum,leg)=>sum+leg.transfers,0),
    });
  }
  candidates.sort((a,b)=>a.worstStops-b.worstStops || a.worstTransfers-b.worstTransfers ||
    a.totalStops-b.totalStops || a.totalTransfers-b.totalTransfers || a.stationName.localeCompare(b.stationName,'ja'));
  const simplest=[...candidates].sort((a,b)=>a.worstTransfers-b.worstTransfers ||
    a.totalTransfers-b.totalTransfers || a.worstStops-b.worstStops || a.totalStops-b.totalStops)[0];
  return {status:'ranked',candidates,highlights:{
    fewestTransfersStationId:simplest?.stationId??null,
    balancedStopsStationId:candidates[0]?.stationId??null,
  }};
}
