import { expect, it } from 'vitest';
import { findCatalogStations } from './station-catalog';
import { railEndpointCoverage, recommendRailAreas } from './rail-area-recommendations';

const id=(name:string,operator='東急電鉄')=>findCatalogStations(name).find(s=>s.name===name&&s.operator===operator)!.id;
const origins=[{originStationId:id('都立大学')},{originStationId:id('沼部')}];
it('ranks the actual in-between rail stations with measured topology only',()=>{
  const result=recommendRailAreas(origins);
  expect(result.status).toBe('ranked');
  if(result.status!=='ranked') return;
  expect(result.highlights.balancedStopsStationId).toBe(id('田園調布'));
  expect(result.highlights.fewestTransfersStationId).toBe(id('多摩川'));
  const top=result.candidates.find(x=>x.stationId===result.highlights.fewestTransfersStationId)!;
  expect(top.stationName).toBe('多摩川');
  expect(top.journeys).toEqual([
    {outbound:{stops:3,transfers:0,lines:['東横線'],transferStations:[]},onward:null},
    {outbound:{stops:1,transfers:0,lines:['東急多摩川線'],transferStations:[]},onward:null},
  ]);
  const denenchofu=result.candidates.find(x=>x.stationName==='田園調布')!;
  expect(denenchofu.journeys[1].outbound).toEqual({
    stops:2,transfers:1,lines:['東急多摩川線','東横線'],transferStations:['多摩川'],
  });
  expect(JSON.stringify(result)).not.toMatch(/minutes|arrival|duration/);
});
it('uses explicit inter-operator transfers and includes the onward journey independently',()=>{
  const hiroo=id('広尾','東京メトロ');
  const result=recommendRailAreas([{originStationId:hiroo,onwardStationId:id('沼部')}],[id('自由が丘')]);
  expect(result.status).toBe('ranked');
  if(result.status!=='ranked') return;
  expect(result.candidates[0].journeys[0]).toEqual({
    outbound:{stops:6,transfers:1,lines:['日比谷線','東横線'],transferStations:['中目黒']},
    onward:{stops:3,transfers:1,lines:['東横線','東急多摩川線'],transferStations:['多摩川']},
  });
});
it('does not confuse same-name unsupported stations across operators',()=>{
  const jr=id('恵比寿','東日本旅客鉄道');
  const result=recommendRailAreas([...origins,{originStationId:id('恵比寿','東京メトロ'),onwardStationId:jr}]);
  expect(result).toEqual({status:'unsupported',stationIds:[jr]});
});
it('does not force a transfer when an endpoint is an interchange',()=>{
  const result=recommendRailAreas(origins,[id('中目黒'),id('中目黒','東京メトロ')]);
  expect(result.status).toBe('ranked');
  if(result.status!=='ranked') return;
  expect(result.candidates).toHaveLength(1);
  expect(result.candidates[0].journeys[0].outbound).toMatchObject({stops:3, transfers:0,lines:['東横線']});
});

it.each([
  ['南武線','jr-nambu-tokyu-musashi-kosugi'],
  ['東海道線','jr-yokosuka-tokyu-musashi-kosugi'],
] as const)('uses the official JR %s walking interchange on both outward and onward legs', (line,kind)=>{
  const jr=findCatalogStations('武蔵小杉').find(s=>s.name==='武蔵小杉'&&s.operator==='東日本旅客鉄道'&&s.lines.includes(line))!.id;
  const tokyu=id('武蔵小杉');
  expect(railEndpointCoverage(jr)).toBe('walk-connection');
  expect(railEndpointCoverage(tokyu)).toBe('direct');
  const result=recommendRailAreas([{originStationId:jr,onwardStationId:jr}],[tokyu,id('自由が丘')]);
  if(result.status!=='ranked') throw Error('Expected supported JR walking connection');
  const hub=result.candidates.find(candidate=>candidate.stationId===tokyu)!;
  const hubLeg={stops:0,transfers:1,walkingInterchange:kind,lines:[],transferStations:['武蔵小杉（JR・東急間の徒歩連絡）']};
  expect(hub.journeys).toEqual([{outbound:hubLeg,onward:hubLeg}]);
  expect(hub.totalTransfers).toBe(2);
  const jiyugaoka=result.candidates.find(candidate=>candidate.stationName==='自由が丘')!;
  expect(jiyugaoka.worstStops).toBe(4);
  expect(jiyugaoka.worstTransfers).toBe(1);
  expect(jiyugaoka.journeys[0].outbound.lines).toEqual(['東横線']);
  expect(jiyugaoka.journeys[0].onward?.walkingInterchange).toBe(kind);
  expect(JSON.stringify(result)).not.toMatch(/minutes|duration/);
});

it('does not imply JR routing at other officially interchanging stations',()=>{
  const kamata=id('蒲田','東日本旅客鉄道');
  expect(railEndpointCoverage(kamata)).toBe('unsupported');
  expect(recommendRailAreas([{originStationId:kamata}])).toEqual({status:'unsupported',stationIds:[kamata]});
});
