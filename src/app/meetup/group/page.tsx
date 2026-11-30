import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocalMode } from '@/lib/local-mode';
import { FIRST_MEETING, LAST_MEETING } from '@/lib/meetup/local-transit';
import { startGroup } from './actions';
import s from '../meetup.module.css';

export const dynamic='force-dynamic';
export const metadata={title:'グループを作る | MeshiMatch',robots:{index:false,follow:false},referrer:'no-referrer' as const};

export default async function GroupStart({searchParams}:{searchParams:Promise<{error?:string}>}){
  if(!isLocalMode())notFound();
  const {error}=await searchParams;
  return <main className={s.page}>
    <nav className={s.stepNav}><Link className={s.back} href="/meetup">← お店決めに戻る</Link><span>ローカル試用版</span></nav>
    <header className={s.hero}><h1>友だちとお店を決める</h1><p>日時と人数を決めて、一人ずつに回答リンクを渡します。</p></header>
    <form className={s.panel} action={startGroup}>
      <label>集合時刻（12月5日・日本時間）<input name="time" type="time" min={FIRST_MEETING} max={LAST_MEETING} defaultValue="17:00" required/></label>
      <label>参加人数（自分も含む）<select name="count" defaultValue="3">{[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}人</option>)}</select></label>
      <details><summary>お店に必要な条件がある場合だけ設定</summary>
      <fieldset className={s.extras}><legend>グループの条件（任意）</legend>
        <label><input type="checkbox" name="together"/> 全員が同じテーブルに座れる</label>
        <label><input type="checkbox" name="kids"/> キッズメニューがある</label>
      </fieldset></details>
      {error&&<p role="alert">集合時刻と人数を確認してください。</p>}
      <button className={s.primary}>回答リンクを作る</button>
    </form>
    <p className={s.small}>リンクはこのMacの別ブラウザで試せます。まだ外部には公開していません。幹事はこのブラウザで管理します。</p>
  </main>;
}
