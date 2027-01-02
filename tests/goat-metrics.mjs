import assert from 'node:assert/strict';
import {handle} from '../netlify/functions/goat-metrics.mjs';
import {report} from '../scripts/goat-report.mjs';
const origin='https://silentcoastasset.com',url=origin+'/api/just-goat',data=new Set();
const store={
 async set(k,value,opts){assert.ok(opts.onlyIfNew);data.add(k)},
 async *list({prefix,paginate}){
   assert.ok(paginate);
   for(const k of data)if(k.startsWith(prefix))yield {blobs:[{key:k}]}
 }
};
function send(body,o=origin){return handle(new Request(url,{method:'POST',body,headers:{'x-goat':'1',origin:o}}),store)}
const get=async()=> (await handle(new Request(url),store)).json();
const id=n=>n.toString(16).padStart(32,'0');
assert.equal((await send('first/1x/'+id(1),'https://example.org')).status,403);
assert.equal((await send('first/8x/'+id(1))).status,400);
assert.equal((await send('first/1x/'+id(0))).status,200);
assert.equal((await get()).players,0);
await Promise.all(Array.from({length:32},(_,i)=>send('first/1x/'+id(i%16+1))));
assert.equal((await get()).players,16);
for(const key of ['visit/0x/','fall/1x/','win/1x/','timeout/1x/','again/4n/','win/4n/','salt/4n/','play/7n/','win/7n/']){
 await send(key+id(key.startsWith('timeout')?2:1))
}
const result=report([...data].map(key=>({key})));
assert.deepEqual([result.players,result.plays,result.salt,result.repeat,result.visits,result.xPlays],[16,18,1,1,1,16]);
assert.deepEqual(result.races,{plays:17,wins:2,falls:1,timeouts:1});
assert.equal(result.puzzles.wins,1);
console.log('PASS count, concurrent duplicate delivery, preview isolation key, input validation, report');