'use client';

import { useState } from 'react';
import Link from 'next/link';
import { makeReview, type Requirement, type ReviewInput } from '@/lib/overnight-pilot/review-model';
import styles from './review.module.css';

const options: {id:Requirement;label:string}[] = [
  {id:'none',label:'なし'}, {id:'food',label:'食事を注文できる'},
  {id:'drink',label:'飲み物を注文できる'}, {id:'six',label:'6人で一緒に座れる'},
  {id:'children',label:'キッズメニューがある'},
];
type Candidate = ReturnType<typeof makeReview>['baseline'][number];

function VenueCard({venue,index,travel}: {venue:Candidate;index:number;travel:boolean}) {
  return <article className={styles.venue}>
    <header><span aria-label={`${travel?'順位':'表示順'} ${index+1}`} className={styles.number}>{index+1}</span><h3>{venue.name}</h3></header>
    {travel ? <>
      {venue.condition.url ? <p className={styles.sources}><a href={venue.condition.url}>{venue.condition.reason}</a></p>:null}
      <p className={styles.stat}>{venue.stats ? <>最長 <strong>約{venue.stats.worst}分</strong> · 平均 約{Math.round(venue.stats.average)}分</> : '全員分の移動時間は未確認'}</p>
      <ul className={styles.legs}>{venue.access.map(({person,journey},i)=>
        <li key={person.id}><span>{person.label} · {person.origin.label}</span><b>{venue.accessMinutes[i]===null?'未確認':`約${venue.accessMinutes[i]}分`}</b>
          {journey?.notes && <small>{journey.notes}</small>}
          {journey?.sourceUrls?.length ? <span className={styles.sources}>{[...new Set(journey.sourceUrls)].map((source,ix)=><a key={source} href={source} target="_blank" rel="noreferrer">出典 {ix+1}<span className="sr-only">（新しいタブ）</span></a>)}</span>:null}
        </li>)}</ul>
      {venue.verifiedAccess.length ? <p className={styles.muted}>店舗DBの別のアクセス情報：{venue.verifiedAccess.map(a=>`${a.station} ${a.exit ?? ''}（${a.walkMinutes ?? '不明'}分）`).join('、')}</p>:null}
    </> : <p className={styles.muted}>比較用の元の順番。評価や人気順ではありません。</p>}
  </article>;
}

export function PilotReview({input}:{input:ReviewInput}) {
  const [required,setRequired]=useState<Requirement>('none');
  const {baseline,withTravel}=makeReview(input,required);
  const left=baseline.filter(v=>v.eligibility==='main');
  const right=withTravel.filter(v=>v.eligibility==='main');
  const uncertain=withTravel.filter(v=>v.eligibility==='needs_confirmation');
  const excluded=withTravel.filter(v=>v.eligibility==='excluded');
  const variant=left.map(v=>v.id).join('|')!==right.map(v=>v.id).join('|');
  const travel=input.travel;
  return <main className={styles.page}>
    <nav className={styles.nav}><Link href="/home">meshimatch</Link><span>ローカルプレビュー</span></nav>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>上野・浅草・蔵前の小規模検証</p>
      <h1>みんなが行きやすい店は？</h1>
      <p>同じ候補を、移動時間を入れる前と入れた後で比べます。</p>
      <div className={styles.scenario}>
        <strong>集合例：{travel.scenario.date} {travel.scenario.meetingAt}（日本時間）</strong>
        <span>{travel.participants.length}人 · {travel.venues.length}店舗 · 集合前の移動のみ</span>
        <p>{travel.scenario.description}</p>
      </div>
    </section>

    <fieldset className={styles.filters}><legend>お店に必須の条件</legend>
      <div>{options.map(o=><label key={o.id} data-selected={required===o.id}>
        <input type="radio" name="required" value={o.id} checked={required===o.id} onChange={()=>setRequired(o.id)}/>
        {o.label}
      </label>)}</div>
      <p>{required==='none'?'比較用に全施設を並べます。この設定では営業時間・利用可否を評価しません。':'指定条件を登録資料で満たすお店だけを比較欄に表示します。'}</p>
    </fieldset>

    <p className={styles.status} role="status">{right.length===0?(uncertain.length?'メイン候補なし。下の「要確認」を見てください。':'指定条件に該当する店舗はありません。'):variant?'移動時間を入れると、候補の順番が変わりました。':'この条件では候補の順番は同じです。'}</p>

    <div className={styles.grid}>
      <section aria-labelledby="before-heading"><h2 id="before-heading">移動時間なし</h2>
        <p className={styles.muted}>サンプルの店舗順のまま</p>
        {left.length ? left.map((v,i)=><VenueCard key={v.id} index={i} venue={v} travel={false}/>) : <p className={styles.empty}>該当なし</p>}
      </section>
      <section aria-labelledby="after-heading"><h2 id="after-heading">移動時間あり</h2>
        <p className={styles.muted}>最も遠い人が短い順。同じなら平均を比較。</p>
        {right.length ? right.map((v,i)=><VenueCard key={v.id} index={i} venue={v} travel/>) : <p className={styles.empty}>該当なし</p>}
      </section>
    </div>

    <section className={styles.secondary}><h2>要確認 <span>{uncertain.length}</span></h2>
      {uncertain.length ? <ul>{uncertain.map(v=><li key={v.id}><b>{v.name}</b><p>{v.condition.reason}</p>{v.condition.url && <a href={v.condition.url}>店舗情報の出典</a>}</li>)}</ul>
       : <p>該当なし</p>}
      <h2>条件に合わない <span>{excluded.length}</span></h2>
      {excluded.length ? <ul>{excluded.map(v=><li key={v.id}><b>{v.name}</b><p>{v.condition.reason}</p>{v.condition.url && <a href={v.condition.url}>店舗情報の出典</a>}</li>)}</ul>
       : <p>該当なし</p>}
    </section>
    <footer className={styles.footer}>公式資料に基づく固定例です。遅延・空席・臨時営業・解散後の移動は判定しません。</footer>
  </main>;
}
