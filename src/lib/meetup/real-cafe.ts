import type { DiscoveryAnswer, DiscoveryConfig, DiscoveryShop } from '../instant/discovery';
import type { ScheduleOption } from '../schedule';
import type { ShopCandidate } from '../shop-poll';

export const UENO_PILOT='ueno-real' as const;
const official='https://paselabo.pasela.co.jp/sanriocharacters-garden-cafe/';
export const uenoHoursSource=official+'topics/2026/11/26/businesshours202612/';
export const uenoCafeId='sanrio-garden-ueno';
const base:DiscoveryShop={
  id:uenoCafeId,areaId:'ueno',name:'サンリオキャラクターズ ガーデンカフェ 上野',
  // Coordinates and mock ranking attributes are not used by the sourced path.
  coordinates:{lat:35.7106,lng:139.7744},currency:'JPY',primaryType:'cafe',types:['cafe'],genreIds:[],
  rating:0,reviewCount:0,acceptsDrinkOnly:true,noise:'',style:'',drinkRequired:true,
  menus:[{name:'カフェ・ジュース各種（対象ドリンク）',price:700,kind:'drink',genreId:null,heat:null,portion:null,dietary:{},
    evidence:{status:'confirmed',source:official,checkedAt:'2026-11-30'}}],
};
const overrides:Record<string,[number,number]>={'2026-12-04':[990,960],'2026-12-11':[1020,990],'2026-12-16':[990,960],'2026-12-18':[1050,1020]};
const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
export function eligibleUenoSlot(option:ScheduleOption|null|undefined,timezone:string){
  if(!option||option.period!=='custom'||!option.start||!option.end||timezone!=='Asia/Tokyo'||
    option.date<'2026-12-01'||option.date>'2026-12-23')return false;
  const weekday=new Date(option.date+'T12:00:00Z').getUTCDay();
  if(!Number.isFinite(weekday))return false;
  const [closes,drinkLast]=overrides[option.date]??(weekday===5||weekday===6?[1260,1230]:[1140,1110]);
  const start=minutes(option.start),end=minutes(option.end);
  return start>=600&&start<drinkLast&&end>start&&end<=closes&&end-start<=90;
}

// Start with an official, bounded order example. Unverified food, environmental
// and dietary properties never count as matching a stated requirement.
export function uenoCafeCandidates(config:DiscoveryConfig,answers:DiscoveryAnswer[],option:ScheduleOption|null,timezone:string):ShopCandidate[]{
  if(config.areaId!=='ueno'||config.mode!=='カフェ・軽食'||answers.length!==config.partySize||
    !eligibleUenoSlot(option,timezone))return [];
  const canOrder=answers.every(a=>!a.diet.length&&!a.heat&&(!a.budget||Number(a.budget)>=700)&&
    !a.cafe?.important.some(x=>!['price','distance'].includes(x))&&
    (!a.cafe?.plan||a.cafe.plan==='onsite'||a.cafe.plan==='drink'));
  if(!canOrder)return [];
  return [{shopId:base.id,shop:base,recommended:false,source:'verified-pilot',
    groupReason:'通常席のドリンクは税込700円。公式掲載の営業時間内ですが、空席や当日の変更は未確認です。'}];
}
