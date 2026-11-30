import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { listStations, setupStationMaster } from './station-master.mjs';

test('station master imports official codes once and distinguishes same-name stations', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await setupStationMaster(db);
  await setupStationMaster(db);
  const rows = await listStations(db);
  assert.deepEqual(rows.map(({code}) => code).sort(), ['A17', 'A18', 'G16', 'G19']);
  assert.deepEqual(rows.filter(({station}) => station === '浅草').map(({station_id}) => station_id),
    ['toei:asakusa', 'tokyo-metro:asakusa']);
  const { rows: ledger } = await db.query('select id from public.local_station_migrations');
  assert.deepEqual(ledger, [{id: '025_station_master'}]);
});

test('station master blocks cross-operator linking and duplicate codes on one line', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await setupStationMaster(db);
  await db.exec(`insert into public.transit_stations (id, operator_id, name_ja)
    values ('toei:test','toei','テスト駅')`);
  const insert = `insert into public.transit_station_lines
    values ($1, 'toei:test', $2, $3, 'https://example.com', current_date)`;
  await assert.rejects(db.query(insert, ['toei','tokyo-metro:ginza','G99']), {code:'23503'});
  await assert.rejects(db.query(insert, ['toei','toei:asakusa','A17']), {code:'23505'});
});

test('plain client roles cannot read the catalog before app integration', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await setupStationMaster(db);
  await db.exec(`
    create role test_station_client;
    grant select on public.transit_stations to test_station_client;
    set role test_station_client;
  `);
  assert.deepEqual((await db.query('select id from public.transit_stations')).rows, []);
});
