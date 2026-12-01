import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as pause } from 'node:timers/promises';

const root=await mkdtemp(join(tmpdir(),'meshimatch-beta-smoke-'));
const access=randomBytes(24).toString('base64url');
const origin='https://preview.example.test';
const port=Number(process.env.SMOKE_PORT??4434);
const authorization='Basic '+Buffer.from('preview:'+access).toString('base64');
let pid;
const send=(path,method='GET',data,auth=true)=>new Promise((ok,fail)=>{
  const body=data===undefined?null:JSON.stringify(data);
  const req=request({hostname:'127.0.0.1',port,method,path,headers:{
    host:new URL(origin).host,origin,...(auth?{authorization}:{}),
    ...(body?{'content-type':'application/json','content-length':Buffer.byteLength(body)}:{}),
  }},res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>ok({status:res.statusCode,text:Buffer.concat(chunks).toString()}));});
  req.on('error',fail);req.setTimeout(12_000,()=>req.destroy());req.end(body);
});
async function api(path,method='GET',data,status=200){
  const out=await send('/api/'+path,method,data);
  assert.equal(out.status,status,out.text.slice(0,400));
  return JSON.parse(out.text);
}
async function start(){
  pid=spawn(process.execPath,['scripts/meetup-beta-start.mjs'],{stdio:'ignore',env:{...process.env,
    MESHIMATCH_BETA_ORIGIN:origin,MESHIMATCH_BETA_DATA_DIR:root,MESHIMATCH_BETA_PASSWORD:access,
    MESHIMATCH_BETA_GATEWAY_PORT:String(port),MESHIMATCH_BETA_NEXT_PORT:String(port+1),
  }});
  for(let i=0;i<40;i++){
    if(pid.exitCode!==null)throw Error('Beta process failed to start');
    const home=await send('/home').catch(()=>null);
    if(home?.status===200)return;
    await pause(250);
  }
  throw Error('Preview did not become ready');
}
async function stop(){if(!pid||pid.exitCode!==null||pid.signalCode)return;const end=once(pid,'exit');pid.kill('SIGTERM');await end;}
async function checkRealStationFlow(){
  const data=JSON.parse(await readFile(new URL('../data/station-master-search.n02.json',import.meta.url),'utf8'));
  const hiroo=data.stations.find(entry=>entry[1]==='広尾'&&data.opNames[entry[2]]==='東京メトロ')?.[0];
  const onward=data.stations.find(entry=>entry[1]==='上野'&&data.opNames[entry[2]]==='東京メトロ')?.[0];
  assert(hiroo&&onward&&hiroo!==onward);
  const {poll,hostToken}=await api('area-polls','POST',{cityId:'tokyo',expectedCount:2,mode:'食事',shopPlan:'adjust',method:'station-catalog'},201);
  const path='area-polls/'+poll.id;
  const guests=['駅テストA','駅テストB'].map(name=>({name,responseId:randomUUID(),token:randomUUID()}));
  await api(path,'PATCH',{action:'respond',...guests[0],origin:'invalid-station-test',onward,wish:'ueno'},400);
  await api(path,'PATCH',{action:'respond',...guests[0],origin:hiroo,onward,wish:'ueno'});
  await api(path,'PATCH',{action:'respond',...guests[1],anywhere:true});
  const {poll:result}=await api(path);
  assert.equal(result.responses.length,2);
  assert(result.accessOptions.some(x=>x.areaId==='ueno'));
  assert(result.accessOptions.every(x=>x.inboundRange===null&&x.worst===null&&!x.shop&&!x.menu));
  const publicJson=JSON.stringify(result);
  for(const value of [hiroo,onward,hostToken,...guests.map(g=>g.token)])assert(!publicJson.includes(value));
  const {poll:decided}=await api(path,'PATCH',{action:'confirm',token:hostToken,areaId:'ueno'});
  assert.equal(decided.selectedAreaId,'ueno');
  assert.equal((await send('/area/'+poll.id)).status,200);

  const {poll:railPoll,hostToken:railHost}=await api('area-polls','POST',{
    cityId:'tokyo',expectedCount:2,mode:'食事',shopPlan:'skip',method:'station-catalog',
  },201);
  for (const [index,name] of ['都立大学','沼部'].entries()){
    const id=data.stations.find(row=>row[1]===name&&data.opNames[row[2]]==='東急電鉄')?.[0];
    assert(id);
    await api('area-polls/'+railPoll.id,'PATCH',{action:'respond',...guests[index],origin:id,onward:'unknown'});
  }
  const {poll:railResults}=await api('area-polls/'+railPoll.id);
  assert.equal(railResults.railRouting.status,'ranked');
  assert.deepEqual(railResults.railRouting.options.map(x=>x.stationLabel),['多摩川','田園調布']);
  const shibuya=railResults.railRouting.majorOptions.find(x=>x.stationLabel==='渋谷');
  assert.equal(shibuya.travelSummary.worstTransfers,1);
  assert(!/都立大学|沼部|journeys/.test(JSON.stringify(railResults.railRouting)));
  await api('area-polls/'+railPoll.id,'PATCH',{action:'confirm',token:guests[0].token,areaId:shibuya.areaId},403);
  const {poll:selectedRail}=await api('area-polls/'+railPoll.id,'PATCH',{action:'confirm',token:railHost,areaId:shibuya.areaId});
  assert.equal(selectedRail.railSelectedLabel,'渋谷');

  const kosugiRecords=data.stations.filter(row=>row[1]==='武蔵小杉');
  assert.equal(kosugiRecords.length,3);
  for(const kosugi of kosugiRecords){
    const {poll}=await api('area-polls','POST',{
      cityId:'tokyo',expectedCount:2,mode:'食事',shopPlan:'skip',method:'station-catalog',
    },201);
    const path='area-polls/'+poll.id;
    await api(path,'PATCH',{action:'respond',...guests[0],origin:hiroo,onward:'unknown'});
    await api(path,'PATCH',{action:'respond',...guests[1],origin:kosugi[0],onward:'unknown'});
    const {poll:resolved}=await api(path);
    assert.equal(resolved.railRouting.status,'ranked');
    const balanced=resolved.railRouting.options.find(x=>x.stationLabel==='都立大学');
    assert.equal(balanced.travelSummary.worstStops,5);
    assert.equal(balanced.travelSummary.totalStops,10);
    assert.equal(balanced.travelSummary.totalTransfers,data.opNames[kosugi[2]]==='東急電鉄'?1:2);
    // A Tokyu endpoint can independently be a public destination candidate.
    // Private endpoint fields and JR-only platform IDs must never be serialized.
    for(const privateValue of [hiroo,...(data.opNames[kosugi[2]]==='東急電鉄'?[]:[kosugi[0]]),guests[0].token,guests[1].token,
      '"origin"','"onward"','"walkingInterchange"','"journeys"'])
      assert(!JSON.stringify(resolved).includes(privateValue));
    const uncovered=data.stations.find(row=>row[1]==='新宿'&&data.opNames[row[2]]==='東日本旅客鉄道');
    assert(uncovered);
    await api(path,'PATCH',{action:'respond',...guests[1],origin:kosugi[0],onward:uncovered[0]});
    const {poll:unsupported}=await api(path);
    assert.deepEqual(unsupported.railRouting,{status:'unsupported'});
    assert(!JSON.stringify(unsupported).includes(uncovered[0]));
  }
}
async function checkRealMealFlow(){
  const {poll,hostToken}=await api('schedules','POST',{title:'上野・実店舗 QA',shopPlan:'adjust',placePlan:'known',timezone:'Asia/Tokyo',expectedCount:2,
    options:[{id:'meal',date:'2026-12-05',period:'custom',start:'17:00',end:'18:00'}]},201);
  const guests=['食事テストA','食事テストB'].map(name=>({name,responseId:randomUUID(),token:randomUUID()}));
  for(const guest of guests)await api('schedules/'+poll.id,'PATCH',{action:'respond',...guest,answers:{meal:'yes'}});
  await api('schedules/'+poll.id,'PATCH',{action:'confirm',token:hostToken,optionId:'meal'});
  const {poll:shop}=await api('shop-polls','POST',{scheduleId:poll.id,hostToken,
    config:{mode:'食事',areaId:'ueno',radius:1000,partySize:2,catalog:'ueno-real'}},201);
  const path='shop-polls/'+poll.id;
  await Promise.all(guests.map(guest=>api(path,'PATCH',{action:'respond',...guest,contextKey:shop.contextKey,answer:{budget:'1500'}})));
  const {poll:compared}=await api(path);
  assert.deepEqual(compared.candidates.map(row=>row.shopId).sort(),['ootoya-ueno-koen','sushiro-ueno']);
  assert(compared.candidates.every(x=>x.source==='verified-pilot'));
  const {poll:confirmed}=await api(path,'PATCH',{action:'confirm',token:hostToken,contextKey:compared.contextKey,
    shortlistVersion:compared.shortlistVersion,shopId:'ootoya-ueno-koen'});
  assert.equal(confirmed.selectedShopId,'ootoya-ueno-koen');
  assert.equal((await send('/shop/'+poll.id)).status,200);

  const id=randomUUID();
  const {poll:dateUnknown}=await api('shop-polls','POST',{id,hostToken:randomUUID(),
    config:{mode:'食事',areaId:'ueno',radius:1000,partySize:2}},201);
  assert.equal(dateUnknown.config.catalog,'ueno-real');
  for (const guest of guests) await api('shop-polls/'+id,'PATCH',{action:'respond',...guest,
    contextKey:dateUnknown.contextKey,answer:{budget:'1500'}});
  const {poll:unknownResults}=await api('shop-polls/'+id);
  assert.equal(unknownResults.candidates.length,2);
  assert(unknownResults.candidates.every(x=>x.source==='verified-pilot'&&x.groupReason.includes('日時')));
}
async function checkJiyugaokaRailToMeal(){
  const data=JSON.parse(await readFile(new URL('../data/station-master-search.n02.json',import.meta.url),'utf8'));
  const {poll,hostToken}=await api('schedules','POST',{title:'自由が丘・実店舗 QA',shopPlan:'adjust',placePlan:'adjust',timezone:'Asia/Tokyo',expectedCount:2,
    options:[{id:'meal',date:'2026-12-05',period:'custom',start:'17:00',end:'18:00'}]},201);
  const id=poll.id;
  const {hostToken:areaHost}=await api('area-polls','POST',{cityId:'tokyo',expectedCount:2,mode:'食事',shopPlan:'adjust',
    scheduleId:id,scheduleHostToken:hostToken,attendanceBased:true,method:'station-catalog'},201);
  const guests=['自由が丘テストA','自由が丘テストB'].map(name=>({name,responseId:randomUUID(),token:randomUUID()}));
  for(const [i,name] of ['都立大学','沼部'].entries()){
    const stationId=data.stations.find(row=>row[1]===name&&data.opNames[row[2]]==='東急電鉄')?.[0];
    assert(stationId);
    await api('schedules/'+id,'PATCH',{action:'respond',...guests[i],answers:{meal:'yes'}});
    await api('area-polls/'+id,'PATCH',{action:'respond',...guests[i],origin:stationId,onward:'unknown'});
  }
  const {poll:pending}=await api('shop-polls/'+id);
  assert(pending.pendingArea);
  for (const guest of guests) await api('shop-polls/'+id,'PATCH',{action:'respond',...guest,
    contextKey:pending.contextKey,answer:{budget:'1500'}});
  await api('schedules/'+id,'PATCH',{action:'confirm',token:hostToken,optionId:'meal'});
  const {poll:area}=await api('area-polls/'+id);
  assert.equal(area.railRouting.status,'ranked');
  const station=[...area.railRouting.options,...area.railRouting.majorOptions].find(x=>x.stationLabel==='自由が丘');
  const unavailable=area.railRouting.options.find(x=>x.stationLabel==='多摩川');
  assert(station&&unavailable);
  await api('area-polls/'+id,'PATCH',{action:'confirm',token:areaHost,areaId:unavailable.areaId},409);
  const {poll:chosen}=await api('area-polls/'+id,'PATCH',{action:'confirm',token:areaHost,areaId:station.areaId});
  assert.equal(chosen.railSelectedLabel,'自由が丘');
  const {poll:shops}=await api('shop-polls/'+id);
  assert.equal(shops.config.areaId,'jiyugaoka');
  assert.equal(shops.config.catalog,'jiyugaoka-real');
  assert(shops.participants.every(x=>x.answered));
  assert.equal(shops.candidates.length,12);
  assert.equal(shops.candidates.filter(x=>x.priceReference).length,5);
  assert(shops.candidates.some(x=>x.shopId==='matsuya-jiyugaoka')&&shops.candidates.some(x=>x.shopId==='ootoya-jiyugaoka-minami'));
  assert(shops.candidates.every(x=>x.source==='verified-pilot'&&x.shop.areaId==='jiyugaoka'));
  const venueId=shops.candidates[0].shopId;
  const decision={action:'confirm',contextKey:shops.contextKey,shortlistVersion:shops.shortlistVersion,shopId:venueId};
  await api('shop-polls/'+id,'PATCH',{...decision,token:guests[0].token},403);
  const {poll:confirmed}=await api('shop-polls/'+id,'PATCH',{...decision,token:hostToken});
  assert.equal(confirmed.selectedShopId,venueId);
  assert.equal((await send('/shop/'+id)).status,200);
}
try{
  await start();
  assert.equal((await send('/home','GET',undefined,false)).status,401);
  assert.equal((await send('/api/groups')).status,404);
  await checkRealStationFlow();
  await checkRealMealFlow();
  await checkJiyugaokaRailToMeal();
  const {poll:calendar,hostToken}=await api('schedules','POST',{title:'Private beta smoke',shopPlan:'adjust',placePlan:'known',timezone:'Asia/Tokyo',expectedCount:2,
    options:[{id:'slot',date:'2026-12-12',period:'custom',start:'17:25',end:'18:45'}]},201);
  const id=calendar.id;
  const guests=['Guest A','Guest B'].map(name=>({name,responseId:randomUUID(),token:randomUUID()}));
  for(const props of guests)await api('schedules/'+id,'PATCH',{action:'respond',...props,answers:{slot:'yes'}});
  await api('schedules/'+id,'PATCH',{action:'confirm',token:hostToken,optionId:'slot'});
  const {poll}=await api('shop-polls','POST',{scheduleId:id,hostToken,config:{mode:'カフェ・軽食',areaId:'ueno',radius:1000,partySize:2,catalog:'ueno-real'}},201);
  await Promise.all(guests.map(props=>api('shop-polls/'+id,'PATCH',{action:'respond',contextKey:poll.contextKey,...props,answer:{budget:'1000',cafe:{plan:'drink'}}})));
  const {poll:compared}=await api('shop-polls/'+id);
  assert.equal(compared.candidates.length,3);
  const choice={action:'confirm',contextKey:compared.contextKey,shortlistVersion:compared.shortlistVersion,shopId:'mihashi-ueno-honten'};
  await api('shop-polls/'+id,'PATCH',{...choice,token:guests[0].token},403);
  await api('shop-polls/'+id,'PATCH',{...choice,token:hostToken});
  assert.equal((await send('/shop/'+id)).status,200);
  assert.equal((await send('/api/shop-polls/'+id,'GET',undefined,false)).status,401);
  await stop(); await start();
  const {poll:after}=await api('shop-polls/'+id);
  assert.equal(after.selectedShopId,'mihashi-ueno-honten');
  assert.equal(after.participants.filter(x=>x.answered).length,2);
  assert(!JSON.stringify(after).includes(hostToken));
  for(const g of guests)assert(!JSON.stringify(after).includes(g.token));
  assert(!JSON.stringify(after).includes('"budget"'));
  console.log('Real station privacy and manual area choice, sourced Ueno food/café, private gateway, concurrent votes, organizer permission and restart persistence verified.');
}finally{
  await stop();
  await rm(root,{recursive:true,force:true});
}
