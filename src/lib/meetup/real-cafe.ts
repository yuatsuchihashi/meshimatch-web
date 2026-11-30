import type { DiscoveryAnswer, DiscoveryConfig, DiscoveryMenu, DiscoveryShop } from '../instant/discovery';
import type { ScheduleOption } from '../schedule';
import type { ShopCandidate } from '../shop-poll';

const sanrio='https://paselabo.pasela.co.jp/sanriocharacters-garden-cafe/';
const mihashi='https://www.mihashi.co.jp/shop/';
const mihashiMenu='https://www.mihashi.co.jp/menu/foods/';
const everyones='https://shop.create-restaurants.co.jp/0941/';
const everyonesWeekday=everyones+'wp-content/uploads/sites/70/2026/08/GRAND_%E5%B9%B3%E6%97%A5_260924.pdf';
const everyonesWeekend=everyones+'wp-content/uploads/sites/70/2026/08/GRAND_%E4%BC%91%E6%97%A5_260924.pdf';
export const uenoCafeId='sanrio-garden-ueno';
const stores=[
  {id:uenoCafeId,name:'サンリオキャラクターズ ガーデンカフェ 上野',address:'東京都台東区上野2-14-30 パセラリゾーツ上野公園前店1F',officialUrl:sanrio,
    reservationUrl:'https://www.tablecheck.com/ja/shops/sanriocharacters-gardencafe/reserve'},
  {id:'mihashi-ueno-honten',name:'みはし 上野本店',address:'東京都台東区上野4-9-7',officialUrl:mihashi},
  {id:'everyones-ueno-park',name:'EVERYONEs CAFE 上野恩賜公園',address:'東京都台東区上野公園8-4',officialUrl:everyones},
];
export const uenoVenue=(id:string)=>stores.find(v=>v.id===id);
const overrides:Record<string,[number,number]>={'2026-12-04':[990,960],'2026-12-11':[1020,990],'2026-12-16':[990,960],'2026-12-18':[1050,1020]};
const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
export function slotMinutes(option:ScheduleOption|null|undefined,timezone:string){
  if(!option||option.period!=='custom'||!option.start||!option.end||timezone!=='Asia/Tokyo'||
    !/^2026-12-(0[1-9]|1[0-9]|2[0-3])$/.test(option.date)||
    ![option.start,option.end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))return null;
  const start=minutes(option.start),end=minutes(option.end);
  if(end<=start)return null;
  const weekday=new Date(option.date+'T12:00:00Z').getUTCDay();
  return {date:option.date,start,end,weekday,weekend:weekday===0||weekday===6};
}
type Slot=NonNullable<ReturnType<typeof slotMinutes>>;

// The pilot date window never inherits any individual café’s last order or duration limit.
export function eligibleUenoSlot(option:ScheduleOption|null|undefined,timezone:string){
  const slot=slotMinutes(option,timezone);
  return !!slot&&slot.start>=10*60&&slot.start<20*60+30&&slot.end<=21*60;
}
function canVisit(id:string,slot:Slot){
  if(id===uenoCafeId){
    const [closes,drinkLast]=overrides[slot.date]??(slot.weekday===5||slot.weekday===6?[1260,1230]:[1140,1110]);
    return slot.start<drinkLast&&slot.end<=closes&&slot.end-slot.start<=90;
  }
  return id==='mihashi-ueno-honten' ? slot.start>=630&&slot.start<1230 : slot.start>=840&&slot.start<1200;
}
function menu(name:string,price:number,kind:'drink'|'dessert'|'food',source:string,category?:string):DiscoveryMenu{
  return {name,price,kind,genreId:null,heat:null,portion:kind==='food'?'light':null,dietary:{},category,
    evidence:{status:'confirmed',source,checkedAt:'2026-11-30'}};
}
function menusForVenue(id:string,weekend:boolean){
  if(id===uenoCafeId)return [menu('対象のカフェ・ジュース',700,'drink',sanrio)];
  if(id==='mihashi-ueno-honten')return [
    menu('冷やしほうじ茶',680,'drink','https://www.mihashi.co.jp/menu/hiyashi-houjicha.html'),
    menu('あんみつ',680,'dessert','https://www.mihashi.co.jp/menu/anmitsu.html'),
    menu('おぞうに',850,'food',mihashiMenu),
  ];
  const grand=weekend?everyonesWeekend:everyonesWeekday;
  return [
    menu('ブレンドコーヒー',850,'drink',everyones+'#menu','coffee'),
    menu('キャラメルナッツパンケーキ（2枚）',weekend?1900:1800,'dessert',grand),
  ];
}
function fitScore(answer:DiscoveryAnswer,menus:DiscoveryMenu[],id:string,drinkRequired:boolean):number|null{
  if(answer.diet.length||answer.heat)return null;
  const cafe=answer.cafe;
  if(cafe?.important.some(key=>!['drink','dessert','light','price','distance'].includes(key)))return null;
  const kind=(m:DiscoveryMenu)=>m.kind==='food'?'light':m.kind;
  const options=[...menus.filter(m=>!drinkRequired||kind(m)==='drink').map(m=>[m]),
    ...menus.filter(m=>kind(m)==='drink').flatMap(d=>menus.filter(m=>kind(m)!=='drink').map(m=>[d,m]))];
  let score:number|null=null;
  for(const order of options){
    const has=(key:string)=>order.some(m=>kind(m)===key&&(!cafe?.details[key]?.length||cafe.details[key].includes(m.category??'')));
    const total=order.reduce((sum,m)=>sum+m.price,0);
    const price=id==='everyones-ueno-park'&&order.length===2 ? total-(850-530) : total;
    if(answer.budget&&price>Number(answer.budget))continue;
    if(cafe?.plan==='drink'&&order.some(m=>kind(m)!=='drink'))continue;
    if(cafe?.plan==='drink-dessert'&&(!has('drink')||!has('dessert')))continue;
    if(cafe?.plan==='drink-light'&&(!has('drink')||!has('light')))continue;
    if(cafe?.important.some(x=>['drink','dessert','light'].includes(x)&&!has(x)))continue;
    score=Math.max(score??0,cafe?.interests.filter(has).length??0);
  }
  return score;
}

export function uenoCafeCandidates(config:DiscoveryConfig,answers:DiscoveryAnswer[],option:ScheduleOption|null,timezone:string):ShopCandidate[]{
  if(config.areaId!=='ueno'||config.mode!=='カフェ・軽食'||answers.length!==config.partySize||
    !eligibleUenoSlot(option,timezone)||config.radius<500)return [];
  const slot=slotMinutes(option,timezone)!;
  return stores.flatMap(venue=>{
    if(!canVisit(venue.id,slot))return [];
    const menus=menusForVenue(venue.id,slot.weekend);
    const drinkRequired=venue.id===uenoCafeId;
    const scores=answers.map(answer=>fitScore(answer,menus,venue.id,drinkRequired));
    if(scores.some(s=>s===null))return [];
    // Not used for ranking or display. Retained only for the shared sample-catalog type.
    const shop:DiscoveryShop={id:venue.id,name:venue.name,areaId:'ueno',menus,currency:'JPY',
      coordinates:{lat:35.7138,lng:139.7773},primaryType:'cafe',types:['cafe'],genreIds:[],rating:0,reviewCount:0,
      acceptsDrinkOnly:true,noise:'',style:'',drinkRequired};
    const groupReason=(drinkRequired?'通常席はワンドリンク制。':'')+'掲載メニューに予算内の注文例があります。空席・臨時変更は未確認です。';
    const result:ShopCandidate={shopId:shop.id,shop,recommended:false,source:'verified-pilot',groupReason};
    return [{result,score:scores.reduce<number>((a,s)=>a+(s??0),0)}];
  }).sort((a,b)=>b.score-a.score).map(v=>v.result);
}
