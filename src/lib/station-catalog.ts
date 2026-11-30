import catalog from '../../data/station-master-search.n02.json';

type Row = readonly [id:string,name:string,operator:number,lines:readonly number[]];
export type CatalogStation = { id:string; name:string; operator:string; lines:string[] };
const rows = catalog.stations as unknown as readonly Row[];
const byId = new Map(rows.map(row => [row[0], row]));
const aliases: Readonly<Record<string,readonly string[]>> = {
  広尾: ['ひろお','hiroo'],
  東京: ['とうきょう','tokyo'],
  上野: ['うえの','ueno'],
  新宿: ['しんじゅく','shinjuku'],
  渋谷: ['しぶや','shibuya'],
  池袋: ['いけぶくろ','ikebukuro'],
  蔵前: ['くらまえ','kuramae'],
  浅草: ['あさくさ','asakusa'],
  大宮: ['おおみや','omiya'],
};
export const stationDataSource = catalog.source;
export function isCatalogStationId(id: string): boolean {
  return byId.has(id);
}
function read([id,name,operator,lines]: Row): CatalogStation {
  return { id,name,operator:catalog.opNames[operator],lines:lines.map(i=>catalog.lineNames[i]) };
}
export function getCatalogStation(id: string): CatalogStation | undefined {
  const row=byId.get(id);
  return row && read(row);
}
function normalize(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/駅$/, '').trim()
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0)-96));
}
const nameIndex = rows.map(row=>({row,terms:[normalize(row[1]),...(aliases[row[1]]??[])]}));
export function findCatalogStations(query: string): CatalogStation[] {
  const term=normalize(query);
  if(!term||term.length>80) return [];
  const exact:Row[]=[];
  const prefix:Row[]=[];
  const incomplete:Row[]=[];
  for(const {row,terms} of nameIndex){
    if(terms.includes(term)) exact.push(row);
    else if(prefix.length<24&&terms.some(alias=>alias.startsWith(term))) prefix.push(row);
    else if(incomplete.length<24&&terms.some(alias=>alias.includes(term))) incomplete.push(row);
  }
  return [...exact,...prefix,...incomplete].slice(0,24).map(read);
}
