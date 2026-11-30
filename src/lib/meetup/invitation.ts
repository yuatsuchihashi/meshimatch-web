import type { Criteria } from './decision';
import { FIRST_MEETING, LAST_MEETING, SERVICE_DATE } from './local-transit';

const VENUES: Record<string,{name:string;address:string;officialUrl:string;reservationUrl?:string}> = {
  'sanrio-garden-ueno':{
    name:'サンリオキャラクターズ ガーデンカフェ 上野',
    address:'東京都台東区上野2-14-30 パセラリゾーツ上野公園前店1F',
    officialUrl:'https://paselabo.pasela.co.jp/sanriocharacters-garden-cafe/',
    reservationUrl:'https://www.tablecheck.com/ja/shops/sanriocharacters-gardencafe/reserve',
  },
  'dandelion-kuramae':{
    name:'ダンデライオン・チョコレート ファクトリー＆カフェ蔵前',
    address:'東京都台東区蔵前4-14-6',
    officialUrl:'https://dandelionchocolate.jp/pages/factory-cafe-kuramae',
  },
  'umezono-asakusa':{
    name:'梅園 浅草本店',
    address:'東京都台東区浅草1-31-12',
    officialUrl:'https://www.asakusa-umezono.co.jp/shops/',
  },
};

export function meetupCriteriaKey(time:string,origins:readonly string[],criteria:Criteria) {
  return JSON.stringify([time,origins,criteria.needs,criteria.together,criteria.kids]);
}

export function meetupInvitation(id:string,name:string,time:string,count:number){
  const details=Object.hasOwn(VENUES,id)?VENUES[id]:undefined;
  name=details?.name??name;
  const date=new Intl.DateTimeFormat('ja-JP',{dateStyle:'full',timeZone:'Asia/Tokyo'}).format(new Date(SERVICE_DATE+'T12:00:00Z')).replace(/(年.+日)(.+曜日)$/,(_,day,weekday)=>day+'（'+weekday[0]+'）');
  const place=details?.address??'';
  const mapUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+(place||'東京都'));
  const timeLabel=`${time} 集合（日本時間）`;
  const text=[
    '【集合のお知らせ】', `${date} ${timeLabel}`, name,
    place, `${count}人で集合予定・予約状況は幹事に確認`, '地図：'+mapUrl,
  ].filter(Boolean).join('\n');
  return {name,date,timeLabel,count,place,mapUrl,text,officialUrl:details?.officialUrl,reservationUrl:details?.reservationUrl};
}
export type MeetupInvitation={
  name:string;date:string;timeLabel:string;count:number;place:string;text:string;
  mapUrl?:string;officialUrl?:string;reservationUrl?:string;sample?:boolean;
};

// A frozen pilot invitation. Fragments are not sent in HTTP requests, and
// venue details come from the catalog rather than arbitrary URL values.
function validInvite(id:string,time:string,count:number) {
  return Object.hasOwn(VENUES,id) && /^\d{2}:[0-5]\d$/.test(time) &&
    time>=FIRST_MEETING && time<=LAST_MEETING && Number.isInteger(count) && count>=2 && count<=8;
}
export function meetupInvitePreviewPath(id:string,time:string,count:number) {
  if(!validInvite(id,time,count)) return null;
  return '/meetup/invite#v1/'+SERVICE_DATE+'/'+id+'/'+time+'/'+count;
}
export function receiveMeetupInvite(hash:string):MeetupInvitation|null {
  if(hash.length>100) return null;
  const match=/^#v1\/(\d{4}-\d{2}-\d{2})\/([a-z0-9-]+)\/(\d{2}:\d{2})\/([2-8])$/.exec(hash);
  if(!match) return null;
  const [,date,id,time,headcount]=match;
  const count=Number(headcount);
  if(date!==SERVICE_DATE || !validInvite(id,time,count)) return null;
  return meetupInvitation(id,VENUES[id].name,time,count);
}
