import assert from 'node:assert/strict';
import { createServer, request as client } from 'node:http';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { createBetaGateway } from './meetup-beta-gateway.mjs';

test('private gateway requires credentials and limits routes and host-side headers',async t=>{
  let seen;
  const listen=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve(s.address().port)));
  const upstream=createServer((req,res)=>{
    seen=req.headers;
    res.setHeader('set-cookie','should-not-leak=yes');
    res.end('ok');
  });
  const upstreamPort=await listen(upstream);
  const origin='https://private.example.test';
  const accessCode=randomBytes(24).toString('base64url');
  const gateway=createBetaGateway({origin,accessCode,upstreamPort});
  const port=await listen(gateway);
  t.after(()=>{gateway.close();upstream.close();});
  const authorization='Basic '+Buffer.from('preview:'+accessCode).toString('base64');
  const req=(path,{method='GET',authorized=true,host='private.example.test',originHeader,body,cookie='test=value',type='application/json'}={})=>new Promise((resolve,reject)=>{
    const call=client({hostname:'127.0.0.1',port,path,method,headers:{
      host,...(authorized?{authorization}:{}),...(originHeader?{origin:originHeader}:{}),
      ...(body?{'content-type':type,'content-length':Buffer.byteLength(body)}:{}),
      cookie,'x-forwarded-proto':'http','x-forwarded-host':'unknown.example',
    }},r=>{r.setEncoding('utf8');let data='';r.on('data',d=>data+=d);r.on('end',()=>resolve(Object.assign(r,{body:data})));});
    call.on('error',reject);call.end(body);
  });
  assert.equal((await req('/home',{authorized:false})).statusCode,401);
  assert.equal((await req('/home',{host:'other.example.test'})).statusCode,421);
  assert.equal((await req('/login')).statusCode,404);
  assert.equal((await req('/api/groups',{method:'POST',originHeader:origin,body:'{}'})).statusCode,404);
  assert.equal((await req('/api/schedules',{method:'POST',originHeader:'https://other.example.test',body:'{}'})).statusCode,403);
  assert.equal((await req('/api/schedules',{method:'POST',originHeader:origin,body:'x'.repeat(30001)})).statusCode,413);
  const pass=await req('/api/schedules',{method:'POST',originHeader:origin,body:'{}'});
  assert.equal(pass.statusCode,200);
  assert.equal(pass.headers['referrer-policy'],'no-referrer');
  assert.equal(pass.headers['cache-control'],'private, no-store');
  assert.equal(pass.headers['set-cookie'],undefined);
  assert.equal(seen.authorization,undefined);
  assert.equal(seen.cookie,undefined);
  assert.equal(seen['x-forwarded-proto'],'https');
  assert.equal(seen['x-forwarded-host'],'private.example.test');
  const invite='/shop/12345678-1234-1234-1234-123456789abc?item=test&view=guest';
  const initial=await req(invite,{authorized:false});
  assert.equal(initial.statusCode,401);
  assert.equal(initial.headers['www-authenticate'],undefined);
  assert.equal(initial.headers['referrer-policy'],'same-origin');
  assert.match(initial.body,/name="password"/);
  assert.match(initial.body,/item=test&amp;view=guest/);
  const login=(password,next=invite,originHeader=origin)=>req('/beta-access',{
    method:'POST',authorized:false,originHeader,type:'application/x-www-form-urlencoded',
    body:new URLSearchParams({password,next}).toString(),
  });
  const rejected=await login('wrong');
  assert.equal(rejected.statusCode,401);
  assert.equal(rejected.headers['set-cookie'],undefined);
  assert.equal((await login(accessCode,invite,'https://elsewhere.example')).statusCode,403);
  assert.equal((await login(accessCode,invite,'null')).statusCode,403);
  assert.equal((await login(accessCode,'//elsewhere.example')).headers.location,'/home');
  const loggedIn=await login(accessCode);
  assert.equal(loggedIn.statusCode,303);
  assert.equal(loggedIn.headers.location,invite);
  const [setCookie]=loggedIn.headers['set-cookie'];
  assert.match(setCookie,/^__Host-mm_beta=.*; Path=\/; Max-Age=43200; HttpOnly; SameSite=Lax; Secure$/);
  const cookie=setCookie.split(';')[0];
  for(const path of [invite,'/home','/schedule/12345678-1234-1234-1234-123456789abc','/api/shop-polls/12345678-1234-1234-1234-123456789abc'])
    assert.equal((await req(path,{authorized:false,cookie})).statusCode,200);
  assert.equal(seen.cookie,undefined);
  assert.equal((await req(invite,{authorized:false,cookie:cookie.replace(/[^=]+$/,'bad')})).statusCode,401);
  assert.equal((await req('/api/schedules',{method:'POST',authorized:false,cookie,originHeader:'https://other.example.test',body:'{}'})).statusCode,403);
  assert.match((await req('/home')).headers['set-cookie'][0],/^__Host-mm_beta=/);
});
