'use server';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { isLocalMode } from '@/lib/local-mode';
import { asHost, createGroup, findSlot, groupStore, hostCookie, hostCookieSeconds, parseAnswer, recordAnswer } from '@/lib/meetup/group-store';
import { reviewGroup } from '@/lib/meetup/group-review';
import { canChooseMeetupVenue } from '@/lib/meetup/decision';

export async function startGroup(form:FormData){
  if(!isLocalMode())notFound();
  const time=form.get('time'),count=form.get('count');
  const group=typeof time==='string'&&typeof count==='string'&&/^[2-8]$/.test(count)
    ? createGroup(time,Number(count),form.get('together')==='on',form.get('kids')==='on'):null;
  if(!group)redirect('/meetup/group?error=inputs');
  groupStore().save(group);
  const dest='/meetup/group/'+group.id;
  (await cookies()).set(hostCookie(group.id),group.host,{httpOnly:true,sameSite:'lax',path:dest,maxAge:hostCookieSeconds});
  redirect(dest);
}

export async function answerGroup(id:string,slot:string,form:FormData){
  if(!isLocalMode())notFound();
  const store=groupStore();
  const group=store.read(id);
  if(!group||!findSlot(group,slot))notFound();
  const path='/meetup/respond/'+id+'/'+slot;
  const answer=parseAnswer(form.get('origin'),form.get('need'));
  if(!answer)redirect(path+'?error=inputs');
  const saved=store.update(id,current=>recordAnswer(current,slot,answer));
  redirect(path+(saved?'?saved=1':''));
}

export async function decideGroup(id:string,form:FormData){
  if(!isLocalMode())notFound();
  const cookie=(await cookies()).get(hostCookie(id))?.value;
  const store=groupStore();
  if(!asHost(store.read(id),cookie))notFound();
  const dest='/meetup/group/'+id;
  const picked=form.get('venue'),revision=form.get('revision');
  const saved=store.update(id,current=>{
    if(!asHost(current,cookie)||current.chosen||revision!==String(current.revision))return false;
    const result=reviewGroup(current);
    const venue=result&&[...result.eligible,...result.uncertain].find(x=>x.id===picked);
    const marked=form.getAll('checked').filter((v):v is string=>typeof v==='string');
    if(!venue||!canChooseMeetupVenue(venue,marked))return false;
    current.chosen=venue.id;
    return true;
  });
  redirect(dest+(saved?'':'?error=stale'));
}
