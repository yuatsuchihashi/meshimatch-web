import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { listStations, setupStationMaster } from './station-master.mjs';
import { buildN02Catalog, importN02, stationMasterSummary, snapshot } from './station-master-n02.mjs';

const feature = (operator, line, name, code, group) => ({properties:{
  N02_004:operator, N02_003:line, N02_005:name, N02_005c:code, N02_005g:group
}});
const build = (...features) => buildN02Catalog({type:'FeatureCollection',features});
const ginza = feature('東京地下鉄','3号線銀座線','浅草','001','001');
const toei = feature('東京都','1号線浅草線','浅草','002','001');
const hibiya = feature('東京地下鉄','2号線日比谷線','上野','003','003');

test('N02 collapses duplicate features, not unrelated stations with the same name', () => {
  const catalog = build(ginza, ginza, toei, hibiya,
    feature('同じ事業者','線甲','同名','004','004'), feature('同じ事業者','線乙','同名','005','005'));
  assert.equal(catalog.featureCount, 6);
  assert.equal(catalog.records.length, 5);
  assert.equal(catalog.stations.filter(s => s.name_ja === '浅草').length, 2);
  assert.equal(catalog.stations.filter(s => s.name_ja === '同名').length, 2);
  assert.deepEqual(build(toei, ginza), build(ginza, toei));
  assert.throws(() => build(ginza, feature('他社','線','駅','001','001')), /Conflicting/);
  assert.throws(() => build({}), /Missing/);
});

test('snapshot import is repeatable and preserves the verified operator numbers', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await setupStationMaster(db);
  const catalog = build(ginza, ginza, toei, hibiya);
  const source = {...snapshot, id:'fixture'};
  await importN02(db, catalog, source);
  const counts = await stationMasterSummary(db);
  await importN02(db, catalog, source);
  assert.deepEqual(await stationMasterSummary(db), counts);
  assert.deepEqual(counts, {operators:2, lines:3, stations:4, station_lines:5, source_records:3});
  assert.deepEqual((await listStations(db,'浅草')).map(r=>r.code).sort(), ['A18','G19']);
  assert.deepEqual((await listStations(db,'上野')).map(r=>r.code).sort(), ['G16',null]);
  await assert.rejects(importN02(db,catalog,{...source,sha256:'0'.repeat(64)}), /different checksum/);
  assert.deepEqual(await stationMasterSummary(db), counts);
});
