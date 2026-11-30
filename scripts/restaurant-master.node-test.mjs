import assert from 'node:assert/strict';
import test from 'node:test';
import { comparePilot } from './restaurant-pilot-compare.mjs';
import { PGlite } from '@electric-sql/pglite';
import { restaurantMasterSummary, setupRestaurantMaster } from './restaurant-master.mjs';

test('restaurant pilot seeds real evidence idempotently without inventing unknown capacity or fees', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await setupRestaurantMaster(db);
  await setupRestaurantMaster(db);
  const rows = await restaurantMasterSummary(db);
  assert.equal(rows.length,3);
  assert.ok(rows.every(r=>r.capacity_facts===0));
  assert.deepEqual(rows.map(r=>r.charge_rows), [0,3,0]);
  assert.deepEqual(rows.map(r=>r.feature_facts), [2,7,0]);
  assert.deepEqual(rows.map(r=>r.station_links), [2,1,1]);
  assert.deepEqual((await db.query(`select charge_key,unit,amount_yen,mandatory from restaurant_visit_charges order by charge_key`)).rows,[
    {charge_key:'adult_drink',unit:'per_person',amount_yen:700,mandatory:true},
    {charge_key:'concept',unit:'per_table',amount_yen:1000,mandatory:false},
    {charge_key:'standard',unit:'per_table',amount_yen:0,mandatory:false},
  ]);
  assert.deepEqual((await db.query('select count(*)::int as count from restaurant_sources')).rows,[{count:0}]);
});

test('restaurant facts preserve explicit no and enforce restaurant/evidence and station identity', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await setupRestaurantMaster(db);
  const {rows:[a,b]} = await db.query('select distinct on (restaurant_id) restaurant_id,id from restaurant_fact_evidence order by restaurant_id,id');
  await assert.rejects(db.query(
    `insert into restaurant_feature_facts values ($1,$2,'stroller_admitted',false)`,
    [a.restaurant_id,b.id]), {code:'23503'});
  await assert.rejects(db.query(
    `insert into restaurant_feature_facts values ($1,null,'stroller_admitted',false)`,
    [a.restaurant_id]), {code:'23502'});
  await db.query(`insert into restaurant_feature_facts values ($1,$2,'stroller_admitted',false)`,[a.restaurant_id,a.id]);
  assert.deepEqual((await db.query('select available from restaurant_feature_facts where feature_key=$1',['stroller_admitted'])).rows,[{available:false}]);
  await assert.rejects(db.query('delete from restaurant_fact_evidence where id=$1',[a.id]), {code:'23503'});
  const insert = 'insert into restaurant_station_access (restaurant_id,evidence_id,station_id) values ($1,$2,$3)';
  await assert.rejects(db.query(insert,[a.restaurant_id,a.id,'fake_station']), {code:'23503'});
  await db.query(insert,[a.restaurant_id,a.id,'toei:asakusa']);
  await db.query(insert,[a.restaurant_id,a.id,'tokyo-metro:asakusa']);
  assert.equal((await db.query('select station_id from restaurant_station_access where exit_label is null and station_id in ($1,$2)',['toei:asakusa','tokyo-metro:asakusa'])).rows.length,2);
});

test('local setup refuses existing databases without modifying their data', async(t)=>{
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec('create table public.keep_me (v integer); insert into public.keep_me values (7)');
  await assert.rejects(setupRestaurantMaster(db), /dedicated empty database/);
  assert.deepEqual((await db.query('select v from keep_me')).rows,[{v:7}]);
});

test('real stored hours separate unavailable, confirmed, and unknown in the pilot', async(t)=>{
  const db = new PGlite();
  t.after(() => db.close());
  await setupRestaurantMaster(db);
  const rows = await comparePilot(db);
  const get=(scenario,id)=>rows.find(r=>r.scenario===scenario&&r.venueId.endsWith(id));
  assert.equal(get('food','sanrio-garden-ueno').bucket,'excluded');
  assert.equal(get('drink','sanrio-garden-ueno').bucket,'main');
  assert.equal(get('drink','sanrio-garden-ueno').checkedOn,'2026-11-29');
  assert.equal(get('food','dandelion-kuramae').bucket,'needs_confirmation');
  assert.equal(get('drink','dandelion-kuramae').bucket,'needs_confirmation');
  assert.ok(rows.filter(r=>r.scenario==='seats').every(r=>r.bucket==='needs_confirmation'));
});
