import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createClient} from './src/coingecko.mjs';
import {sampleReplay,ReplayError,isMint,periodFor} from './src/replay.mjs';
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||3000);
const local=['127.0.0.1','localhost','::1'].includes(host);
const key=process.env.COINGECKO_API_KEY||'';
const live=Boolean(key)&&(local||process.env.ALLOW_PUBLIC_LIVE==='true');
const raw=local&&process.env.ENABLE_RAW_EXPORTS==='true';
const client=createClient(live?key:'');
const files={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8']};
const cache=new Map(),pending=new Map(),limits=new Map();let globalTimes=[];
function rate(ip){const now=Date.now(),cut=now-60000;globalTimes=globalTimes.filter(t=>t>cut);for(const [k,v] of limits){if(v.at(-1)<=cut)limits.delete(k);}const times=(limits.get(ip)||[]).filter(t=>t>cut);if(times.length>=4||globalTimes.length>=12)throw new ReplayError('Request limit reached. Try again in a minute.',429);times.push(now);limits.set(ip,times);globalTimes.push(now);}
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try{if(req.method!=='GET')return json(res,405,{error:'Method not allowed.'});const u=new URL(req.url,'http://localhost');
    if(u.pathname==='/api/config')return json(res,200,{live,rawExports:raw});
    if(u.pathname==='/api/sample')return json(res,200,sampleReplay());
    if(u.pathname==='/api/connection'){if(!live)throw new ReplayError('Live data is not enabled on this server.',503);rate(req.socket.remoteAddress);return json(res,200,await client.connection());}
    if(u.pathname==='/api/replay'){
      if(!live)throw new ReplayError('Live data is not enabled. Use the illustrative replay or configure the server.',503);
      const mint=u.searchParams.get('mint'),hours=u.searchParams.get('hours'),end=u.searchParams.get('end');if(!isMint(mint))throw new ReplayError('Enter a valid Solana mint address.');const p=periodFor(hours,end),id=`${mint}:${p.hours}:${p.end}`;
      for(const [k,v] of cache)if(Date.now()-v.time>=60000)cache.delete(k);const hit=cache.get(id);if(hit&&Date.now()-hit.time<60000)return json(res,200,hit.data);
      rate(req.socket.remoteAddress);if(!pending.has(id)){if(pending.size>=6)throw new ReplayError('The server is busy. Try again shortly.',503);pending.set(id,client.replay(mint,p.hours,p.end).then(data=>{cache.set(id,{time:Date.now(),data});while(cache.size>24)cache.delete(cache.keys().next().value);return data;}).finally(()=>pending.delete(id)));}
      return json(res,200,await pending.get(id));
    }
    if(files[u.pathname]){const [file,type]=files[u.pathname];res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});return res.end(await readFile(fileURLToPath(new URL('./public/'+file,import.meta.url))));}
    return json(res,404,{error:'Not found.'});
  }catch(e){if(!res.headersSent)json(res,e instanceof ReplayError?e.status:500,{error:e instanceof ReplayError?e.message:'An unexpected server error occurred.'});else res.end();}
});
server.listen(port,host,()=>console.log(`After the Spike listening at http://${host}:${port} — ${live?'live data enabled':'illustrative mode'}`));
