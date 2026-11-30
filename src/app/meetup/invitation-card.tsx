'use client';
import { useState } from 'react';
import type { MeetupInvitation } from '@/lib/meetup/invitation';
import s from './meetup.module.css';

async function saveCard(invite:MeetupInvitation){
  await document.fonts.ready;
  const canvas=document.createElement('canvas');
  canvas.width=1080; canvas.height=1080;
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle='#f2d1b9'; ctx.fillRect(0,0,1080,1080);
  ctx.fillStyle='#fffaf0'; ctx.fillRect(57,57,966,966);
  ctx.lineWidth=2; ctx.strokeStyle='#b76d4a'; ctx.strokeRect(76,76,928,928);
  ctx.textBaseline='alphabetic';
  const font='"Hiragino Sans", "Noto Sans JP", Arial, sans-serif';
  const line=(value:string,x:number,y:number,size:number,weight:number,color:string)=>{
    ctx.font=`${weight} ${size}px ${font}`;ctx.fillStyle=color;ctx.fillText(value,x,y);
  };
  const wrap=(value:string,y:number,size:number,weight:number,color:string)=>{
    ctx.font=`${weight} ${size}px ${font}`; let row='';
    for(const char of value){
      if(row&&ctx.measureText(row+char).width>772){line(row,150,y,size,weight,color);y+=size*1.28;row=''}
      row+=char;
    }
    if(row){line(row,150,y,size,weight,color);y+=size*1.28}
    return y;
  };
  line(invite.sample?'MESHI  /  MATCH  ·  サンプル':'MESHI  /  MATCH',150,158,26,800,'#923e25');
  line('集 合 の お 知 ら せ',150,271,57,850,'#322116');
  ctx.strokeStyle='#d4a585';ctx.beginPath();ctx.moveTo(150,322);ctx.lineTo(930,322);ctx.stroke();
  line('WHEN  /  日時',150,393,24,800,'#923e25');
  line(invite.date,150,452,40,700,'#322116');
  line(invite.timeLabel,150,524,47,800,'#322116');
  line('WHERE  /  場所',150,638,24,800,'#923e25');
  const afterName=wrap(invite.name,698,44,850,'#322116');
  wrap(invite.place,afterName+7,35,500,'#514135');
  line(invite.count+'人で集合予定  /  '+(invite.sample?'実際の集合には使えません':'予約状況は幹事に確認'),150,968,35,650,'#923e25');
  const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG unavailable')),'image/png'));
  const url=URL.createObjectURL(png);
  const a=document.createElement('a');
  a.href=url;a.download='meshimatch-invitation.png';document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function InvitationCard({invite,previewPath,recipient=false,embedded=false}:{invite:MeetupInvitation;previewPath?:string|null;recipient?:boolean;embedded?:boolean}){
  const [status,setStatus]=useState('');
  async function copy(){
    try {await navigator.clipboard.writeText(invite.text);setStatus('共有文をコピーしました。');}
    catch {setStatus('コピーできませんでした。「共有文を見る」から手動でコピーできます。');}
  }
  async function download(){
    try {await saveCard(invite);setStatus('招待カードのダウンロードを開始しました。');}
    catch {setStatus('画像を保存できませんでした。代わりに共有文をコピーできます。');}
  }
  return <>
    <section className={s.invitation} aria-label="集合の招待カード">
      <p>MESHI / MATCH {invite.sample&&'· サンプル'}</p>
      {recipient&&!embedded?<h1>集合のお知らせ</h1>:<h2>集合のお知らせ</h2>}
      <dl>
        <dt>日時</dt><dd>{invite.date} <strong>{invite.timeLabel}</strong></dd>
        <dt>場所</dt><dd><strong>{invite.name}</strong>{invite.place&&<span>{invite.place}</span>}</dd>
      </dl>
      <p>{invite.count}人で集合予定 · {invite.sample?'実際の集合には使えません':'予約状況は幹事に確認'}</p>
    </section>
    {(invite.mapUrl||invite.officialUrl||(!recipient&&invite.reservationUrl))&&<div className={s.buttons}>
      {invite.mapUrl&&<a className={s.primary} href={invite.mapUrl} target="_blank" rel="noreferrer">Google マップを開く</a>}
      {invite.officialUrl&&<a className={s.secondaryLink} href={invite.officialUrl} target="_blank" rel="noreferrer">公式サイトを開く</a>}
      {!recipient&&invite.reservationUrl&&<a className={s.secondaryLink} href={invite.reservationUrl} target="_blank" rel="noreferrer">予約ページを開く</a>}
    </div>}
    {!recipient&&!invite.sample&&!invite.reservationUrl&&<p className={s.small}>オンライン予約のリンクは未確認です。店舗情報は公式サイトでご確認ください。</p>}
    {recipient?(invite.sample?null:<p className={s.small}>この招待状は作成時点の案内です。変更がないかは幹事に確認してください。</p>):<>
    {previewPath&&<div className={s.preview}>
      <a href={previewPath} target="_blank" rel="noreferrer">受け取る側の画面をプレビュー</a>
      <p className={s.small}>プレビューはこのMac専用です。友だちに送るなら、地図付きの共有文がおすすめです。</p>
    </div>}
    <div className={s.buttons}>
      <button type="button" onClick={copy}>{invite.mapUrl?'地図付きの共有文をコピー':'サンプルの共有文をコピー'}</button>
      <button type="button" onClick={download}>招待カードを画像で保存</button>
    </div>
    <details><summary>共有文を見る</summary><textarea aria-label={invite.mapUrl?'地図付きの共有文':'サンプルの共有文'} rows={6} readOnly value={invite.text}/></details>
    <p className={s.small} role="status">{status}</p>
    </>}
  </>;
}
