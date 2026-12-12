import {ReplayError,isMint,periodFor,selectPool,analyze,SOL,SOL_POOL} from './replay.mjs';
const ORIGIN='https://pro-api.coingecko.com';
const PREFIX='/api/v3';
const network='/onchain/networks/solana';
export function createClient(key,fetcher=fetch){
  async function get(path,params={}){
    if(!key)throw new ReplayError('Live data is not configured on this server. Try the illustrative replay.',503);
    const url=new URL(PREFIX+path,ORIGIN);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
    if(url.origin!==ORIGIN||!url.pathname.startsWith(PREFIX+'/'))throw new ReplayError('Invalid provider endpoint.',500);
    let response;try{response=await fetcher(url,{headers:{'x-cg-pro-api-key':key,accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000)});}catch(error){if(error instanceof ReplayError)throw error;throw new ReplayError('CoinGecko did not respond. Try again shortly.',502);}
    if(response.status===429)throw new ReplayError('The data provider is rate limiting requests. Try again shortly.',429);
    if(response.status===401||response.status===403)throw new ReplayError('CoinGecko rejected the server connection. Check the API configuration and plan.',502);
    if(!response.ok)throw new ReplayError('CoinGecko could not supply this request.',502);
    let data;try{data=await response.json();}catch{throw new ReplayError('The data provider returned an invalid response.',502);}
    return {data,url:url.href,fetchedAt:new Date().toISOString()};
  }
  async function poolFor(mint){const r=await get(`${network}/tokens/${mint}/pools`,{include:'base_token,quote_token,dex',page:1});if(!r.data||!Array.isArray(r.data.data))throw new ReplayError('The provider returned an invalid pool response.',502);return {...selectPool(r.data,mint),receipt:{label:'Pool selection',endpoint:r.url,fetchedAt:r.fetchedAt}};}
  async function candles(pool,period,mint){const r=await get(`${network}/pools/${pool.address}/ohlcv/hour`,{aggregate:1,before_timestamp:period.end-1,limit:period.hours+2,currency:'usd',token:pool.side,include_empty_intervals:false});
    const meta=r.data?.meta?.[pool.side];if(meta?.address&&meta.address!==mint)throw new ReplayError('The candle response did not match the selected token.',502);
    const rows=r.data?.data?.attributes?.ohlcv_list;if(!Array.isArray(rows))throw new ReplayError('No usable historical response was returned.',502);
    return {rows,receipt:{label:'Hourly OHLCV',endpoint:r.url,fetchedAt:r.fetchedAt}};}
  return {async connection(){const r=await get('/simple/price',{ids:'solana',vs_currencies:'usd'});const price=r.data?.solana?.usd;if(typeof price!=='number'||!Number.isFinite(price)||price<=0)throw new ReplayError('The provider returned no usable SOL quote.',502);return {connected:true,solUsd:price,fetchedAt:r.fetchedAt};},
    async replay(mint,hours,end){if(!isMint(mint))throw new ReplayError('Enter a valid Solana mint address.');const period=periodFor(hours,end);
      const chosen=await poolFor(mint);const tokenData=await candles(chosen.pool,period,mint);const benchmark={address:SOL_POOL,name:'SOL / USDC',dex:'Orca',side:'base'};let solData=null,warning=null;
      try{solData=chosen.pool.address===benchmark.address&&mint===SOL?tokenData:await candles(benchmark,period,SOL);}catch{warning='SOL benchmark unavailable for this request; relative performance is not reported.';}
      const evidence=[chosen.receipt,{...tokenData.receipt,label:'Token hourly OHLCV'},...(solData?[{...solData.receipt,label:'SOL hourly OHLCV'}]:[])];
      const result=analyze({token:chosen.token,pool:chosen.pool,benchmarkPool:benchmark,period,tokenRows:tokenData.rows,solRows:solData?.rows??[],fetchedAt:new Date().toISOString(),evidence,benchmarkWarning:warning});
      if(!result.coverage.token.observed)throw new ReplayError('No completed hourly observations are available for this token and window. Try a more recent end time or a different token.',404);
      return result;
    }};
}
