import { describe, expect, it } from 'vitest';
import { getCatalogStation, findCatalogStations } from '@/lib/station-catalog';
import { railStationInterchangeGroups } from '@/lib/rail-station-interchanges';
import { stationPickerChoices } from './station-picker-choices';

const groups=railStationInterchangeGroups.map(group=>({id:group.members[0].stationId,name:group.name,
  stationIds:group.members.map(member=>member.stationId)}));
describe('verified physical-station groups',()=>{
  it('shows a single public station row with the exact three distinct Musashi-Kosugi endpoints',()=>{
    const result=stationPickerChoices(findCatalogStations('武蔵小杉'),groups,getCatalogStation);
    expect(result).toHaveLength(1);
    expect(result[0].kind==='group' && result[0].stations.map(station=>station.id)).toEqual(groups[0].stationIds);
  });
  it('keeps other same-name stations separate and supports Nakameguro',()=>{
    const n=stationPickerChoices(findCatalogStations('中目黒'),groups,getCatalogStation);
    expect(n[0].kind==='group' && n[0].stations.map(station=>station.id)).toEqual(groups[1].stationIds);
    const same=stationPickerChoices([{id:'same-a',name:'同名駅'},{id:'same-b',name:'同名駅'}],groups,getCatalogStation);
    expect(same.map(choice=>choice.kind)).toEqual(['station','station']);
  });
});
