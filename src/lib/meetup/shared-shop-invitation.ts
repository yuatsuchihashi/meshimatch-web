import type { MeetupInvitation } from './invitation';
import { areas } from '../instant/discovery';
import { dateLabel, periodLabel, timezoneLabel } from '../schedule';
import { uenoVenue } from './real-cafe';
import { jiyugaokaMealVenue } from './jiyugaoka-restaurant';
import { uenoMealVenue } from './real-restaurant';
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
  const mealVenue=selected.source==='verified-pilot'?(poll.config.catalog==='jiyugaoka-real'?jiyugaokaMealVenue:uenoMealVenue)(selected.shopId):undefined;
  const venue=mealVenue??(selected.source==='verified-pilot'?uenoVenue(selected.shopId):undefined);
  if(venue){
    const count=poll.config.partySize;
    const mapUrl=mealVenue?.mapUrl??('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(venue.name+' '+venue.address));
    return {name:venue.name,place:venue.address,count,date,timeLabel,mapUrl,officialUrl:venue.officialUrl,reservationUrl:venue.reservationUrl,
      text:['【集合のお知らせ】',date+' '+timeLabel,venue.name,venue.address,count+'人で集合予定・予約状況は幹事に確認','地図：'+mapUrl].join('\n')};
  }
  const place=areas[selected.shop.areaId]?.label??areas[poll.config.areaId]?.label??'';
  const count=poll.config.partySize;
  return {sample:true,date,timeLabel,name,place,count,text:[
    '【サンプル招待状・実際の集合には使えません】',date+' '+timeLabel,name,place,count+'人で集合予定',
  ].filter(Boolean).join('\n')};
}
