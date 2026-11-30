'use client';
import { useSyncExternalStore } from 'react';
import { receiveMeetupInvite } from '@/lib/meetup/invitation';
import { InvitationCard } from '../invitation-card';
import s from '../meetup.module.css';

function subscribe(callback:()=>void) {
  window.addEventListener('hashchange',callback);
  return ()=>window.removeEventListener('hashchange',callback);
}
const readHash=()=>window.location.hash;
const readServer=()=>null;

export function InviteRecipient(){
  const hash=useSyncExternalStore(subscribe,readHash,readServer);
  const invite=hash===null?null:receiveMeetupInvite(hash);
  return <main className={s.page}>
    {invite?<div className={s.panel}><InvitationCard key={hash} invite={invite} recipient/></div>:
      <div className={s.panel}>
        <h1>{hash===null?'招待状を開いています':'招待状を開けませんでした'}</h1>
        {hash!==null&&<p>リンク全体をコピーし直すか、幹事に集合案内をもう一度送ってもらってください。</p>}
      </div>}
  </main>;
}
