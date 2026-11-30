import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { setupStationMaster, stationMasterDbPath } from './station-master.mjs';

export const snapshot = Object.freeze({
  id: 'mlit-n02-25', asOf: '2025-12-31', license: 'CC BY 4.0',
  url: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html',
  sha256: '908e2c3036e9c80760ae3514be3682c77f81f0bd60ab5fb1b3da1aa9352bbd94',
});
const migrationId = '026_station_master_n02';
const migration = (await readFile(new URL('../supabase/026_station_master_n02.sql', import.meta.url), 'utf8'))
  .replace(/^begin;$/m, '').replace(/^commit;$/m, '');

const hash = (value) => createHash('sha256').update(value).digest('hex');
const key = (parts) => JSON.stringify(parts);
const idFor = (kind, ...parts) => 'n02:' + kind + ':' + hash(key(parts)).slice(0, 24);

const operatorOverrides = new Map([
  ['東京地下鉄', { id:'tokyo-metro', name_ja:'東京メトロ' }],
  ['東京都', { id:'toei', name_ja:'都営地下鉄' }],
]);
const lineOverrides = new Map([
  [key(['東京都','1号線浅草線']), { id:'toei:asakusa', name_ja:'浅草線' }],
  [key(['東京地下鉄','3号線銀座線']), { id:'tokyo-metro:ginza', name_ja:'銀座線' }],
]);
const stationOverrides = new Map([
  [key(['東京都','浅草']), 'toei:asakusa'], [key(['東京都','蔵前']), 'toei:kuramae'],
  [key(['東京地下鉄','上野']), 'tokyo-metro:ueno'], [key(['東京地下鉄','浅草']), 'tokyo-metro:asakusa'],
]);

export function buildN02Catalog(geojson) {
  if (geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features) || !geojson.features.length) {
    throw new Error('Expected a nonempty N02 station FeatureCollection');
  }
  const features = geojson.features.map(({properties: p}) => {
    const {N02_003: line, N02_004: operator, N02_005: name, N02_005c: code, N02_005g: group} = p ?? {};
    if (![line, operator, name, code, group].every((s) => typeof s === 'string' && s.trim())) {
      throw new Error('Missing station, line, operator or N02 identifiers');
    }
    return {line, operator, name, code, group};
  });
  const byName = new Map();
  for (const f of features) {
    const k = key([f.operator, f.name]);
    if (!byName.has(k)) byName.set(k, new Set());
    byName.get(k).add(f.group);
  }
  const operators = new Map(), lines = new Map(), stations = new Map(), links = new Map(), records = new Map();
  for (const f of features) {
    const op = operatorOverrides.get(f.operator) ?? {id:idFor('operator', f.operator), name_ja:f.operator};
    const line = lineOverrides.get(key([f.operator,f.line])) ?? {id:idFor('line', f.operator,f.line), name_ja:f.line};
    const nameKey = key([f.operator,f.name]);
    const split = byName.get(nameKey).size > 1;
    const override = stationOverrides.get(nameKey);
    if (split && override) throw new Error('Review ambiguous configured station: ' + nameKey);
    const station = override ?? idFor('station', f.operator, f.name, ...(split ? [snapshot.id, f.group] : []));
    operators.set(op.id, op);
    lines.set(line.id, {...line, operator_id:op.id});
    stations.set(station, {id:station, name_ja:f.name, operator_id:op.id});
    links.set(key([station,line.id]), {station_id:station, line_id:line.id, operator_id:op.id});
    const record = {external_station_code:f.code, external_group_code:f.group, station_id:station, line_id:line.id};
    if (records.has(f.code) && JSON.stringify(records.get(f.code)) !== JSON.stringify(record)) {
      throw new Error('Conflicting N02 station code: ' + f.code);
    }
    records.set(f.code, record);
  }
  const sorted = (m) => [...m.keys()].sort().map((k) => m.get(k));
  return {featureCount:features.length, operators:sorted(operators), lines:sorted(lines),
    stations:sorted(stations), links:sorted(links), records:sorted(records)};
}

export async function importN02(db, catalog, source = snapshot) {
  await db.transaction(async (tx) => {
    if (!(await tx.query('select id from public.local_station_migrations where id=$1', [migrationId])).rows.length) {
      await tx.exec(migration);
      await tx.query('insert into public.local_station_migrations (id) values ($1)', [migrationId]);
    }
    const existing = (await tx.query('select sha256 from public.transit_source_snapshots where id=$1', [source.id])).rows[0];
    if (existing && existing.sha256 !== source.sha256) throw new Error('Snapshot ID already has a different checksum');
    if (existing) return;
    await tx.query(`insert into public.transit_source_snapshots values ($1,$2,$3,$4,$5,$6)`,
      [source.id, source.asOf, source.url, source.license, source.sha256, catalog.featureCount]);
    const bulk = (sql, rows, params = []) => tx.query(sql, [JSON.stringify(rows), ...params]);
    await bulk(`insert into public.transit_operators (id,name_ja)
      select * from jsonb_to_recordset($1::jsonb) as j(id text,name_ja text) on conflict(id) do nothing`, catalog.operators);
    for (const [table, rows] of [['transit_lines', catalog.lines], ['transit_stations', catalog.stations]]) {
      await bulk(`insert into public.${table} (id,operator_id,name_ja)
        select * from jsonb_to_recordset($1::jsonb) as j(id text,operator_id text,name_ja text)
        on conflict(id) do nothing`, rows);
    }
    await bulk(`insert into public.transit_station_lines
      (station_id,line_id,operator_id,source_url,verified_on)
      select j.*, $2, $3::date
      from jsonb_to_recordset($1::jsonb) as j(station_id text,line_id text,operator_id text)
      on conflict(station_id,line_id) do nothing`, catalog.links, [source.url, source.asOf]);
    await bulk(`insert into public.transit_station_source_records
      select $2, j.* from jsonb_to_recordset($1::jsonb) as j(external_station_code text,external_group_code text,station_id text,line_id text)`,
      catalog.records, [source.id]);
  });
}

export async function stationMasterSummary(db) {
  return (await db.query(`select
    (select count(*)::int from public.transit_operators) as operators,
    (select count(*)::int from public.transit_lines) as lines,
    (select count(*)::int from public.transit_stations) as stations,
    (select count(*)::int from public.transit_station_lines) as station_lines,
    (select count(*)::int from public.transit_station_source_records) as source_records`)).rows[0];
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) throw new Error('Usage: npm run station-master:import-n02 -- /path/to/N02-25_Station.geojson');
  const content = await readFile(process.argv[2]);
  if (hash(content) !== snapshot.sha256) throw new Error('Unexpected checksum. Use the documented 2025 UTF-8 station GeoJSON; review new releases before importing.');
  const catalog = buildN02Catalog(JSON.parse(content));
  await mkdir(new URL('../.localdb/', import.meta.url), {recursive:true});
  const db = new PGlite(stationMasterDbPath);
  try {
    await setupStationMaster(db);
    await importN02(db, catalog);
    console.log(JSON.stringify({snapshot:snapshot.id, asOf:snapshot.asOf, inputFeatures:catalog.featureCount,
      ...await stationMasterSummary(db)}, null, 2));
  } finally { await db.close(); }
}
