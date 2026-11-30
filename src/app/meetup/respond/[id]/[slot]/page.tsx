import { notFound } from 'next/navigation';
import { isLocalMode } from '@/lib/local-mode';
import { findSlot, groupStore } from '@/lib/meetup/group-store';
import { ORIGINS } from '@/lib/meetup/local-transit';
import { meetupInvitation } from '@/lib/meetup/invitation';
import { answerGroup } from '../../../group/actions';
import { InvitationCard } from '../../../invitation-card';
import s from '../../../meetup.module.css';

export const dynamic='force-dynamic';
export const metadata={title:'集合の希望を回答する | MeshiMatch',robots:{index:false,follow:false},referrer:'no-referrer' as const};
export default async function Respond({params,searchParams}:{params:Promise<{id:string;slot:string}>;searchParams:Promise<{error?:string;saved?:string}>}){
  if(!isLocalMode())notFound();
  const {id,slot}=await params;
  const group=groupStore().read(id);
  const guest=group&&findSlot(group,slot);
  if(!group||!guest)return <main className={s.page}><section className={s.panel}><h1>回答リンクを開けません</h1><p>リンク全体を確認するか、幹事にもう一度送ってもらってください。</p></section></main>;
  const {error,saved}=await searchParams;
  const chosen=group.chosen;
  return <main className={s.page}>
    {chosen?<section className={s.panel}><InvitationCard invite={meetupInvitation(chosen,chosen,group.time,group.slots.length)} recipient/></section>:<>
      <header className={s.hero}><h1>{guest.answer?'希望を受け付けました':'集合の希望を教えて'}</h1><p>12月5日（土） {group.time} 集合（日本時間）</p></header>
      {guest.answer&&<section className={s.panel}><p role="status">{saved?'回答を保存しました。':''}お店が決まったら、同じリンクで集合案内を見られます。</p>
        <a href={'/meetup/respond/'+id+'/'+slot}>決まったか確認する</a>
      </section>}
      <form className={s.panel} action={answerGroup.bind(null,id,slot)}>
        <label>出発駅<select name="origin" required defaultValue={guest.answer?.origin??''}><option value="">駅を選ぶ</option>{Object.entries(ORIGINS).map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
        <label>譲れない希望<select name="need" defaultValue={guest.answer?.need??'any'}><option value="any">おまかせ</option><option value="drink">飲み物を注文したい</option><option value="food">食事を注文したい</option></select></label>
        <p className={s.small}>出発駅や個別の希望は、ほかの参加者や幹事の画面には表示しません。この回答リンクは他の人に転送しないでください。</p>
        {error&&<p role="alert">出発駅と希望を確認してください。</p>}
        <button className={s.primary}>{guest.answer?'回答を更新する':'回答を送る'}</button>
      </form>
    </>}
  </main>;
}
