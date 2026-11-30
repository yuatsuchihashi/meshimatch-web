import { describe, expect, it } from 'vitest';
import { findCatalogStations, getCatalogStation, isCatalogStationId, stationDataSource } from './station-catalog';

describe('official station search', () => {
  it('finds Hiroo in the pinned MLIT station data, with explicit lookup aliases', () => {
    const [hiroo] = findCatalogStations('広尾駅');
    expect(hiroo).toMatchObject({ name: '広尾', operator: '東京メトロ', lines: expect.arrayContaining(['2号線日比谷線']) });
    expect(findCatalogStations('ひろお')[0]?.id).toBe(hiroo.id);
    expect(findCatalogStations('HIROO')[0]?.id).toBe(hiroo.id);
    expect(getCatalogStation(hiroo.id)).toEqual(hiroo);
    expect(stationDataSource.id).toBe('mlit-n02-25');
  });

  it('disambiguates duplicate names by operator/line and leaves distinct IDs intact', () => {
    const matches = findCatalogStations('新宿駅').filter(s=>s.name==='新宿');
    expect(matches.map(s=>s.operator)).toEqual(expect.arrayContaining(['京王電鉄','小田急電鉄','東京メトロ','都営地下鉄']));
    expect(new Set(matches.map(s=>s.id)).size).toBe(matches.length);
    expect(matches.every(s=>s.lines.length>0)).toBe(true);
  });

  it('does not treat names, the legacy aliases, prototype properties or forged IDs as valid station IDs', () => {
    for(const input of ['広尾','hiroo','tokyo','__proto__','n02:station:000000000000000000000000']){
      expect(isCatalogStationId(input)).toBe(false);
      expect(getCatalogStation(input)).toBeUndefined();
    }
    expect(findCatalogStations('')).toEqual([]);
    expect(findCatalogStations('広尾'.repeat(100))).toEqual([]);
  });
});
