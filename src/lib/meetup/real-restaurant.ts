import { areas, distanceMeters, menusFor, restaurantGenres, type DiscoveryAnswer, type DiscoveryConfig, type DiscoveryMenu, type DiscoveryShop } from '../instant/discovery';
import type { ScheduleOption } from '../schedule';
import type { ShopCandidate } from '../shop-poll';
import { slotMinutes } from './real-cafe';

const ootoya='https://store.ootoya.com/detail/27302/';
const ootoyaMenu='https://www.ootoya.com/menu_list/index/27302';
const sushiro='https://www.akindo-sushiro.co.jp/shop/detail.php?id=1975';
const sushiroMenu='https://www.akindo-sushiro.co.jp/menu/menu_detail/?s_id=843';
const branchMap=(name:string,address:string,id:string)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+address)+'&query_place_id='+id;
type Branch={
  id:string;name:string;address:string;officialUrl:string;mapUrl:string;reservationUrl?:string;
  coordinates:DiscoveryShop['coordinates']; hoursLabel:string;
  opens:(weekend:boolean)=>number; closes:number; lastOrder:number; types:string[];
  meals:DiscoveryMenu[];
};
function meal(name:string,price:number,source:string,genreId:string|null=null):DiscoveryMenu {
  return {name,price,genreId,kind:'food',portion:'main',heat:null,dietary:{},
    evidence:{status:'confirmed',source,checkedAt:'2026-11-30'}};
}
const ootoyaName='大戸屋ごはん処 上野公園店', ootoyaAddress='東京都台東区上野2-12-1 セントラル21ビル3F';
const stores:Branch[]=[
  {
    id:'ootoya-ueno-koen',name:ootoyaName,address:ootoyaAddress,officialUrl:ootoya,
    mapUrl:branchMap(ootoyaName,ootoyaAddress,'ChIJlb-hK56OGGARJR-w1JQ-7F4'),
    // 台東区食品関係営業許可施設一覧 No.5976、公式店舗住所と照合。
    // https://www.city.taito.lg.jp/kenkohukusi/kenkokikikanrieisei/food/syokuhin-sisetu/index.files/2026ALL-IND-PDF.pdf#page=507
    coordinates:{lat:35.70956,lng:139.773148},
    opens:()=>600,closes:1380,lastOrder:1350,hoursLabel:'10:00〜23:00（L.O. 22:30）',types:['japanese_restaurant'],
    meals:[meal('鶏と野菜の黒酢あん（定食）',1060,ootoyaMenu),meal('さばの炭火焼き（定食）',1230,ootoyaMenu)],
  },
  {
    id:'sushiro-ueno',name:'スシロー 上野店',address:'東京都台東区上野6-9-9 上野オリエンタルビルB1',
    officialUrl:sushiro,mapUrl:'https://www.google.com/maps/search/?api=1&query=35.71005773%2C139.7751464',
    reservationUrl:'https://liff.line.me/1621199246-zJXb0Rx4/LINE-mini/ui/store/reservation/entry/?storeId=843',
    coordinates:{lat:35.71005773,lng:139.7751464},
    opens:weekend=>weekend?630:660,closes:1380,lastOrder:1350,hoursLabel:'平日11:00〜23:00／土日祝10:30〜23:00（L.O. 22:30）',types:['sushi_restaurant'],
    // One explicit order example, not a fixed-price menu set: the official in-store menu lists each plate at ¥150.
    meals:[meal('寿司5皿の注文例（サーモン2皿・えび2皿・たまご1皿）',5*150,sushiroMenu,'sushi')],
  },
];
export const uenoMealVenue=(id:string)=>stores.find(branch=>branch.id===id);
export function eligibleUenoMealSlot(option:ScheduleOption|null|undefined,timezone:string){
  const slot=slotMinutes(option,timezone);
  return !!slot && slot.start>=600 && slot.start<1350 && slot.end<=1380;
}
function inRadius(branch:Branch,radius:number) {
  return distanceMeters(branch.coordinates,areas.ueno.center)<=radius;
}
function asShop(branch:Branch):DiscoveryShop {
  return {id:branch.id,name:branch.name,areaId:'ueno',menus:branch.meals,currency:'JPY',
    coordinates:branch.coordinates,primaryType:branch.types[0],types:branch.types,
    genreIds:branch.meals.flatMap(item=>item.genreId?[item.genreId]:[]),rating:0,reviewCount:0,
    acceptsDrinkOnly:false,noise:'',style:''};
}
export function uenoMealGenres(config:DiscoveryConfig,answer:DiscoveryAnswer) {
  const eligible=stores.filter(branch=>inRadius(branch,config.radius)).map(asShop);
  return restaurantGenres.filter(genre=>eligible.some(shop=>genre.dishIds.some(id=>shop.genreIds.includes(id)) &&
    menusFor(config,shop,answer).some(item=>item.genreId!==null&&genre.dishIds.includes(item.genreId))));
}
function rank(answers:DiscoveryAnswer[],shop:DiscoveryShop,config:DiscoveryConfig) {
  let score=0;
  for(const answer of answers) {
    const options=menusFor(config,shop,answer);
    if(!options.length)return null;
    const preferred=options.some(item=>item.genreId&&answer.restaurant?.genres.includes(item.genreId));
    const itemPreference=preferred&&options.some(item=>item.genreId&&answer.restaurant?.important.includes(item.genreId))?2:Number(preferred);
    // Unverified atmosphere, wait times, distances and ratings never affect selection.
    score+=itemPreference+(answer.restaurant?.important.includes('price')?1/(1+Math.min(...options.map(m=>m.price))/1500):0);
  }
  return score;
}
export function uenoMealCandidates(config:DiscoveryConfig,answers:DiscoveryAnswer[],option:ScheduleOption|null,timezone:string):ShopCandidate[]{
  const slot=slotMinutes(option,timezone);
  if(config.areaId!=='ueno'||config.mode!=='食事'||answers.length!==config.partySize||config.partySize<2||(option!==null&&(!slot||!eligibleUenoMealSlot(option,timezone))))return [];
  return stores.flatMap(branch=>{
    if(!inRadius(branch,config.radius)||(slot&&(slot.start<branch.opens(slot.weekend)||slot.start>=branch.lastOrder||slot.end>branch.closes)))return [];
    const shop=asShop(branch);
    const score=rank(answers,shop,config);
    if(score===null)return [];
    const result:ShopCandidate={shopId:shop.id,shop,recommended:false,source:'verified-pilot',
      groupReason:slot
        ? '公開営業時間内で、全員の予算内の注文例があります。空席・提供状況・臨時変更は未確認です。'
        : '全員の予算内の注文例があります。日時の入力がないため、集合時の営業・空席は未確認です。'};
    return [{result,score}];
  }).sort((a,b)=>b.score-a.score).map(entry=>entry.result);
}
