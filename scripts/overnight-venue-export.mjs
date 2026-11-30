import { writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { restaurantMasterDbPath, setupRestaurantMaster } from './restaurant-master.mjs';

const db = new PGlite(restaurantMasterDbPath);
try {
  await setupRestaurantMaster(db);
  const {rows} = await db.query(`
    select substring(r.external_id from 7) as id, r.name, r.url,
      (select coalesce(jsonb_agg(jsonb_build_object(
        'weekday',h.weekday,'localDate',h.local_date,'closed',h.closed,
        'opensMin',h.opens_min,'closesMin',h.closes_min,'foodLastOrderMin',h.food_last_order_min,
        'drinkLastOrderMin',h.drink_last_order_min,'sourceUrl',e.source_url,'checkedOn',e.checked_on
      ) order by h.weekday,h.local_date,h.opens_min), '[]'::jsonb)
      from public.restaurant_visit_hours h join public.restaurant_fact_evidence e
        on (e.restaurant_id,e.id)=(h.restaurant_id,h.evidence_id)
      where h.restaurant_id=r.id and e.source_kind='official_site') as hours,
      (select coalesce(jsonb_agg(jsonb_build_object('exit',a.exit_label,'walkMinutes',a.walk_minutes,
        'station',s.name_ja,'sourceUrl',e.source_url) order by a.station_id,a.exit_label),'[]'::jsonb)
      from public.restaurant_station_access a join public.transit_stations s on s.id=a.station_id
      join public.restaurant_fact_evidence e on (e.restaurant_id,e.id)=(a.restaurant_id,a.evidence_id)
      where a.restaurant_id=r.id and e.source_kind='official_site') as access,
      (select coalesce(jsonb_agg(jsonb_build_object('count',c.seat_count,'sourceUrl',e.source_url)), '[]'::jsonb)
      from public.restaurant_capacity_facts c join public.restaurant_fact_evidence e
        on (e.restaurant_id,e.id)=(c.restaurant_id,c.evidence_id)
      where c.restaurant_id=r.id and c.fact_key='max_party_together' and c.scope='general'
        and e.source_kind='official_site') as "maxTogether",
      (select coalesce(jsonb_agg(jsonb_build_object('key',f.feature_key,'available',f.available,'sourceUrl',e.source_url) order by f.feature_key), '[]'::jsonb)
      from public.restaurant_feature_facts f join public.restaurant_fact_evidence e
        on (e.restaurant_id,e.id)=(f.restaurant_id,f.evidence_id)
      where f.restaurant_id=r.id and e.source_kind='official_site') as features
    from public.restaurants r where r.external_id like 'pilot:%' order by r.external_id`);
  const output = new URL('../data/overnight-venue-snapshot.json', import.meta.url);
  writeFileSync(output, JSON.stringify(rows,null,2)+'\n');
  console.log('Exported '+rows.length+' sourced pilot venues from local PostgreSQL.');
} finally { await db.close(); }
