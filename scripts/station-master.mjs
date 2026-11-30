import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const root = fileURLToPath(new URL('../', import.meta.url));
const migration = '025_station_master';
export const stationMasterDbPath = resolve(root, '.localdb/station-master-pg');
const ddl = await readFile(resolve(root, 'supabase', migration + '.sql'), 'utf8');
const seed = JSON.parse(await readFile(resolve(root, 'data/station-master.seed.json'), 'utf8'));
// Run the same migration inside the transaction that records local installation.
const body = ddl.replace(/^begin;$/m, '').replace(/^commit;$/m, '');

export async function setupStationMaster(db) {
  await db.transaction(async (tx) => {
    await tx.exec(`create table if not exists public.local_station_migrations
      (id text primary key, applied_at timestamptz default now())`);
    const installed = await tx.query('select id from public.local_station_migrations where id = $1', [migration]);
    if (!installed.rows.length) {
      await tx.exec(body);
      await tx.query('insert into public.local_station_migrations (id) values ($1)', [migration]);
    }
    for (const o of seed.operators) {
      await tx.query(`insert into public.transit_operators values ($1, $2)
        on conflict (id) do nothing`, [o.id, o.nameJa]);
    }
    for (const l of seed.lines) {
      await tx.query(`insert into public.transit_lines (id, operator_id, name_ja)
        values ($1, $2, $3) on conflict (id) do nothing`, [l.id, l.operatorId, l.nameJa]);
    }
    for (const s of seed.stations) {
      await tx.query(`insert into public.transit_stations (id, operator_id, name_ja, name_en)
        values ($1, $2, $3, $4) on conflict (id) do nothing`, [s.id, s.operatorId, s.nameJa, s.nameEn]);
    }
    const source = new Map(seed.lines.map((l) => [l.id, l.sourceUrl]));
    for (const s of seed.stationLines) {
      await tx.query(`insert into public.transit_station_lines
        (operator_id, station_id, line_id, station_code, source_url, verified_on)
        values ($1, $2, $3, $4, $5, $6)
        on conflict (station_id, line_id) do nothing`,
      [s.operatorId, s.stationId, s.lineId, s.code, source.get(s.lineId), seed.verifiedOn]);
    }
  });
}

export async function listStations(db, name = null) {
  const result = await db.query(`
    select s.id as station_id, s.name_ja as station, o.name_ja as operator,
      l.name_ja as line, sl.station_code as code
    from public.transit_station_lines sl
    join public.transit_stations s on s.id = sl.station_id
    join public.transit_lines l on l.id = sl.line_id
    join public.transit_operators o on o.id = sl.operator_id
    where $1::text is null or s.name_ja = $1 or lower(s.name_en) = lower($1)
    order by s.name_ja, l.id, sl.station_code, s.id
    limit 50`, [name]);
  return result.rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const action = process.argv[2] ?? 'setup';
  if (!['setup', 'list'].includes(action) || (action === 'setup' && process.argv.length > 3) || process.argv.length > 4) {
    throw new Error('Expected setup or list [station name]');
  }
  // The CLI never connects to a remote database or reads Supabase credentials.
  await mkdir(dirname(stationMasterDbPath), { recursive: true });
  const db = new PGlite(stationMasterDbPath);
  try {
    if (action === 'setup') await setupStationMaster(db);
    console.table(await listStations(db, process.argv[3] ?? null));
  } finally {
    await db.close();
  }
}
