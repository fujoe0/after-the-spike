export const HOUR=3600;
export const SOL='So11111111111111111111111111111111111111112';
export const SOL_POOL='Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE';
export const JUP='JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
export const WINDOWS=[24,48,72];
export const VERSION='2.1.0';
export class ReplayError extends Error {constructor(message,status=400){super(message);this.status=status;}}
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function isMint(s){if(typeof s!=='string'||s.length<32||s.length>44)return false;let n=0n;for(const c of s){const i=alphabet.indexOf(c);if(i<0)return false;n=n*58n+BigInt(i);}let bytes=0;while(n>0n){bytes++;n>>=8n;}return bytes+(s.match(/^1*/)?.[0].length||0)===32;}
export function periodFor(hours,end,now=Date.now()){
  hours=Number(hours);if(!WINDOWS.includes(hours))throw new ReplayError('Choose a 24, 48 or 72 hour window.');
  const latest=Math.floor(now/1000/HOUR)*HOUR;
  const raw=end==null||end===''?latest:Number(end);if(!Number.isSafeInteger(raw)||raw<=0||raw>latest)throw new ReplayError('Choose an end time at or before the latest completed UTC hour.');
  const e=Math.floor(raw/HOUR)*HOUR;return {start:e-hours*HOUR,end:e,intervalSeconds:HOUR,hours};
}
const pos=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const nonneg=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const ratio=(a,b)=>pos(a)&&pos(b)?100*(a/b-1):null;
export function normalizeCandles(rows,p){
  if(!Array.isArray(rows))throw new ReplayError('The provider returned an unexpected candle response.',502);
  const map=new Map(),conflicts=new Set();
  for(const r of rows){if(!Array.isArray(r)||r.length<6)continue;const [t,o,h,l,c,v]=r;
    if(!Number.isInteger(t)||t%HOUR||t<p.start||t>=p.end||!pos(o)||!pos(h)||!pos(l)||!pos(c)||h<Math.max(o,c,l)||l>Math.min(o,c,h))continue;
    const row={t,o,h,l,c,v:nonneg(v)?v:null};if(map.has(t)&&JSON.stringify(map.get(t))!==JSON.stringify(row))conflicts.add(t);else map.set(t,row);
  }
  for(const t of conflicts)map.delete(t);return Array.from({length:p.hours},(_,i)=>map.get(p.start+i*HOUR)||null);
}
export function selectPool(response,mint){
  const included=new Map((response.included||[]).map(x=>[x.id,x.attributes||{}]));
  const tokenId='solana_'+mint;
  const options=(Array.isArray(response.data)?response.data:[]).slice(0,20).flatMap(x=>{
    const a=x.attributes||{},r=x.relationships||{};const base=r.base_token?.data?.id,quote=r.quote_token?.data?.id;
    const side=base===tokenId?'base':quote===tokenId?'quote':null;const reserve=a.reserve_in_usd==null?NaN:Number(a.reserve_in_usd);
    if(!side||!isMint(a.address)||!Number.isFinite(reserve)||reserve<0)return [];
    return [{address:a.address,name:String(a.name||'Selected pool').slice(0,100),dex:String(included.get(r.dex?.data?.id)?.name||r.dex?.data?.id||'Unknown DEX').slice(0,80),side,reserve}];
  }).sort((a,b)=>b.reserve-a.reserve||a.address.localeCompare(b.address));
  if(!options.length)throw new ReplayError('No supported Solana pool was found for this mint.',404);
  const a=included.get(tokenId)||{};return {pool:options[0],token:{address:mint,name:String(a.name||mint.slice(0,8)).slice(0,80),symbol:String(a.symbol||mint.slice(0,6)).slice(0,18)}};
}
const coverage=(rows)=>({observed:rows.filter(Boolean).length,expected:rows.length});
const sumVolume=rows=>rows.every(r=>r&&nonneg(r.v))?rows.reduce((s,r)=>s+r.v,0):null;
const fmt=n=>n==null?'Unavailable':`${n>0?'+':''}${n.toFixed(2)}%`;
const usd=n=>n==null?'Unavailable':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
export function analyze({token,pool,benchmarkPool,period,tokenRows,solRows,fetchedAt,evidence=[],illustrative=false,benchmarkWarning=null}){
  const a=normalizeCandles(tokenRows,period),b=normalizeCandles(solRows,period);
  const ac=coverage(a),bc=coverage(b);const p0=a[0]?.o??null,p1=a.at(-1)?.c??null,s0=b[0]?.o??null,s1=b.at(-1)?.c??null;
  let peak=null;for(const r of a){if(r&&(!peak||r.c>peak.c))peak=r;}
  const half=period.hours/2, firstRows=a.slice(0,half), secondRows=a.slice(half);
  const first=sumVolume(firstRows),second=sumVolume(secondRows);
  const volumeCoverage={first:{observed:firstRows.filter(r=>r&&nonneg(r.v)).length,expected:half},second:{observed:secondRows.filter(r=>r&&nonneg(r.v)).length,expected:half}};
  const missingVolume=period.hours-volumeCoverage.first.observed-volumeCoverage.second.observed;
  const volumeReason=missingVolume?`${missingVolume} hourly volume ${missingVolume===1?'observation is':'observations are'} missing.`:first===0?'First-half volume is zero.':null;
  const ret=ratio(p1,p0),solRet=ratio(s1,s0),peakRet=ratio(peak?.c,p0),fromPeak=ratio(p1,peak?.c);
  const relative=ret!=null&&solRet!=null?ratio(p1/p0,s1/s0):null;
  const volumeChange=first!=null&&first>0&&second!=null?100*(second/first-1):null;
  const points=[{timestamp:period.start,price:p0,benchmarkPrice:s0,volume:null,tokenIndex:p0?100:null,solIndex:s0?100:null},...a.map((r,i)=>({timestamp:period.start+(i+1)*HOUR,price:r?.c??null,benchmarkPrice:b[i]?.c??null,volume:r?.v??null,tokenIndex:r&&p0?100*r.c/p0:null,solIndex:b[i]&&s0?100*b[i].c/s0:null}))];
  const metrics={returnPct:ret,peakReturnPct:peakRet,fromHighestClosePct:fromPeak,solReturnPct:solRet,relativeReturnPct:relative,volumeBeforeUsd:first,volumeAfterUsd:second,volumeChangePct:volumeChange,peakTimestamp:peak?peak.t+HOUR:null};
  const claims=[
    {label:'USD price change',value:ret,text:ret==null?'A starting open or final close is missing.':`${token.symbol} changed ${fmt(ret)} in USD over the selected window.`,formula:'100 × (final close / starting open − 1)',inputs:{startingOpen:p0,finalClose:p1}},
    {label:'Relative to SOL',value:relative,text:relative==null?'Matching starting and ending prices are unavailable.':`The value of ${token.symbol} measured in SOL changed ${fmt(relative)} over the same window.`,formula:'100 × ((token final / token start) / (SOL final / SOL start) − 1)',inputs:{tokenStart:p0,tokenEnd:p1,solStart:s0,solEnd:s1}},
    {label:'End versus highest close',value:fromPeak,text:fromPeak==null?'A final close or observed peak is missing.':`The final price was ${Math.abs(fromPeak).toFixed(2)}% ${fromPeak<0?'below':fromPeak>0?'above':'from'} the highest observed hourly close.`,formula:'100 × (final close / highest observed hourly close − 1)',inputs:{highestClose:peak?.c??null,closeTime:peak?new Date((peak.t+HOUR)*1000).toISOString():null,finalClose:p1}},
    {label:'Trading volume change',value:volumeChange,text:volumeChange==null?`${volumeReason||'Volume data is incomplete.'} A percentage comparison requires both complete halves and nonzero first-half volume.`:`Reported volume was ${usd(first)} in the first half and ${usd(second)} in the second (${fmt(volumeChange)}).`,formula:'100 × (second-half volume / first-half volume − 1)',inputs:{firstHalfUsd:first,secondHalfUsd:second,hoursPerHalf:half,firstHalfHoursObserved:volumeCoverage.first.observed,secondHalfHoursObserved:volumeCoverage.second.observed}}
  ];
  const move=n=>n===0?'unchanged':`${n>0?'up':'down'} ${Math.abs(n).toFixed(2)}%`;
  const verb=n=>n===0?'was unchanged':`${n>0?'rose':'fell'} ${Math.abs(n).toFixed(2)}%`;
  const summary=ret==null?'A starting or ending price is missing; the full-window return cannot be calculated.':ret>0&&relative!=null&&relative<0?`${token.symbol} rose ${ret.toFixed(2)}% in ${period.hours} hours but underperformed SOL.${volumeChange!=null&&volumeChange<=-20?` Reported volume was ${Math.abs(volumeChange).toFixed(2)}% lower in the second half.`:''}`:peakRet!=null&&peakRet>0&&peakRet-ret>=2?`${token.symbol} was up ${peakRet.toFixed(2)}% at its highest hourly close, then finished the ${period.hours}-hour window ${move(ret)}.`:`${token.symbol} ${verb(ret)} in USD over ${period.hours} hours.${solRet==null?'':` SOL ${verb(solRet)}.`}`;
  return {version:VERSION,illustrative,token,pool,benchmarkPool,period,fetchedAt,coverage:{token:ac,sol:bc,volume:volumeCoverage},volumeReason,metrics,points,claims,summary,evidence,notes:[illustrative?'Synthetic example; no market observations are used.':'The selected pool is fixed for the replay; selection uses current reported reserves among up to 20 results.', 'Prices are in USD; indexed series start at 100 only when the starting open exists. Missing intervals are not filled.', 'The highest observed hourly close is not an intrahour high or maximum drawdown.', 'Volume compares equal halves, not periods before and after the peak. It measures activity, not net inflow.', ...(benchmarkWarning?[benchmarkWarning]:[]), ...(ac.observed<ac.expected||bc.observed<bc.expected?['Incomplete coverage: observed closes may miss a higher or lower price.']:[])]};
}
export function sampleReplay(){
  const period=periodFor(24,1767225600,Date.UTC(2026,0,2));
  const closes=[1.02,1.04,1.01,1.08,1.12,1.19,1.29,1.24,1.21,1.16,1.13,1.17,1.12,1.09,1.08,1.11,1.05,1.03,1.04,1.01,.99,1.02,.98,1.01];
  const rows=closes.map((c,i)=>{const o=i?closes[i-1]:1;return [period.start+i*HOUR,o,Math.max(o,c)*1.01,Math.min(o,c)*.99,c,2000+(i<12?9000:2500)+i*130];});
  const sol=closes.map((_,i)=>{const o=100+i*.15,c=100+(i+1)*.15;return [period.start+i*HOUR,o,c*1.001,o*.999,c,50000];});
  return analyze({token:{name:'Illustrative token',symbol:'SAMPLE',address:null},pool:{name:'Synthetic example',address:null,dex:'None'},benchmarkPool:{name:'Illustrative SOL',address:null},period,tokenRows:rows,solRows:sol,fetchedAt:null,illustrative:true});
}
