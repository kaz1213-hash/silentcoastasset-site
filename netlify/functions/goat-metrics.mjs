import { getStore } from '@netlify/blobs';

// One immutable event per key. No shared value to increment or overwrite.
const keyPattern = /^(?:(?:first|again|play|win|fall|timeout|salt)\/[1-7][xn]|visit\/0x)\/[0-9a-f]{32}$/;
const site = 'https://silentcoastasset.com';
const ignore = /bot\b|crawler|spider|headless|preview|facebookexternalhit|curl\//i;
const status = code => new Response(null,{status:code,headers:{'Cache-Control':'no-store'}});
const count = async store => {
  let total=0;
  for await (const page of store.list({prefix:'first/',paginate:true})) total+=page.blobs.length;
  return total;
};
export async function handle(req,store) {
  if(req.method==='GET'){
    return Response.json({players:await count(store)}, {headers:{
      'Cache-Control':'no-store','Netlify-CDN-Cache-Control':'public, max-age=30, stale-while-revalidate=30',
      'X-Robots-Tag':'noindex'
    }});
  }
  if(req.method!=='POST') return status(405);
  if(req.headers.get('origin')!==site || req.headers.get('x-goat')!=='1' ||
     ignore.test(req.headers.get('user-agent')||'') ||
     (req.headers.has('sec-fetch-site') && req.headers.get('sec-fetch-site')!=='same-origin')) return status(403);
  if(Number(req.headers.get('content-length'))>80) return status(413);
  const key=await req.text();
  if(!keyPattern.test(key)||key.length>50||/\s/.test(key)) return status(400);
  const [event,stage,id]=key.split('/');
  if(event==='salt' && stage[0]!=='4' || ['fall','timeout'].includes(event)&&stage[0]>'4') return status(400);
  // A single fixed health-check object, outside every analytics prefix.
  const probe=id==='0'.repeat(32);
  await store.set(probe?'health/write':key, '1', { onlyIfNew:true });
  if(event==='first') return Response.json({players:await count(store)},{headers:{'Cache-Control':'no-store'}});
  return status(204);
}
export default async function endpoint(req) {
  try {
    if(new URL(req.url).origin!==site) return status(403);
    const name='just-goat-v1';
    return await handle(req,getStore({name,consistency:'strong'}));
  }catch{return status(503)}
}
export const config = {
  path:'/api/just-goat',
  rateLimit:{windowLimit:90,windowSize:60,aggregateBy:['ip','domain']}
};
