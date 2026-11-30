import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { isOrigin, parseMeeting, type Origin } from './local-transit';
import type { Need } from './decision';

const TTL=7*24*60*60;
export const groupTokenPattern=/^[a-f0-9]{32}$/;
export const hostCookie=(id:string)=>'mm_meetup_'+id;
export const hostCookieSeconds=TTL;
export type Answer={origin:Origin;need:Need};
export type Slot={token:string;answer:Answer|null};
export type Group={
  id:string;host:string;time:string;slots:Slot[];together:boolean;kids:boolean;
  revision:number;expires:number;chosen:string|null;
};
export function parseAnswer(origin:unknown,need:unknown):Answer|null{
  return typeof origin==='string' && isOrigin(origin) &&
    (need==='any'||need==='food'||need==='drink') ? {origin,need} : null;
}
function token(){return randomBytes(16).toString('hex');}
function matches(a:string,b:string|undefined){
  return b!==undefined&&groupTokenPattern.test(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
export function createGroup(time:string,count:number,together:boolean,kids:boolean,now=Date.now()):Group|null{
  if(parseMeeting(time)===null||!Number.isInteger(count)||count<2||count>8)return null;
  return {id:token(),host:token(),time,slots:Array.from({length:count},()=>({token:token(),answer:null})),together,kids,revision:0,expires:now+TTL*1000,chosen:null};
}
export function asHost(group:Group|null,capability:string|undefined){
  return group&&matches(group.host,capability)?group:null;
}
export function findSlot(group:Group,capability:string){
  return group.slots.find(slot=>matches(slot.token,capability));
}
export function recordAnswer(group:Group,capability:string,answer:Answer){
  const slot=findSlot(group,capability);
  if(!slot||group.chosen)return false;
  if(slot.answer?.origin===answer.origin&&slot.answer.need===answer.need)return true;
  slot.answer=answer;
  group.revision++;
  return true;
}

export function groupStore(root=process.env.MESHIMATCH_GROUP_DIR??resolve('.localdb','meetup-groups')){
  const path=(id:string)=>resolve(root,id+'.json');
  function save(group:Group){
    mkdirSync(dirname(path(group.id)),{recursive:true,mode:0o700});
    const tmp=path(group.id)+'.'+token()+'.tmp';
    writeFileSync(tmp,JSON.stringify(group),{mode:0o600,flag:'wx'});
    renameSync(tmp,path(group.id));
  }
  function read(id:string,now=Date.now()):Group|null{
    if(!groupTokenPattern.test(id))return null;
    try {
      const group=JSON.parse(readFileSync(path(id),'utf8')) as Group;
      return group.expires>now?group:null;
    }catch(error){
      if((error as NodeJS.ErrnoException).code==='ENOENT')return null;
      throw error;
    }
  }
  // Single Node process, no await between read and write. Not a shared
  // database or suitable for horizontal scaling; files are not published.
  function update(id:string,change:(group:Group)=>boolean){
    const group=read(id);
    if(!group||!change(group))return false;
    save(group);
    return true;
  }
  return {save,read,update};
}
