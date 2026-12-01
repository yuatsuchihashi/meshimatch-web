import type { DiscoveryMenu } from '../instant/discovery';

const checkedAt='2026-12-01';
const evidence=(source:string)=>({status:'confirmed' as const,source,checkedAt});
const meal=(name:string,price:number,source:string,genreId:string|null):DiscoveryMenu=>({
  name,price,genreId,kind:'food',portion:'main',heat:null,dietary:{},evidence:evidence(source),
});
const map=(name:string,address:string,placeId?:string)=>
  'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+address)+(placeId?'&query_place_id='+placeId:'');
const laPausa='https://map.cw-dining.co.jp/lapausa/detail/4047/';
const laPausaBranchMenu='https://tabelog.com/tokyo/A1317/A131703/13031432/dtlmenu/';
const laPausaBooking='https://www.hotpepper.jp/strJ000025117/yoyaku/hpds/';
const laPausaListing='https://www.hotpepper.jp/strJ000025117/';
const laPausaName='ラパウザ 自由が丘店';
const laPausaAddress='東京都目黒区自由が丘2-10-8 自由が丘エヌケービルB1';
const freshness='https://search.freshnessburger.co.jp/detail/3032489/';
const freshnessName='フレッシュネスバーガー 自由が丘店';
const freshnessAddress='東京都目黒区自由が丘2-14-1 タケキビル1・2階';
const subway='https://subway.co.jp/shop/5773/';
const subwayMap='https://maps.app.goo.gl/cbcwkdMWq2b53pHS8';
const boheme='https://boheme.jp/jiyugaoka/';
const bohemeBranchMenu='https://tabelog.com/tokyo/A1317/A131703/13019556/dtlmenu/';
const bohemeBooking='https://yoyaku.toreta.in/cafe-la-boheme-jiyugaoka/?stamp=HP%2F';
const bohemeName='カフェ ラ・ボエム 自由が丘';
const bohemeAddress='東京都目黒区自由が丘1-4-8 1F・2F';
const freshnessWeekend={opens:480,closes:1320,lastOrder:1300};

export const jiyugaokaWestVenues=[
  {
    id:'lapausa-jiyugaoka',name:laPausaName,address:laPausaAddress,officialUrl:laPausa,
    mapUrl:map(laPausaName,laPausaAddress,'ChIJi5_QTR71GGARR2iGaSdY73Y'),reservationUrl:laPausaBooking,
    coordinates:{lat:35.6080691355983,lng:139.6677794652858},
    hoursLabel:'11:00〜22:00（料理L.O. 21:30）',
    standardHours:{opens:660,closes:1320,lastOrder:1290},closedDates:['2027-01-01'],
    types:['italian_restaurant','pizza_restaurant','family_restaurant'],
    meals:[meal('マルゲリータ',1089,laPausaBranchMenu,'pizza'),
      meal('モッツァレラとバジルのトマトソース',1089,'https://www.lapausa.jp/menulist/','pasta')],
    orderingNote:'公式店舗ページの予約リンクから空席を確認できます。ランチは予約対象外で、日によっては電話確認が必要です。',
    evidence:{address:evidence(laPausa),hours:evidence(laPausa),lastOrder:evidence(laPausaListing),
      coordinates:evidence('https://www.tokuinfo.com/gourmet/13/7/gaaaaemccr.htm'),reservationUrl:evidence(laPausa)},
  },
  {
    id:'freshness-jiyugaoka',name:freshnessName,address:freshnessAddress,officialUrl:freshness,mapUrl:map(freshnessName,freshnessAddress),
    coordinates:{lat:35.6072700212,lng:139.6666179351},
    hoursLabel:'平日10:00〜22:00／土日祝8:00〜22:00（L.O. 21:40）',
    standardHours:{opens:600,closes:1320,lastOrder:1300},hoursByWeekday:{0:[freshnessWeekend],6:[freshnessWeekend]},
    types:['hamburger_restaurant'],
    meals:[meal('クラシックチーズバーガー（単品）',780,'https://www.freshnessburger.co.jp/menu/hamburger/classic_cheese_burger','burger')],
    orderingNote:'価格はブランドが公表した通常価格です。公式店舗情報では45席。店舗での価格・提供状況・席の確保は未確認です。',
    evidence:{address:evidence(freshness),hours:evidence(freshness),lastOrder:evidence(freshness),
      coordinates:evidence('https://mapfan.com/spots/A%2C35.6072700212%2C139.6666179351%2C%E6%9D%B1%E4%BA%AC%E9%83%BD%E7%9B%AE%E9%BB%92%E5%8C%BA%E8%87%AA%E7%94%B1%E3%81%8C%E4%B8%98%EF%BC%92%EF%BC%8D%EF%BC%91%EF%BC%94%EF%BC%8D%EF%BC%91%2C')},
  },
  {
    id:'subway-jiyugaoka',name:'サブウェイ 自由が丘店',address:'東京都目黒区自由が丘1-26-7 ストークビル1F',
    officialUrl:subway,mapUrl:subwayMap,coordinates:{lat:35.6087014,lng:139.6688633},
    hoursLabel:'9:30〜19:00（L.O. 未公表）',standardHours:{opens:570,closes:1140,lastOrder:null},
    types:['sandwich_shop'],
    meals:[meal('えびアボカド（レギュラー）',630,'https://subway.co.jp/menu/ebi-avocado/',null),
      meal('えびアボカド（フットロング）',1210,'https://subway.co.jp/menu/ebi-avocado/',null)],
    orderingNote:'価格はブランドが公表した通常価格です。店舗での価格・提供状況と、グループで座れるかは未確認です。',
    evidence:{address:evidence(subway),hours:evidence(subway),coordinates:evidence(subwayMap)},
  },
  {
    id:'la-boheme-jiyugaoka',name:bohemeName,address:bohemeAddress,officialUrl:boheme,
    mapUrl:map(bohemeName,bohemeAddress,'ChIJHRRe1yH1GGARUW6tnt5TwLY'),reservationUrl:bohemeBooking,
    coordinates:{lat:35.60822114809833,lng:139.6709772431391},
    hoursLabel:'11:00〜24:00（料理L.O. 23:30）',
    standardHours:{opens:660,closes:1440,lastOrder:1410},
    types:['italian_restaurant'],
    meals:[meal('蒸し鶏と青ネギの和風ソース',1298,bohemeBranchMenu,'pasta'),
      meal('カルボナーラ',1408,bohemeBranchMenu,'pasta')],
    orderingNote:'17:00以降は1人あたり飲食代1,100円以上。掲載の注文例は単品で下限を満たします。',
    evidence:{address:evidence(boheme),hours:evidence(boheme),lastOrder:evidence(boheme),
      coordinates:evidence('https://www.tokuinfo.com/gourmet/13/1/gaaakobgmc.htm'),reservationUrl:evidence(boheme)},
  },
];
