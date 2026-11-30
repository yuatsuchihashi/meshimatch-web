import { mkdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createBetaGateway } from './meetup-beta-gateway.mjs';

const cwd=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const origin=process.env.MESHIMATCH_BETA_ORIGIN;
const data=process.env.MESHIMATCH_BETA_DATA_DIR;
const loopbackPort=Number(process.env.MESHIMATCH_BETA_GATEWAY_PORT??'4333');
const nextPort=Number(process.env.MESHIMATCH_BETA_NEXT_PORT??'4334');
const distDir=process.env.NEXT_DIST_DIR??'.next-private-beta';
if(!data||!isAbsolute(data)||!origin||!Number.isInteger(loopbackPort)||loopbackPort<1024||loopbackPort>65535||loopbackPort===nextPort)
  throw Error('Set an absolute data directory, preview origin and distinct local ports');
if(!/^\.next-private-beta(?:-[a-z0-9]+)*$/.test(distDir))
  throw Error('Use a dedicated Next build directory named .next-private-beta or .next-private-beta-<label>');
const gateway=createBetaGateway({origin,upstreamPort:nextPort,accessCode:process.env.MESHIMATCH_BETA_PASSWORD});
process.umask(0o077);
mkdirSync(data,{recursive:true,mode:0o700});
const root=realpathSync(data);
const existing=resolve(cwd,'.localdb');
if(root===existing||root.startsWith(existing+'/')||existing.startsWith(root+'/')||root===cwd||root.startsWith(cwd+'/')||(statSync(root).mode&0o077)!==0)
  throw Error('Use a private isolated beta directory outside the checkout and normal dev storage');
const nextEnv={...process.env,MESHIMATCH_LOCAL_MODE:'1',NEXT_PUBLIC_MESHIMATCH_LOCAL_MODE:'1',GOOGLE_PLACES_LIVE:'0',
  MESHIMATCH_BETA_DATA_DIR:root,MESHIMATCH_LOCALDB_PATH:resolve(root,'unused-local-auth.json'),NEXT_DIST_DIR:distDir};
delete nextEnv.MESHIMATCH_BETA_PASSWORD;
const app=spawn(process.execPath,[resolve(cwd,'node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(nextPort)],{
  cwd,env:nextEnv,stdio:['ignore','inherit','inherit'],
});
for(const name of ['SIGINT','SIGTERM'])process.once(name,()=>{gateway.close();app.kill(name);});
app.once('exit',(code)=>{gateway.close();process.exit(code??0);});
gateway.once('error',()=>{app.kill('SIGTERM');process.exitCode=1;});
gateway.listen(loopbackPort,'127.0.0.1',()=>console.log('Invite-only beta gateway listening on the loopback interface.'));
