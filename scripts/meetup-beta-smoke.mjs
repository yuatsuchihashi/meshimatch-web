import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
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
try{
  await start();
  assert.equal((await send('/home','GET',undefined,false)).status,401);
  assert.equal((await send('/api/groups')).status,404);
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
  console.log('Private gateway, independent simultaneous submissions, organizer permission, invitation route and restart persistence verified.');
}finally{
  await stop();
  await rm(root,{recursive:true,force:true});
}
