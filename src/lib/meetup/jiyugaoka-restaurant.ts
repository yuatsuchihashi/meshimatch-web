import { areas, distanceMeters, menusFor, restaurantGenres, type DiscoveryAnswer, type DiscoveryConfig, type DiscoveryMenu, type DiscoveryShop } from '../instant/discovery';
import type { ScheduleOption } from '../schedule';
import type { ShopCandidate } from '../shop-poll';
import { slotMinutes } from './real-cafe';

const checkedAt = '2026-11-30';
const evidence = (source: string) => ({ status: 'confirmed' as const, source, checkedAt });
const meal = (name: string, price: number, source: string, genreId: string | null = null): DiscoveryMenu =>
  ({ name, price, genreId, kind: 'food', portion: 'main', heat: null, dietary: {}, evidence: evidence(source) });
type Hours = { opens: number; closes: number; lastOrder: number | null };
type Venue = {
  id: string;
  name: string;
  address: string;
  officialUrl: string;
  mapUrl: string;
  reservationUrl?: string;
  coordinates: DiscoveryShop['coordinates'];
  hoursLabel: string;
  standardHours: Hours;
  fridayHours?: Hours;
  // A verified pricing window is distinct from the reported business hours.
  publishedPriceWindow?: {opens: number; closes: number};
  budgetMatchBlocked?: string;
  types: string[];
  meals: DiscoveryMenu[];
  evidence: Record<'address' | 'hours' | 'coordinates', ReturnType<typeof evidence>> &
    Partial<Record<'lastOrder' | 'reservationUrl' | 'publishedPriceWindow', ReturnType<typeof evidence>>>;
};
const ootoya = 'https://store.ootoya.com/detail/27415/';
const saizeriya = 'https://shop.saizeriya.co.jp/sz_restaurant/spot/detail?code=0968';
const matsuya = 'https://pkg.navitime.co.jp/matsuyafoods/spot/detail?code=0000000269';
const gonzo = 'https://jillion.co.jp/business/dining/gonzo/';
const gonzoMenu = 'https://tabelog.com/tokyo/A1317/A131703/13211776/dtlmenu/';
const gonzoMap = 'https://maps.app.goo.gl/crjMv2Nbgh1ULXke6';
const maps = (name: string, address: string, place = '') =>
  'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name + ' ' + address) +
  (place ? '&query_place_id=' + place : '');
const ootoyaAddress = '東京都目黒区自由が丘1-8-23 自由が丘プチプラザB1F';
const saizeriyaAddress = '東京都目黒区自由が丘2-13-2 自由が丘スカイプラザ2F';
const matsuyaAddress = '東京都目黒区自由が丘1-12-3 第二元太ビル1F';

export const jiyugaokaMealCatalog: readonly Venue[] = [
  {
    id: 'ootoya-jiyugaoka-minami', name: '大戸屋ごはん処 自由が丘南口店', address: ootoyaAddress, officialUrl: ootoya,
    mapUrl: maps('大戸屋ごはん処 自由が丘南口店', ootoyaAddress, 'ChIJbXEsax_1GGAReEBGYY-y4Mg'),
    coordinates: {lat:35.6071913,lng:139.66948633}, hoursLabel: '11:00〜22:00（L.O. 21:30）',
    standardHours: {opens:660,closes:1320,lastOrder:1290}, types: ['japanese_restaurant'],
    meals: [
      meal('鶏と野菜の黒酢あん（定食）',1060,'https://www.ootoya.com/menu_list/index/27415'),
      meal('さばの炭火焼き（定食）',1230,'https://www.ootoya.com/menu_list/index/27415'),
    ],
    evidence: {address:evidence(ootoya),hours:evidence(ootoya),lastOrder:evidence(ootoya),
      coordinates:evidence('https://www.mapion.co.jp/m2/35.6071913,139.66948633,16/poi=ILSP0056584764_ipclm')},
  },
  {
    id: 'saizeriya-jiyugaoka', name: 'サイゼリヤ 自由が丘店', address: saizeriyaAddress, officialUrl: saizeriya,
    mapUrl: maps('サイゼリヤ 自由が丘店',saizeriyaAddress),
    coordinates: {lat:35.60680672,lng:139.66795804}, hoursLabel:'10:00〜23:00（L.O. 未確認）',
    standardHours:{opens:600,closes:1380,lastOrder:null}, types:['italian_restaurant','pizza_restaurant'],
    budgetMatchBlocked:'公式の掲載価格は店舗によって異なり、自由が丘店の価格を確認できていません。',
    meals: [
      meal('ミラノ風ドリア（全店参考の最低価格）',320,'https://www.saizeriya.co.jp/menu-popular/2101/'),
      meal('バッファローモッツァレラのマルゲリータピザ（全店参考の最低価格）',420,'https://www.saizeriya.co.jp/menu-popular/2203/','pizza'),
    ],
    evidence: {address:evidence(saizeriya),hours:evidence(saizeriya),
      coordinates:evidence('https://www.mapion.co.jp/m2/35.60680672,139.66795804,16/poi=Ge938941-001')},
  },
  {
    id: 'matsuya-jiyugaoka', name: '松屋 自由ヶ丘店', address: matsuyaAddress, officialUrl: matsuya,
    mapUrl: maps('松屋 自由ヶ丘店',matsuyaAddress),
    coordinates: {lat:35.60823053,lng:139.66979005},
    hoursLabel:'24時間営業（22:00〜翌5:00は深夜料金あり）',
    standardHours:{opens:0,closes:1440,lastOrder:null}, publishedPriceWindow:{opens:300,closes:1320},
    types:['japanese_restaurant'],
    meals:[meal('牛めし（並盛）',480,'https://www.matsuyafoods.co.jp/matsuya/menu/gyumeshi/gyumeshi_hp_261013.html')],
    evidence: {address:evidence(matsuya),hours:evidence(matsuya),publishedPriceWindow:evidence(matsuya),
      coordinates:evidence('https://www.mapion.co.jp/m2/35.60823053,139.66979005,16/poi=Ge910100-001')},
  },
  {
    id:'gonzo-jiyugaoka',name:'Pizzeria & Trattoria GONZO 自由が丘店',
    address:'東京都世田谷区奥沢5-42-3 トレインチ自由が丘 A101',officialUrl:gonzo,mapUrl:gonzoMap,
    reservationUrl:'https://www.tablecheck.com/shops/gonzo-jiyugaoka/reserve',
    coordinates:{lat:35.6064942,lng:139.6671921},
    hoursLabel:'月〜木・土日祝 11:00〜22:00（L.O. 21:30）／金 11:00〜23:00（料理 L.O. 22:00）',
    standardHours:{opens:660,closes:1320,lastOrder:1290}, fridayHours:{opens:660,closes:1380,lastOrder:1320},
    types:['italian_restaurant','pizza_restaurant'],
    budgetMatchBlocked:'単品の価格は公開されていますが、最新の席料や必須注文は未確認です。',
    meals:[meal('マリナーラ',1480,gonzoMenu,'pizza'),meal('マルゲリータ',1580,gonzoMenu,'pizza')],
    evidence:{address:evidence(gonzo),hours:evidence(gonzo),lastOrder:evidence(gonzoMenu),
      coordinates:evidence(gonzoMap),reservationUrl:evidence(gonzo)},
  },
];
export const jiyugaokaMealVenue = (id:string) => jiyugaokaMealCatalog.find(venue=>venue.id===id);
/** Stored organizer decisions survive price-source changes, but cannot become new matches. */
export function retainedJiyugaokaSelection(id:string|null):ShopCandidate | undefined {
  if (id!=='saizeriya-jiyugaoka') return;
  const venue=jiyugaokaMealVenue(id)!;
  return {shopId:id,shop:{...asShop(venue),menus:[]},recommended:false,source:'verified-pilot',
    groupReason:'確定済みのお店です。店舗の価格は未確認です。公式メニューの参考価格は320円から、22時以降は10%の深夜料金が加算されます。'};
}
const inRadius = (branch: Venue, radius: number) => distanceMeters(branch.coordinates,areas.jiyugaoka.center)<=radius;
const asShop = (branch: Venue): DiscoveryShop => ({
  id:branch.id,name:branch.name,areaId:'jiyugaoka',menus:branch.meals,currency:'JPY',
  coordinates:branch.coordinates,primaryType:branch.types[0],types:branch.types,
  genreIds:branch.meals.flatMap(item=>item.genreId?[item.genreId]:[]),rating:0,reviewCount:0,
  acceptsDrinkOnly:false,noise:'',style:'',
});
function matchesSlot(branch: Venue, slot: NonNullable<ReturnType<typeof slotMinutes>>, friday: boolean) {
  const hours = (friday && branch.fridayHours) || branch.standardHours;
  // For unreported L.O., keep start at least an hour before closing. This is a
  // conservative pilot threshold, not an inferred last-order policy.
  return slot.start >= hours.opens && slot.start < (hours.lastOrder ?? hours.closes-60) && slot.end <= hours.closes &&
    (!branch.publishedPriceWindow || (slot.start >= branch.publishedPriceWindow.opens && slot.end <= branch.publishedPriceWindow.closes));
}
export function eligibleJiyugaokaMealSlot(option:ScheduleOption|null|undefined,timezone:string) {
  const slot = slotMinutes(option,timezone);
  return !!slot && jiyugaokaMealCatalog.some(venue => !venue.budgetMatchBlocked && matchesSlot(venue,slot,slot.weekday===5));
}
export function jiyugaokaMealGenres(config:DiscoveryConfig,answer:DiscoveryAnswer) {
  if(config.areaId!=='jiyugaoka'||config.mode!=='食事')return [];
  const eligible=jiyugaokaMealCatalog.filter(branch=>!branch.budgetMatchBlocked&&inRadius(branch,config.radius)).map(asShop);
  return restaurantGenres.filter(genre=>eligible.some(shop=>menusFor(config,shop,answer)
    .some(item=>item.genreId!==null&&genre.dishIds.includes(item.genreId))));
}
function rank(answers:DiscoveryAnswer[],shop:DiscoveryShop,config:DiscoveryConfig) {
  let score=0;
  for(const answer of answers) {
    const options=menusFor(config,shop,answer);
    if(!options.length)return null;
    const preferences=answer.restaurant;
    const preferred=preferences ? restaurantGenres.filter(genre=>preferences.genres.includes(genre.id) &&
      options.some(item=>item.genreId!==null&&(preferences.details[genre.id]?.length
        ? preferences.details[genre.id] : genre.dishIds).includes(item.genreId))) : [];
    score+=preferred.some(genre=>preferences?.important.includes(genre.id))?2:Number(preferred.length>0);
    if(answer.restaurant?.important.includes('price')) score+=1/(1+Math.min(...options.map(item=>item.price))/1500);
  }
  return score;
}
export function jiyugaokaMealCandidates(config:DiscoveryConfig,answers:DiscoveryAnswer[],option:ScheduleOption|null,timezone:string):ShopCandidate[] {
  if(config.areaId!=='jiyugaoka'||config.mode!=='食事'||answers.length!==config.partySize||config.partySize<2)return [];
  const slot=slotMinutes(option,timezone);
  if(option!==null&&!slot)return [];
  return jiyugaokaMealCatalog.flatMap(branch=>{
    if(branch.budgetMatchBlocked||!inRadius(branch,config.radius)||(slot&&!matchesSlot(branch,slot,slot.weekday===5)))return [];
    const shop=asShop(branch);
    const score=rank(answers,shop,config);
    if(score===null)return [];
    const budgetNote=branch.publishedPriceWindow?'通常時間帯の価格で、':'';
    const caveat=branch.standardHours.lastOrder===null&&branch.standardHours.closes!==1440?'ラストオーダーも未確認です。':'';
    const result:ShopCandidate={shopId:shop.id,shop,recommended:false,source:'verified-pilot',
      groupReason:slot
        ? '公開営業時間内で、'+budgetNote+'全員の予算内の注文例があります。空席・提供状況・臨時変更は未確認です。'+caveat
        : budgetNote+'全員の予算内の注文例があります。日時の入力がないため、集合時の営業・空席は未確認です。'};
    return [{result,score}];
  }).sort((a,b)=>b.score-a.score).map(entry=>entry.result);
}
