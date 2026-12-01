type Category = 'rice' | 'spice' | 'noodles' | 'pizza' | 'burger';
type VenueProfile = {
  cuisine: string;
  category: Category;
  atmosphere?: { description: string; tags: string[]; source: string; photos?: string };
};

// Branch-specific descriptions from the venues' own published information.
const laPausa = 'https://map.cw-dining.co.jp/lapausa/detail/4047/';
const usubane = 'https://akr1622057151.owst.jp/';
const boheme = 'https://boheme.jp/jiyugaoka/party/';
const profiles: Record<string, VenueProfile> = {
  'ootoya-jiyugaoka-minami': { cuisine: '和食・定食', category: 'rice' },
  'matsuya-jiyugaoka': { cuisine: '牛めし・定食', category: 'rice' },
  'ceylon-house-jiyugaoka': { cuisine: 'スリランカカレー', category: 'spice' },
  'usubane-jiyugaoka': { cuisine: 'カレー・ダイニングバー', category: 'spice', atmosphere: {
    description: '地下の小さなダイニングバー。やわらかな照明と観葉植物のある店内。',
    tags: ['カウンター5席', 'テーブル14席'],
    source: usubane+'seats', photos: usubane+'gallery',
  }},
  'krung-siam-jiyugaoka': { cuisine: 'タイ料理', category: 'spice', atmosphere: {
    description: 'タイの雰囲気を楽しめる店内。テーブル席とカウンター席があります。',
    tags: ['テーブル席', 'カウンター席'], source: 'https://www.sscy.co.jp/business_restaurant/krungsiam/',
  }},
  'lapausa-jiyugaoka': { cuisine: 'パスタ・ピザ', category: 'pizza', atmosphere: {
    description: '駅正面口から徒歩2分。地下にある92席のイタリアン。',
    tags: ['92席'], source: laPausa, photos: laPausa,
  }},
  'la-boheme-jiyugaoka': { cuisine: 'イタリアン・ピザ', category: 'pizza', atmosphere: {
    description: '1階はオープンキッチン。2階にはバーがあり、外にはテラス席も。',
    tags: ['テラス席', 'バー併設'], source: boheme, photos: boheme,
  }},
  'bamiyan-jiyugaoka-ekimae': { cuisine: '中華ファミリーレストラン', category: 'noodles' },
  'fujisoba-jiyugaoka': { cuisine: 'そば・うどん', category: 'noodles' },
  'yoshinoya-jiyugaoka': { cuisine: '牛丼・定食', category: 'rice' },
  'freshness-jiyugaoka': { cuisine: 'ハンバーガー', category: 'burger' },
  'subway-jiyugaoka': { cuisine: 'サンドイッチ', category: 'burger' },
  'saizeriya-jiyugaoka': { cuisine: 'イタリアン', category: 'pizza' },
};
export const jiyugaokaVenueProfile = (id: string): VenueProfile | undefined => profiles[id];
