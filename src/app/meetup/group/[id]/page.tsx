import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { isLocalMode } from '@/lib/local-mode';
import { asHost, groupStore, hostCookie, groupTokenPattern } from '@/lib/meetup/group-store';
import { reviewGroup } from '@/lib/meetup/group-review';
import { meetupInvitation, meetupInvitePreviewPath } from '@/lib/meetup/invitation';
import { InvitationCard } from '../../invitation-card';
import { decideGroup } from '../actions';
import { CopyAnswerLink } from '../copy-answer-link';
import s from '../../meetup.module.css';

export const dynamic='force-dynamic';
export const metadata={title:'幹事画面 | MeshiMatch',robots:{index:false,follow:false},referrer:'no-referrer' as const};
type Params={params:Promise<{id:string}>;searchParams:Promise<{error?:string}>};
export default async function Organizer({params,searchParams}:Params){
  if(!isLocalMode())notFound();
  const {id}=await params;
  if(!groupTokenPattern.test(id))notFound();
  const group=asHost(groupStore().read(id),(await cookies()).get(hostCookie(id))?.value);
  if(!group)return <main className={s.page}><section className={s.panel}><h1>幹事画面を開けません</h1><p>グループを作ったブラウザで開くか、期限が切れた場合は作り直してください。</p><Link href="/meetup/group">新しいグループを作る</Link></section></main>;
  const {error}=await searchParams;
  const result=group.chosen?null:reviewGroup(group);
  const all=result?[...result.eligible,...result.uncertain]:[];
  const chosen=group.chosen;
  const count=group.slots.length;
  const answered=group.slots.filter(slot=>slot.answer).length;
  return <main className={s.page}>
    <nav className={s.stepNav}><Link className={s.back} href="/meetup">← お店決めに戻る</Link><span>幹事 · ローカル試用版</span></nav>
    <header className={s.hero}><h1>{chosen?'ここに決定！':'みんなの希望を集める'}</h1><p>12月5日（土） {group.time} 集合（日本時間）・{count}人</p></header>
    {chosen?<section className={s.panel}>
      <InvitationCard invite={meetupInvitation(chosen,chosen,group.time,count)} previewPath={meetupInvitePreviewPath(chosen,group.time,count)}/>
      <p className={s.small}>参加者は、最初に渡した回答リンクを開き直すと集合案内を見られます。自動送信や予約はしていません。</p>
    </section>:<>
      <section className={s.panel}>
        <h2>回答状況：{answered} / {count}人</h2>
        <p>一人に1本だけ渡してください。同じリンクを渡すと同じ回答を編集できます。幹事本人も、自分の枠から回答します。</p>
        <p className={s.small}>回答リンクは、このMacの別ブラウザでのみ開けます。</p>
        <details open={!result}>
          <summary>一人ずつの回答リンク</summary>
          <ol>{group.slots.map((slot,index)=><li key={slot.token}>
            <CopyAnswerLink path={'/meetup/respond/'+id+'/'+slot.token} index={index+1}/> · {slot.answer?'回答済み':'未回答'}
          </li>)}</ol>
        </details>
        <a href={'/meetup/group/'+id}>回答状況を更新する</a>
        {!result&&<p className={s.small}>あと{count-answered}人の回答がそろったら候補を表示します。</p>}
      </section>
      {error&&<p role="alert" className={s.callout}>回答が更新されたか、未確認の条件があります。最新の候補を確認してください。</p>}
      {result&&<section className={s.results} aria-label="集計した候補">
        <h2>どこなら集まりやすい？</h2>
        {!all.length&&<p className={s.callout}>必須条件に合う候補がありません。条件を見直して、新しいグループを作れます。 <Link href="/meetup/group">グループを作り直す</Link></p>}
        {all.map(venue=><form className={s.panel} key={venue.id+':'+group.revision} action={decideGroup.bind(null,id)}>
          <h3>{venue.name}</h3>
          {!!venue.positive.length&&<p>{venue.positive.join(' · ')}</p>}
          <p>{venue.stats?<><strong>最長 約{venue.stats.worst}分</strong> · 平均 約{Math.round(venue.stats.average)}分</>:'全員分の移動時間は未確認'}</p>
          <input type="hidden" name="venue" value={venue.id}/><input type="hidden" name="revision" value={group.revision}/>
          {!!venue.missing.length&&<fieldset className={s.extras}><legend>要確認（確認できた項目だけチェック）</legend>
            {venue.url&&<a href={venue.url} target="_blank" rel="noreferrer">店舗サイトで確認</a>}
            {venue.missing.map(reason=><label key={reason}><input type="checkbox" name="checked" value={reason} required/>{reason}</label>)}
          </fieldset>}
          <button className={s.primary}>この店に決める</button>
        </form>)}
      </section>}
    </>}
  </main>;
}
