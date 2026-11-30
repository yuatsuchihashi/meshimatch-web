import { createHash, timingSafeEqual } from 'node:crypto';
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
export function createBetaGateway({accessCode,origin,upstreamPort}){
  const publicUrl=new URL(origin);
  if(!/^[a-zA-Z0-9_-]{20,90}$/.test(accessCode??''))throw Error('Set a random beta password of at least 20 characters');
  if(publicUrl.origin!==origin||
    !(publicUrl.protocol==='https:'||(publicUrl.protocol==='http:'&&publicUrl.hostname==='127.0.0.1')))
    throw Error('Beta must have an HTTPS origin, unless testing on this Mac');
  if(!Number.isInteger(upstreamPort)||upstreamPort<1024||upstreamPort>65535)throw Error('Invalid upstream port');
  const expected=hash('Basic '+Buffer.from('preview:'+accessCode).toString('base64'));

  return createServer({requestTimeout:15_000,headersTimeout:8_000},(req,res)=>{
    const fail=(status,body,extra={})=>{res.writeHead(status,{
      'Content-Type':'text/plain; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow',...extra,
    });res.end(body);};
    if(req.headers.host!==publicUrl.host)return fail(421,'This host is not configured.');
    if(!timingSafeEqual(hash(req.headers.authorization??''),expected))
      return fail(401,'MeshiMatch is invite-only.',{'WWW-Authenticate':'Basic realm="MeshiMatch private beta", charset="UTF-8"'});
    const target=req.url??'';
    const path=target.split('?')[0];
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
      res.writeHead(reply.statusCode??502,upstreamHeaders);
      reply.pipe(res);
    });
    upstream.on('timeout',()=>upstream.destroy());
    upstream.on('error',()=>{if(!res.headersSent)fail(502,'The preview is starting or unavailable.');else res.destroy();});
    req.on('aborted',()=>upstream.destroy());
    req.pipe(upstream);
  });
}
