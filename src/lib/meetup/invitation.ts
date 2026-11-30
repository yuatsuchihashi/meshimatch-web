import type { Criteria } from './decision';

const VENUES: Record<string,{address:string;officialUrl:string;reservationUrl?:string}> = {
  'sanrio-garden-ueno':{
    address:'東京都台東区上野2-14-30 パセラリゾーツ上野公園前店1F',
    officialUrl:'https://paselabo.pasela.co.jp/sanriocharacters-garden-cafe/',
    reservationUrl:'https://www.tablecheck.com/ja/shops/sanriocharacters-gardencafe/reserve',
  },
  'dandelion-kuramae':{
    address:'東京都台東区蔵前4-14-6',
    officialUrl:'https://dandelionchocolate.jp/pages/factory-cafe-kuramae',
  },
  'umezono-asakusa':{
    address:'東京都台東区浅草1-31-12',
    officialUrl:'https://www.asakusa-umezono.co.jp/shops/',
  },
};

export function meetupCriteriaKey(time:string,origins:readonly string[],criteria:Criteria) {
  return JSON.stringify([time,origins,criteria.needs,criteria.together,criteria.kids]);
}

export function meetupInvitation(id:string,name:string,time:string,count:number){
  const details=VENUES[id];
  const date='2026年12月5日（土）';
  const place=details?.address??'';
  const mapUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+(place||'東京都'));
  const timeLabel=`${time} 集合（日本時間）`;
  const text=[
    '【集合のお知らせ】', `${date} ${timeLabel}`, name,
    place, `${count}人で集合予定・予約は未手配`, '地図：'+mapUrl,
  ].filter(Boolean).join('\n');
  return {name,date,timeLabel,count,place,mapUrl,text,officialUrl:details?.officialUrl,reservationUrl:details?.reservationUrl};
}
export type MeetupInvitation=ReturnType<typeof meetupInvitation>;
