import type { DiscoveryMenu } from '../instant/discovery';

const checkedAt = '2026-12-01';
const evidence = (source:string) => ({status:'confirmed' as const,source,checkedAt});
const meal = (name:string, price:number, source:string, genreId:string|null=null):DiscoveryMenu => ({
  name, price, genreId, kind:'food', portion:'main', heat:null, dietary:{}, evidence:evidence(source),
});
const map = (name:string,address:string) => 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+address);
const hours = (opens:number,closes:number,lastOrder:number|null=null) => ({opens,closes,lastOrder});
const bamiyan = 'https://store-info.skylark.co.jp/bamiyan/map/171495/';
const bamiyanMenu = 'https://www.skylark.co.jp/bamiyan/menu/fair/index.html';
const yoshinoya = 'https://stores.yoshinoya.com/yoshinoya/spot/detail?code=ysn_061404';
const fujisoba = 'https://www.fujisoba.co.jp/shop/';
const thai = 'https://www.sscy.co.jp/business_restaurant/krungsiam/';
const thaiMenu = 'https://tabelog.com/tokyo/A1317/A131703/13009673/dtlmenu/';
const bamiyanAddress='東京都目黒区自由が丘1-13-10 山田ビル2F';
const yoshinoyaAddress='東京都目黒区自由が丘1-10-4';
const fujisobaAddress='東京都目黒区自由が丘2-10-7';
const thaiAddress='東京都目黒区自由が丘2-11-16 エクセレンスビル2F';

export const jiyugaokaAsiaVenues = [
  {
    id:'krung-siam-jiyugaoka',name:'クルン・サイアム 自由が丘店',
    address:thaiAddress,officialUrl:thai,mapUrl:map('クルン・サイアム 自由が丘店',thaiAddress),
    reservationUrl:'https://reserve.toretaasia.com/krungsiamjiyu',
    coordinates:{lat:35.60771868,lng:139.66744398},
    hoursLabel:'昼11:00〜15:00（L.O.14:30）／夜17:00〜23:00（料理L.O.22:00）',
    standardHours:hours(1020,1380,1320),
    // Dish prices are from the branch’s published dinner/à-la-carte menu,
    // not the different weekend/holiday lunch menu.
    types:['thai_restaurant'],
    meals:[meal('カオ・パット・クン／エビ入りチャーハン',1400,thaiMenu,'thai'),
      meal('センレク・ナーム／タイの汁麺',1400,thaiMenu,'thai')],
    evidence:{address:evidence(thai),hours:evidence(thai),lastOrder:evidence(thai),reservationUrl:evidence(thai),fees:evidence(thaiMenu),
      coordinates:evidence('https://www.mapion.co.jp/m2/15.00/35.60771868/139.66744398/0/0?poi=21331185821')},
    notes:'店舗公開メニューではサービス料・チャージなし。料理と必須条件は来店前にご確認ください。',
  },
  {
    id:'bamiyan-jiyugaoka-ekimae',name:'バーミヤン 自由が丘駅前店',
    address:bamiyanAddress,officialUrl:bamiyan,mapUrl:map('バーミヤン 自由が丘駅前店',bamiyanAddress),
    coordinates:{lat:35.60809371,lng:139.66999095},
    hoursLabel:'10:00〜23:30（L.O.未確認、22:00以降の注文は深夜料金10%）',
    standardHours:hours(600,1410),publishedPriceWindow:{opens:600,closes:1320},
    types:['chinese_restaurant','ramen_restaurant'],
    meals:[meal('豚骨醤油ラーメン 2代目バミ家（冬フェア）',1099,bamiyanMenu,'ramen'),
      meal('本ずわい蟹あんかけチャーハン（冬フェア）',1099,bamiyanMenu,'chinese')],
    evidence:{address:evidence(bamiyan),hours:evidence(bamiyan),publishedPriceWindow:evidence(bamiyanMenu),
      coordinates:evidence('https://www.mapion.co.jp/m2/15.00/35.60809371/139.66999095/0/0?poi=21331182184')},
    campaignWindow:{starts:'2026-11-26',ends:'2027-01-27',evidence:evidence('https://prtimes.jp/main/html/rd/p/000000736.000017486.html')},
    notes:'全店対象の冬フェアの税込価格（2027年1月27日までの予定）。店舗ごとの価格差や売り切れ、予告前の終了にご注意ください。',
  },
  {
    id:'fujisoba-jiyugaoka',name:'名代 富士そば 自由が丘店',
    address:fujisobaAddress,officialUrl:fujisoba,mapUrl:map('名代 富士そば 自由が丘店',fujisobaAddress),
    coordinates:{lat:35.608097,lng:139.667994},
    hoursLabel:'原則24時間（3:00〜4:00は閉店、L.O.2:45）',
    // The daytime segment is adequate for the dating and dinner pilot.
    standardHours:hours(240,1440),
    types:['japanese_restaurant'],
    meals:[meal('天ぷらそば',620,'https://www.fujisoba.co.jp/menu/'),
      meal('かつ丼セット（もりそば又はかけそば）',980,'https://www.fujisoba.co.jp/menu/')],
    evidence:{address:evidence(fujisoba),hours:evidence(fujisoba),lastOrder:evidence(fujisoba),
      coordinates:evidence('https://jiyugaoka.net/fujisoba/map')},
    notes:'公式標準メニューの税込価格。地域による価格差あり。地図座標は住所ピン。',
  },
  {
    id:'yoshinoya-jiyugaoka',name:'吉野家 自由が丘店',
    address:yoshinoyaAddress,officialUrl:yoshinoya,mapUrl:map('吉野家 自由が丘店',yoshinoyaAddress),
    coordinates:{lat:35.60784443,lng:139.66979887},
    hoursLabel:'原則24時間（月曜2:00〜5:00は閉店、L.O.未確認）',
    standardHours:hours(0,1440),
    hoursByWeekday:{1:[hours(0,120),hours(300,1440)]},
    types:['japanese_restaurant'],
    meals:[meal('牛丼（並盛）',498,'https://www.yoshinoya.com/menu/gyudon/gyu-don/')],
    evidence:{address:evidence(yoshinoya),hours:evidence(yoshinoya),
      coordinates:evidence('https://www.mapion.co.jp/m2/35.60784443,139.66979887,16/poi=ILSP0000570309_ipclm')},
    notes:'公式標準メニューの店内税込価格。店舗ごとの価格・提供状況は未確認です。',
  },
];
