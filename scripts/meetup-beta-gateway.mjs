import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, request } from 'node:http';

const routeId='[0-9a-f-]{36}';
const readRoutes=new RegExp('^/(?:|home|instant|schedule(?:/'+routeId+')?|area/'+routeId+'|shop/'+routeId+'|share/(?:schedule|area)/'+routeId+')$');
const collections=/^\/api\/(?:schedules|area-polls|shop-polls)$/;
const items=new RegExp('^/api/(?:schedules|area-polls|shop-polls)/'+routeId+'$');
function allowed(method,path) {
  const read=method==='GET'||method==='HEAD';
  if(collections.test(path))return method==='POST';
  if(items.test(path))return read||method==='PATCH';
  return read&&(readRoutes.test(path) || /^\/(?:_next\/static|img|icons)\/[\w./-]+$/.test(path) || path==='/favicon.ico');
}
function hash(token){return createHash('sha256').update(token).digest();}
const loginPath='/beta-access';
const sessionSeconds=12*60*60;
function safeTarget(target){
  if(typeof target!=='string'||target.length>3_000||/[\x00-\x20\x7f\\#]/.test(target))return '/home';
  return readRoutes.test(target.split('?')[0])?target:'/home';
}
function escapeHtml(value){return value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
function loginPage(target,incorrect=false){
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>MeshiMatch テスト版</title><style>body{font:16px system-ui,sans-serif;background:#fff8f2;color:#302620;margin:0;padding:8vh 20px}main{max-width:380px;margin:auto;background:#fff;border:1px solid #eddcd0;border-radius:20px;padding:26px}h1{margin:0;font-size:1.6rem}label{display:block;font-weight:650}input,button{box-sizing:border-box;width:100%;font:inherit;margin-top:8px;border-radius:8px;padding:11px}input{border:1px solid #a48e80}button{border:0;background:#a74633;color:white;font-weight:650}small,p{line-height:1.55}</style>
  <main><h1>MeshiMatch テスト版</h1><p>招待された方はテスト用パスワードを入力してください。</p>
  ${incorrect?'<p role="alert">パスワードが合いません。もう一度入力してください。</p>':''}
  <form action="${loginPath}" method="post"><input type="hidden" name="next" value="${escapeHtml(target)}">
  <label>テスト用パスワード<input name="password" type="password" autocomplete="current-password" maxlength="90" required></label>
  <button type="submit">テスト版を開く</button></form><p><small>同じブラウザでは、しばらくこの入力は不要です。</small></p></main></html>`;
}
export function createBetaGateway({accessCode,origin,upstreamPort}){
  const publicUrl=new URL(origin);
  if(!/^[a-zA-Z0-9_-]{20,90}$/.test(accessCode??''))throw Error('Set a random beta password of at least 20 characters');
  if(publicUrl.origin!==origin||
    !(publicUrl.protocol==='https:'||(publicUrl.protocol==='http:'&&publicUrl.hostname==='127.0.0.1')))
    throw Error('Beta must have an HTTPS origin, unless testing on this Mac');
  if(!Number.isInteger(upstreamPort)||upstreamPort<1024||upstreamPort>65535)throw Error('Invalid upstream port');
  const expected=hash('Basic '+Buffer.from('preview:'+accessCode).toString('base64'));
  const expectedPassword=hash(accessCode);
  const secure=publicUrl.protocol==='https:';
  const cookieName=secure?'__Host-mm_beta':'mm_beta_local';
  const sign=value=>createHmac('sha256',expectedPassword).update('meshimatch-beta-session\0'+origin+'\0'+value).digest('base64url');
  function sessionCookie(){
    const value=`${Math.floor(Date.now()/1000)+sessionSeconds}.${randomBytes(16).toString('base64url')}`;
    return `${cookieName}=${value}.${sign(value)}; Path=/; Max-Age=${sessionSeconds}; HttpOnly; SameSite=Lax${secure?'; Secure':''}`;
  }
  function sessionValid(cookies=''){
    const entries=cookies.split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookieName+'='));
    if(entries.length!==1)return false;
    const match=/^(\d{10})\.([\w-]{22})\.([\w-]{43})$/.exec(entries[0].slice(cookieName.length+1));
    if(!match)return false;
    const [,expires,nonce,signature]=match;
    const now=Math.floor(Date.now()/1000);
    return Number(expires)>now&&Number(expires)<=now+sessionSeconds&&
      timingSafeEqual(Buffer.from(signature),Buffer.from(sign(expires+'.'+nonce)));
  }

  return createServer({requestTimeout:15_000,headersTimeout:8_000},(req,res)=>{
    const fail=(status,body,extra={})=>{res.writeHead(status,{
      'Content-Type':'text/plain; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',...extra,
    });res.end(body);};
    if(req.headers.host!==publicUrl.host)return fail(421,'This host is not configured.');
    const target=req.url??'';
    const path=target.split('?')[0];
    const showLogin=(next,incorrect=false)=>fail(401,loginPage(safeTarget(next),incorrect),{
      'Content-Type':'text/html; charset=utf-8',
      // A native form POST can otherwise carry Origin: null with no-referrer.
      // Preserve the same-origin check without sending an external referrer.
      'Referrer-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'X-Content-Type-Options':'nosniff',
    });
    if(target===loginPath&&req.method==='POST'){
      if(req.headers.origin!==origin)return fail(403,'Open the preview link before submitting.');
      if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type']??''))return fail(415,'Form required.');
      if(!/^\d+$/.test(req.headers['content-length']??'')||Number(req.headers['content-length'])>10_000)
        return fail(413,'Request too large.');
      let form='';
      req.setEncoding('utf8');
      req.on('data',chunk=>{form+=chunk;});
      req.on('end',()=>{
        const data=new URLSearchParams(form);
        const next=safeTarget(data.get('next'));
        if(!timingSafeEqual(hash(data.get('password')??''),expectedPassword))return showLogin(next,true);
        fail(303,'Opening MeshiMatch.',{'Location':next,'Set-Cookie':sessionCookie()});
      });
      return;
    }
    const basic=timingSafeEqual(hash(req.headers.authorization??''),expected);
    const session=sessionValid(req.headers.cookie);
    if(!session&&!basic){
      if(req.method==='GET'&&readRoutes.test(path)&&!req.headers.rsc)return showLogin(target);
      return fail(401,'MeshiMatch is invite-only.');
    }
    if(!path.startsWith('/')||path.startsWith('//')||path.includes('\\')||path.split('/').some(p=>p==='.'||p==='..')||!allowed(req.method,path))
      return fail(404,'Not available in this preview.');
    const write=req.method==='POST'||req.method==='PATCH';
    if(write&&req.headers.origin!==origin)return fail(403,'Open the preview link before submitting.');
    if(write&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return fail(415,'JSON required.');
    if(write&&(!/^\d+$/.test(req.headers['content-length']??'')||Number(req.headers['content-length'])>30_000))
      return fail(413,'Request too large.');
    const headers={host:publicUrl.host,'x-forwarded-host':publicUrl.host,'x-forwarded-proto':publicUrl.protocol.slice(0,-1),
      'x-forwarded-port':publicUrl.port||(publicUrl.protocol==='https:'?'443':'80')};
    for(const name of ['accept','accept-language','content-type','content-length','origin','rsc','next-router-state-tree','next-router-prefetch','next-url'])
      if(req.headers[name]!==undefined)headers[name]=req.headers[name];
    const upstream=request({hostname:'127.0.0.1',port:upstreamPort,path:target,method:req.method,headers,timeout:10_000},reply=>{
      const upstreamHeaders={...reply.headers,'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
      delete upstreamHeaders['cache-control'];
      delete upstreamHeaders['set-cookie'];
      if(basic&&!session&&req.method==='GET'&&readRoutes.test(path)&&!req.headers.rsc)
        upstreamHeaders['Set-Cookie']=sessionCookie();
      res.writeHead(reply.statusCode??502,upstreamHeaders);
      reply.pipe(res);
    });
    upstream.on('timeout',()=>upstream.destroy());
    upstream.on('error',()=>{if(!res.headersSent)fail(502,'The preview is starting or unavailable.');else res.destroy();});
    req.on('aborted',()=>upstream.destroy());
    req.pipe(upstream);
  });
}
