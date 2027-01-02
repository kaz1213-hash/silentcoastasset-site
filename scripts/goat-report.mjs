// Run locally with the output of netlify blobs:list just-goat-v1 --json.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function report(blobs){
 const keys=new Set(blobs.map(b=>b.key));
 const names=['谷越え','十八段の崖','絶壁渡り','塩のダム','塩の迷宮','止まれへん氷河','メェ惑なふたり'];
 const stages=names.map((name,i)=>({name,id:i+1,plays:0,wins:0,falls:0,timeouts:0}));
 let players=0,repeat=0,visits=0,xPlays=0,salt=0;
 for(const k of keys){
   const [kind,src,id]=k.split('/');
   if(kind==='visit'){visits++;continue}
   if(!['first','again','play'].includes(kind))continue;
   const s=stages[Number(src[0])-1], suffix='/'+src+'/'+id;
   players+=Number(kind==='first'); repeat+=Number(kind==='again');
   xPlays+=Number(src[1]==='x');s.plays++;
   if(keys.has('win'+suffix)){s.wins++;if(s.id===4&&keys.has('salt'+suffix))salt++}
   if(keys.has('fall'+suffix))s.falls++;
   if(keys.has('timeout'+suffix))s.timeouts++;
 }
 const sum=rows=>rows.reduce((out,s)=>{for(const k in out)out[k]+=s[k];return out},{plays:0,wins:0,falls:0,timeouts:0});
 return {players,repeat,visits,xPlays,salt,saltWins:stages[3].wins,plays:sum(stages).plays,
 races:sum(stages.slice(0,4)),puzzles:sum(stages.slice(4)),stages:stages.sort((a,b)=>b.plays-a.plays)};
}
export function format(r){
 const rate=(v,n)=>n?(100*v/n).toFixed(1)+'%':'—';
 const line=s=>s.plays+' 回　'+(s.id>4?'クリア ':'完走 ')+s.wins+' 回 ('+rate(s.wins,s.plays)+')'+(s.id>4?'':'　転落あり '+s.falls+' 回 ('+rate(s.falls,s.plays)+')　時間切れ '+s.timeouts+' 回');
 return ['JUST GOAT.  /  累計　'+new Date().toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' JST',
 '山羊になった人　'+r.players+' 人　　プレイ　'+r.plays+' 回',
 'リピーター　'+r.repeat+' 人 ('+rate(r.repeat,r.players)+')',
 'Xからの訪問　'+r.visits+' 回　　そのページで開始　'+r.xPlays+' 回',
 '塩を舐めた人　'+r.salt+' 人　　成功　'+r.saltWins+' 回',
 'レース　'+line(r.races),'パズル　'+line({...r.puzzles,id:5}),'',
 'プレイ数順',...r.stages.map(s=>s.name+'　'+line(s)), '',
 '人数はブラウザ単位の推定。前の開始から30分以上空いた再プレイを再訪とし、各ブラウザで1回だけ数えます。',
 '率の分母は途中離脱を含む開始数。1回でも落ちたレースは、完走しても転落ありに含めます。',
 'パズルは最初の有効な一手で開始。Xは参照元または src=x / utm_source=x で識別できたページのみ。',
 '計測オフ、保存制限、通信失敗で誤差が生じます。集計開始前のプレイは含みません。'].join('\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {blobs}=JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''));
 if(!Array.isArray(blobs))throw Error('No blob list');
 console.log(format(report(blobs)));
}