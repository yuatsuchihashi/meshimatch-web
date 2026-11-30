'use client';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import Link from 'next/link';
import { buildMeetupTravel, FIRST_MEETING, LAST_MEETING, ORIGINS, parseMeeting, type Origin } from '@/lib/meetup/local-transit';
import { canChooseMeetupVenue, decideMeetup, type Need } from '@/lib/meetup/decision';
import { meetupCriteriaKey, meetupInvitation, meetupInvitePreviewPath } from '@/lib/meetup/invitation';
import { InvitationCard } from './invitation-card';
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
  const [checked,setChecked]=useState<Record<string,string[]>>({});
  const heading=useRef<HTMLHeadingElement>(null);
  const previousStage=useRef(stage);
  const submittedKey=useRef<string|null>(null);
  useEffect(()=>{
    if(previousStage.current===stage) return;
    previousStage.current=stage;
    heading.current?.focus({preventScroll:true});
    heading.current?.scrollIntoView({block:'start'});
  },[stage]);
  function check(venueId:string, condition:string, on:boolean){
    setChecked(old=>{
      const selected=old[venueId]??[];
      return {...old,[venueId]:on ? [...new Set([...selected,condition])] : selected.filter(x=>x!==condition)};
    });
  }
  function choose(venue:Pick){
    if(!canChooseMeetupVenue(venue,checked[venue.id]??[])) return;
    setChosen(venue);
    setStage('chosen');
  }
  function update(i:number,g:Partial<Guest>){
    setGuests(old=>old.map((x,j)=>i===j?{...x,...g}:x));
  }
  function submit(e:SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    const requestedTime=new FormData(e.currentTarget).get('meetingAt');
    const origins=guests.flatMap(g=>g.origin?[g.origin]:[]);
    if(origins.length!==guests.length||typeof requestedTime!=='string'||parseMeeting(requestedTime)===null) return;
    setTime(requestedTime);
    const travel=buildMeetupTravel(input.travel,origins,requestedTime);
    const criteria={needs:guests.map(g=>g.need),together,kids};
    const key=meetupCriteriaKey(requestedTime,origins,criteria);
    setResult(decideMeetup({...input,travel},criteria));
    if(submittedKey.current!==key) setChecked({});
    submittedKey.current=key;
    setChosen(null);
    setStage('compare');
  }
  const invite=chosen ? meetupInvitation(chosen.id,chosen.name,time,guests.length):null;
  return <main className={s.page}>
    <nav className={s.stepNav} aria-label="画面の移動">
      {stage==='input'
        ? <Link className={s.back} href="/home">← ホームに戻る</Link>
        : <button className={s.back} type="button" onClick={()=>setStage(stage==='chosen'?'compare':'input')}>
          {stage==='chosen'?'← 候補に戻る':'← 入力に戻る'}
        </button>}
      <span>meshimatch · ローカル試用版</span>
    </nav>
    <header className={s.hero}><p>上野・浅草・蔵前のカフェ・甘味</p>
      <h1 ref={heading} tabIndex={-1}>{stage==='input'?'みんなでお店を決める':stage==='compare'?'どこなら集まりやすい？':'ここに決定！'}</h1>
      <p>{stage==='input'?'出発駅と希望を入れて、みんなで行ける候補を比べよう。':`12月5日（土） ${time} 集合（日本時間）・${guests.length}人`}</p>
    </header>
    <ol className={s.steps} aria-label="お店を決める手順">
      <li aria-current={stage==='input'?'step':undefined}>1. 希望を入れる</li>
      <li aria-current={stage==='compare'?'step':undefined}>2. 比べて決める</li>
      <li aria-current={stage==='chosen'?'step':undefined}>3. 集合案内を共有</li>
    </ol>
    {stage==='input'&&<div className={s.panel}><Link href="/meetup/group">別々のブラウザから回答する</Link><p className={s.small}>一人ずつの回答リンクを作ります。</p></div>}
    {stage==='input'&&<form className={s.panel} onSubmit={submit}>
      <label>集合時刻（12月5日・日本時間） <input type="time" name="meetingAt" min={FIRST_MEETING} max={LAST_MEETING} value={time} required onChange={e=>setTime(e.target.value)}/></label>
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
      <p className={s.small}>掲載情報で希望に合う候補を、最も遠い人の移動が短い順に表示。全員分が出せない店は後ろに並びます。</p>
      {!result.eligible.length&&<p className={s.callout} role="status">確認済みの候補がありません。下の「要確認」で不足している条件を確認すると、店を決められます。</p>}
      {result.eligible.map(v=><article className={s.panel} key={v.id}>
        <h2>{v.name}</h2>
        <p>{v.positive.join(' · ')}</p>
        <p>{v.stats?<><strong>最長 約{v.stats.worst}分</strong> · 平均 約{Math.round(v.stats.average)}分</>:'全員分の移動時間は未確認'}</p>
        <details><summary>一人ずつの移動を見る</summary><ul>{v.access.map(({person,journey})=><li key={person.id}><b>{person.label} · {person.origin.label}</b><p>{journey?.notes}</p>
          {journey?.sourceUrls.map((u,i)=><a href={u} key={u} target="_blank" rel="noreferrer">出典 {i+1} </a>)}</li>)}</ul></details>
        <button type="button" className={s.primary} onClick={()=>choose(v)}>この店に決める</button>
      </article>)}
      {!!result.uncertain.length&&<section className={s.panel}>
        <h2>要確認</h2>
        <p>下の条件を店舗サイトやお店への問い合わせで確認して、満たすと分かった項目だけチェックしてください。</p>
        {result.uncertain.map(v=>{
          const marked=checked[v.id]??[];
          const ready=canChooseMeetupVenue(v,marked);
          return <article key={v.id} className={s.verifyCard}>
            <h3>{v.name}</h3>
            {v.stats&&<p>最長 約{v.stats.worst}分 · 平均 約{Math.round(v.stats.average)}分</p>}
            {v.url&&<a href={v.url} target="_blank" rel="noreferrer">店舗サイトで確認（別タブ）</a>}
            <fieldset className={s.extras} aria-label={v.name+'の確認項目'}>
              <legend>自分で確認する項目</legend>
              {v.missing.map(reason=><label key={reason}>
                <input type="checkbox" checked={marked.includes(reason)} onChange={e=>check(v.id,reason,e.target.checked)}/>{reason}
              </label>)}
            </fieldset>
            <p className={s.small} aria-live="polite">{ready?'自分で全項目を確認済み':'未確認：'+(v.missing.length-marked.length)+'件'}</p>
            <button type="button" className={s.primary} disabled={!ready} onClick={()=>choose(v)}>この店に決める</button>
          </article>;
        })}
      </section>}
      {!!result.excluded.length&&<section className={s.panel}><h2>条件に合わない</h2>{result.excluded.map(v=><div key={v.id}><h3>{v.name}</h3><p>{v.failed.join('、')}</p></div>)}</section>}
    </div>}
    {stage==='chosen'&&chosen&&invite&&<section className={s.panel}>
      <InvitationCard key={chosen.id} invite={invite} previewPath={meetupInvitePreviewPath(chosen.id,time,guests.length)}/>
      {!!chosen.missing.length&&<p className={s.small}>自分で確認した条件：{chosen.missing.join('、')}</p>}
      <p className={s.small}>この画面でお店を選んだだけです。予約や友だちへの送信はしていません。</p>
    </section>}
    <footer className={s.small}>時刻表と徒歩案内を使った概算です。駅構内や蔵前の地上乗り換えには仮の時間を使っています。遅延・空席・臨時営業・別経路は判定しません。</footer>
  </main>;
}
