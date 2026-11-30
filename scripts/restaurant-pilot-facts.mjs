import { readFile } from 'node:fs/promises';

const observations = JSON.parse(await readFile(new URL('../data/restaurant-pilot-facts.json', import.meta.url)));
const edition = 'pilot_official_facts_2026_11_30_v2';

export async function applyPilotFacts(db) {
  await db.transaction(async (tx) => {
    const exists = await tx.query('select id from public.local_restaurant_migrations where id=$1',[edition]);
    if (exists.rows.length) return;
    for (const obs of observations) {
      const {rows:[venue]} = await tx.query('select id from public.restaurants where external_id=$1',['pilot:'+obs.venue]);
      if (!venue) throw new Error('Missing pilot restaurant: '+obs.venue);
      const params = [venue.id,obs.checkedOn,obs.source,obs.note];
      let {rows:[evidence]} = await tx.query(`select id from public.restaurant_fact_evidence
        where restaurant_id=$1 and checked_on=$2 and source_url=$3 and note=$4 limit 1`,params);
      if (!evidence) ({rows:[evidence]} = await tx.query(`insert into public.restaurant_fact_evidence
        (restaurant_id,source_kind,checked_on,source_url,note) values ($1,'official_site',$2,$3,$4)
        returning id`, params));
      for (const [feature, value] of Object.entries(obs.features ?? {})) {
        await tx.query(`insert into public.restaurant_feature_facts
          (restaurant_id,evidence_id,feature_key,available) values ($1,$2,$3,$4)
          on conflict do nothing`, [venue.id,evidence.id,feature,value]);
      }
      for (const a of obs.access ?? []) {
        await tx.query(`insert into public.restaurant_station_access
          (restaurant_id,evidence_id,station_id,exit_label,walk_minutes)
          values ($1,$2,$3,$4,$5) on conflict do nothing`,
        [venue.id,evidence.id,a.stationId,a.exit,a.walkMinutes]);
      }
    }
    await tx.query('insert into public.local_restaurant_migrations (id) values ($1)',[edition]);
  });
}
