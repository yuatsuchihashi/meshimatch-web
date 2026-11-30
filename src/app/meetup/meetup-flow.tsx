'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { buildMeetupTravel, FIRST_MEETING, LAST_MEETING, ORIGINS, parseMeeting, type Origin } from '@/lib/meetup/local-transit';
import { decideMeetup, type Need } from '@/lib/meetup/decision';
import type { ReviewInput } from '@/lib/overnight-pilot/review-model';
import s from './meetup.module.css';

type Guest={origin:Origin|'';need:Need};
type Result=ReturnType<typeof decideMeetup>;
type Pick=Result['eligible'][number];
const blank=():Guest=>({origin:'',need:'any'});

export function MeetupFlow({input}:{input:ReviewInput}){
  const [guests,setGuests]=useState<Guest[]>([blank(),blank(),blank()]);
  const [time,setTime]=useState('17:00');
  const [together,setTogether]=useState(false);
  const [kids,setKids]=useState(false);
  const [stage,setStage]=useState<'input'|'compare'|'chosen'>('input');
  const [result,setResult]=useState<Result|null>(null);
  const [chosen,setChosen]=useState<Pick|null>(null);
  function update(i:number,g:Partial<Guest>){
    setGuests(old=>old.map((x,j)=>i===j?{...x,...g}:x));
  }
  function submit(e:FormEvent){
    e.preventDefault();
    const origins=guests.flatMap(g=>g.origin?[g.origin]:[]);
    if(origins.length!==guests.length||parseMeeting(time)===null) return;
    const travel=buildMeetupTravel(input.travel,origins,time);
    setResult(decideMeetup({...input,travel},{needs:guests.map(g=>g.need),together,kids}));
    setStage('compare');
  }
  const map=chosen ? 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(chosen.name+' 東京都'):'';
  return <main className={s.page}>
    <nav><Link href="/home">meshimatch</Link><span>ローカル試用版</span></nav>
    <header className={s.hero}><p>上野・浅草・蔵前のカフェ・甘味</p>
      <h1>{stage==='input'?'みんなでお店を決める':stage==='compare'?'どこなら集まりやすい？':'ここに決定！'}</h1>
      <p>{stage==='input'?'出発駅と希望を入れて、みんなで行ける候補を比べよう。':`12月5日（土） ${time} 集合（日本時間）・${guests.length}人`}</p>
    </header>
    {stage==='input'&&<form className={s.panel} onSubmit={submit}>
      <label>集合時刻（12月5日・日本時間） <input type="time" min={FIRST_MEETING} max={LAST_MEETING} value={time} required onChange={e=>setTime(e.target.value)}/></label>
      <p className={s.small}>試用範囲：12月5日 16:00〜19:00、出発は下の6つの路線・駅の組み合わせから。出発時刻は駅ホームを基準にします。</p>
      {guests.map((g,i)=><fieldset key={i} className={s.guest}>
        <legend>{i+1}人目</legend>
        <label>出発駅 <select aria-label={`${i+1}人目の出発駅`} required value={g.origin} onChange={e=>update(i,{origin:e.target.value as Guest['origin']})}>
          <option value="">駅を選ぶ</option>{Object.entries(ORIGINS).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        <label>譲れない希望 <select aria-label={`${i+1}人目の希望`} value={g.need} onChange={e=>update(i,{need:e.target.value as Need})}>
          <option value="any">おまかせ</option><option value="drink">飲み物を注文したい</option><option value="food">食事を注文したい</option></select></label>
      </fieldset>)}
      <div className={s.buttons}><button type="button" disabled={guests.length>=8} onClick={()=>setGuests(g=>[...g,blank()])}>＋ 人を追加</button>
        <button type="button" disabled={guests.length<=2} onClick={()=>setGuests(g=>g.slice(0,-1))}>最後の人を外す</button>
        <button type="button" onClick={()=>{setGuests([{origin:'E08',need:'any'},{origin:'E10',need:'any'},{origin:'E12',need:'any'}]);setTime('17:00');setKids(false);setTogether(false)}}>入力例を入れる</button></div>
      <fieldset className={s.extras}><legend>グループの必須条件（任意）</legend>
        <label><input type="checkbox" checked={together} onChange={e=>setTogether(e.target.checked)}/> 全員が同じテーブルに座れる</label>
        <label><input type="checkbox" checked={kids} onChange={e=>setKids(e.target.checked)}/> キッズメニューがある</label></fieldset>
      <button type="submit" className={s.primary}>候補を比べる</button>
    </form>}
    {stage==='compare'&&result&&<div className={s.results}>
      <button type="button" onClick={()=>setStage('input')}>入力を変更</button>
      <p className={s.small}>掲載情報で希望に合う候補を、最も遠い人の移動が短い順に表示。全員分が出せない店は後ろに並びます。</p>
      {!result.eligible.length&&<p className={s.callout} role="status">確認済みの候補がありません。下の「要確認」を見るか、入力を見直してね。</p>}
      {result.eligible.map(v=><article className={s.panel} key={v.id}>
        <h2>{v.name}</h2>
        <p>{v.positive.join(' · ')}</p>
        <p>{v.stats?<><strong>最長 約{v.stats.worst}分</strong> · 平均 約{Math.round(v.stats.average)}分</>:'全員分の移動時間は未確認'}</p>
        <details><summary>一人ずつの移動を見る</summary><ul>{v.access.map(({person,journey})=><li key={person.id}><b>{person.label} · {person.origin.label}</b><p>{journey?.notes}</p>
          {journey?.sourceUrls.map((u,i)=><a href={u} key={u} target="_blank" rel="noreferrer">出典 {i+1} </a>)}</li>)}</ul></details>
        <button type="button" className={s.primary} onClick={()=>{setChosen(v);setStage('chosen')}}>この店に決める</button>
      </article>)}
      {!!result.uncertain.length&&<section className={s.panel}><h2>要確認</h2>{result.uncertain.map(v=><div key={v.id}><h3>{v.name}</h3><p>{v.missing.join('、')}</p>{v.url&&<a href={v.url} target="_blank" rel="noreferrer">店舗情報を確認</a>}</div>)}</section>}
      {!!result.excluded.length&&<section className={s.panel}><h2>条件に合わない</h2>{result.excluded.map(v=><div key={v.id}><h3>{v.name}</h3><p>{v.failed.join('、')}</p></div>)}</section>}
    </div>}
    {stage==='chosen'&&chosen&&<section className={s.panel}>
      <h2>{chosen.name}</h2><p>12月5日（土）{time} 集合・{guests.length}人</p>
      <p>お店を選んだだけで、予約はしていません。</p>
      <div className={s.buttons}><a className={s.primary} href={map} target="_blank" rel="noreferrer">Google マップを開く</a>
      <button type="button" onClick={()=>setStage('compare')}>候補に戻る</button></div>
    </section>}
    <footer className={s.small}>時刻表と徒歩案内を使った概算です。駅構内や蔵前の地上乗り換えには仮の時間を使っています。遅延・空席・臨時営業・別経路は判定しません。</footer>
  </main>;
}
