import { meetupInvitation, type MeetupInvitation } from './invitation';
import { areas } from '../instant/discovery';
import { dateLabel, periodLabel, timezoneLabel } from '../schedule';
import { uenoCafeId } from './real-cafe';
import type { ShopPoll } from '../shop-poll';

/** The discovery catalog is synthetic. Do not infer an address, Maps pin, URL or reservation from it. */
export function sharedShopInvitation(poll:ShopPoll):MeetupInvitation|null{
  const selected=poll.candidates.find(candidate=>candidate.shopId===poll.selectedShopId);
  if(!selected)return null;
  const option=poll.dateOption;
  const date=option?dateLabel(option.date,true):'日付は未定';
  const timeLabel=option&&option.period!=='anytime'
    ? periodLabel(option)+'（'+timezoneLabel(poll.timezone)+'）'
    : '時刻は未定';
  const name=selected.shop.name;
  if(selected.source==='verified-pilot'&&selected.shopId===uenoCafeId){
    const venue=meetupInvitation(selected.shopId,name,'',poll.config.partySize);
    return {...venue,date,timeLabel,text:['【集合のお知らせ】',date+' '+timeLabel,venue.name,venue.place,venue.count+'人で集合予定・予約状況は幹事に確認','地図：'+venue.mapUrl].join('\n')};
  }
  const place=areas[selected.shop.areaId]?.label??areas[poll.config.areaId]?.label??'';
  const count=poll.config.partySize;
  return {sample:true,date,timeLabel,name,place,count,text:[
    '【サンプル招待状・実際の集合には使えません】',date+' '+timeLabel,name,place,count+'人で集合予定',
  ].filter(Boolean).join('\n')};
}
