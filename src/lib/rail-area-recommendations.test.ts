import { expect, it } from 'vitest';
import { findCatalogStations } from './station-catalog';
import { recommendRailAreas } from './rail-area-recommendations';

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
