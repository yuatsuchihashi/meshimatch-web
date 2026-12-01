// Exact official complexes only. Sharing discovery UI does not equate platform
// IDs or imply a free transfer, a JR train route, or a walking-time estimate.
export const railStationInterchangeGroups = [
  {
    name:'武蔵小杉',
    sourceUrl:'https://www.tokyu.co.jp/area/musashi-kosugi/station/',
    members:[
      {stationId:'n02:station:27f00b3ea879f3e35cbbc8af',label:'東急',lines:['東横線','目黒線']},
      {stationId:'n02:station:26d572a95ae7047bd6845dd5',label:'JR南武線側',lines:['南武線'],walkingConnection:'jr-nambu-tokyu-musashi-kosugi'},
      {stationId:'n02:station:dfcf925b5b9b7b5e52c30463',label:'JR横須賀線側',lines:['横須賀線','湘南新宿ライン'],walkingConnection:'jr-yokosuka-tokyu-musashi-kosugi'},
    ],
  },
  {
    name:'中目黒',
    sourceUrl:'https://www.tokyometro.jp/station/naka-meguro/index.html',
    members:[
      {stationId:'n02:station:9ee535a506cd959803b3b902',label:'東急',lines:['東横線']},
      {stationId:'n02:station:845de15ab79a9cf4468da92a',label:'東京メトロ',lines:['日比谷線']},
    ],
  },
] as const;
