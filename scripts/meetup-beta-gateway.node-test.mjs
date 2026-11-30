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
  const req=(path,{method='GET',authorized=true,host='private.example.test',originHeader,body}={})=>new Promise((resolve,reject)=>{
    const call=client({hostname:'127.0.0.1',port,path,method,headers:{
      host,...(authorized?{authorization}:{}),...(originHeader?{origin:originHeader}:{}),
      ...(body?{'content-type':'application/json','content-length':Buffer.byteLength(body)}:{}),
      cookie:'test=value','x-forwarded-proto':'http','x-forwarded-host':'unknown.example',
    }},r=>{r.resume();r.on('end',()=>resolve(r));});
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
});
