import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { setupStationMaster } from './station-master.mjs';
import { applyPilotFacts } from './restaurant-pilot-facts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
export const restaurantMasterDbPath = resolve(root,'.localdb/restaurant-master-pg');
const read = (f) => readFile(resolve(root,f),'utf8');
const legacyFiles = ['schema.sql','006_restaurants_gazetteer.sql','014_manual_restaurants.sql',
  '017_restaurant_opening_hours_metadata.sql','024_pilot_restaurant_contact.sql'];
const migration = (await read('supabase/027_restaurant_visit_facts.sql'))
  .replace(/^begin;$/m,'').replace(/^commit;$/m,'');
const pilot = JSON.parse(await read('data/first-pilot.json'));
const versions = {base:'local_restaurant_prerequisites', current:'027_restaurant_visit_facts'};
const exists = async (db, id) => (await db.query(
  'select id from public.local_restaurant_migrations where id=$1',[id])).rows.length > 0;
const record = (db, id) => db.query('insert into public.local_restaurant_migrations (id) values ($1)',[id]);
const minutes = (time) => time == null ? null : Number(time.slice(0,2))*60 + Number(time.slice(3,5));

export async function setupRestaurantMaster(db) {
  await db.transaction(async (tx) => {
    await tx.exec('create table if not exists public.local_restaurant_migrations (id text primary key)');
    if (await exists(tx,versions.base)) return;
    const tables = (await tx.query(`select tablename from pg_tables
      where schemaname in ('public','auth') and tablename <> 'local_restaurant_migrations'`)).rows;
    if (tables.length) throw new Error('Restaurant pilot must start in a dedicated empty database');
    await tx.exec('create schema auth; create table auth.users (id uuid primary key)');
    for (const file of legacyFiles) await tx.exec(await read('supabase/'+file));
    await record(tx,versions.base);
  });
  await setupStationMaster(db);
  await db.transaction(async (tx) => {
    if (await exists(tx,versions.current)) return;
    await tx.exec(migration);
    for (const v of pilot.venues) {
      const {rows:[restaurant]} = await tx.query(`insert into public.restaurants
        (external_id,name,address,url,visit_mode) values ($1,$2,$3,$4,'cafe') returning id`,
        ['pilot:'+v.id,v.name,v.address,v.source]);
      const {rows:[evidence]} = await tx.query(`insert into public.restaurant_fact_evidence
        (restaurant_id,source_kind,checked_on,source_url) values ($1,'official_site',$2,$3) returning id`,
        [restaurant.id,pilot.checkedOn,v.source]);
      const h=v.regularSunday;
      await tx.query(`insert into public.restaurant_visit_hours
        (restaurant_id,evidence_id,weekday,closed,opens_min,closes_min,food_last_order_min,drink_last_order_min)
        values ($1,$2,0,false,$3,$4,$5,$6)`,
        [restaurant.id,evidence.id,...[h.opens,h.closes,h.foodLastOrder,h.drinkLastOrder].map(minutes)]);
      if (v.minimumDrinksPerAdult !== null) {
        const values = [
          ['adult_drink','minimum_order','per_person',v.menu.find(m=>m.kind==='drink')?.yen ?? null,
            v.minimumDrinksPerAdult,true,'大人（最低価格のドリンク）'],
          ['standard','seat_fee','per_table',v.seatFeesPerTableYen.standard,null,false,'通常席（席料なし）'],
          ['concept','seat_fee','per_table',v.seatFeesPerTableYen.concept,null,false,'コンセプト席を選んだ場合のみ'],
        ];
        for (const row of values) await tx.query(`insert into public.restaurant_visit_charges
          (restaurant_id,evidence_id,charge_key,charge_kind,unit,amount_yen,minimum_quantity,mandatory,applies_to)
          values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[restaurant.id,evidence.id,...row]);
      }
    }
    await record(tx,versions.current);
  });
  await applyPilotFacts(db);
}

export async function restaurantMasterSummary(db) {
  return (await db.query(`select r.name,r.visit_mode,
    (select count(*)::int from public.restaurant_visit_hours h where h.restaurant_id=r.id) as hour_rows,
    (select count(*)::int from public.restaurant_visit_charges c where c.restaurant_id=r.id) as charge_rows,
    (select count(*)::int from public.restaurant_capacity_facts c where c.restaurant_id=r.id) as capacity_facts,
    (select count(*)::int from public.restaurant_feature_facts f where f.restaurant_id=r.id) as feature_facts,
    (select count(*)::int from public.restaurant_station_access a where a.restaurant_id=r.id) as station_links
    from public.restaurants r order by r.external_id`)).rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const action = process.argv[2] ?? 'setup';
  if (!['setup','list'].includes(action) || process.argv.length>3) throw new Error('Expected setup or list');
  await mkdir(resolve(root,'.localdb'),{recursive:true});
  const db = new PGlite(restaurantMasterDbPath);
  try {
    if (action === 'setup') await setupRestaurantMaster(db);
    console.table(await restaurantMasterSummary(db));
  } finally { await db.close(); }
}
