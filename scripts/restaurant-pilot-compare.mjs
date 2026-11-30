import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { classifyVisit } from '../src/lib/restaurants/visit-eligibility.mts';
import { restaurantMasterDbPath } from './restaurant-master.mjs';

const target = 18*60+10;
const scenarios = [
  ['food','通常の日曜18:10・食事の注文が必須'],
  ['drink','通常の日曜18:10・飲み物の注文が必須'],
  ['seats','6人が一緒に座れることが必須'],
];

function orderSignal(hours, minute, kind) {
  if (hours.length !== 1) return {signal:'unknown', reason:'営業時間が未確認または複数'};
  const h = hours[0];
  const last = h[kind+'_last_order_min'];
  const show = (m) => String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  if (h.closed || minute < h.opens_min || minute >= h.closes_min)
    return {signal:'fail', reason:'営業時間外'};
  if (last === null) return {signal:'unknown', reason:'該当するラストオーダー時刻が未確認'};
  if (minute === last) return {signal:'unknown', reason:'ラストオーダーちょうどの扱いは未確認'};
  return {signal:minute < last ? 'pass' : 'fail', reason:'ラストオーダー '+show(last)};
}

export async function comparePilot(db) {
  const {rows: venues} = await db.query(`select id,external_id,name from public.restaurants
    where external_id in ('pilot:sanrio-garden-ueno','pilot:dandelion-kuramae') order by external_id`);
  const report = [];
  for (const venue of venues) {
    const {rows:hours} = await db.query(`select h.*,e.source_url,e.checked_on::text as checked_on
      from public.restaurant_visit_hours h join public.restaurant_fact_evidence e
       on (e.restaurant_id,e.id)=(h.restaurant_id,h.evidence_id)
      where h.restaurant_id=$1 and h.weekday=0 and e.source_kind='official_site'`,[venue.id]);
    const {rows:[capacity]} = await db.query(`select c.seat_count,e.source_url,e.checked_on::text as checked_on
      from public.restaurant_capacity_facts c join public.restaurant_fact_evidence e
       on (e.restaurant_id,e.id)=(c.restaurant_id,c.evidence_id)
      where c.restaurant_id=$1 and c.fact_key='max_party_together' and c.scope='general'
      and e.source_kind='official_site'`,[venue.id]);
    for (const [key,label] of scenarios) {
      const {signal,reason} = key==='seats'
        ? capacity ? {signal:capacity.seat_count>=6 ? 'pass':'fail',reason:'一緒に座れる最大 '+capacity.seat_count+'人'}
          : {signal:'unknown',reason:'一緒に座れる最大人数が未確認'}
        : orderSignal(hours,target,key);
      const evidence = key==='seats' ? capacity : hours.length===1 ? hours[0] : null;
      report.push({ scenario:key,label,venue:venue.name,venueId:venue.external_id,
        bucket:classifyVisit([{key,priority:'must',signal}]).bucket,reason,
        source:evidence?.source_url ?? null,checkedOn:evidence?.checked_on ?? null });
    }
  }
  return report.sort((a,b)=>scenarios.findIndex(([key])=>key===a.scenario)-scenarios.findIndex(([key])=>key===b.scenario));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const db = new PGlite(restaurantMasterDbPath);
  try {
    console.log('2店舗の登録情報を使った比較。特定日の営業・空席・予約・座席は保証しません。');
    const labels={ main:'メイン候補', needs_confirmation:'要確認', excluded:'除外' };
    for (const row of await comparePilot(db)) {
      console.log(row.label+' | '+row.venue+' | '+labels[row.bucket]+' | '+row.reason);
      if (row.source) console.log('  出典: '+row.source+'（確認日 '+row.checkedOn+'）');
    }
  } finally { await db.close(); }
}
