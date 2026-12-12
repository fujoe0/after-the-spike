import { sampleReplay, ReplayError, WINDOWS, VERSION } from './replay.mjs';
import { chartPaths, displaySummary, priceChart, volumeChart } from './display-replay.mjs';
import { configured, requireLive, securityHeaders, json, imageResponse, errorResponse } from './http.mjs';
import { replayArguments, LIMITS } from './replay-gateway.mjs';

const assets = new Set(['/', '/index.html', '/style.css', '/app.js', '/lens.svg', '/policy.css',
  '/privacy', '/privacy.html', '/terms', '/terms.html', '/favicon.svg', '/robots.txt']);
let sample, summary, priceImage, volumeImage;

async function limit(request, binding, message) {
  if (!binding?.limit) throw new ReplayError('The replay service is not ready yet. Please try again shortly.', 503);
  const key = request.headers.get('CF-Connecting-IP') || 'unknown';
  const result = await binding.limit({ key });
  if (!result.success) throw new ReplayError(message, 429);
}

async function sampleResponse(pathname, request, env) {
  await limit(request, env.SAMPLE_RATE_LIMITER, 'Request limit reached. Try again in a minute.');
  sample ??= sampleReplay();
  if (pathname === '/api/sample') {
    summary ??= displaySummary(sample);
    return json(summary);
  }
  if (pathname === chartPaths.price) {
    priceImage ??= new Uint8Array(await (await priceChart(sample.points)).arrayBuffer());
    return imageResponse(priceImage, 300);
  }
  volumeImage ??= new Uint8Array(await (await volumeChart(sample.points)).arrayBuffer());
  return imageResponse(volumeImage, 300);
}

function gateway(env) {
  if (!env.REPLAY_GATEWAY?.idFromName || !env.REPLAY_GATEWAY?.get) {
    throw new ReplayError('Live replay is being connected. Explore the illustrative replay meanwhile.', 503);
  }
  return env.REPLAY_GATEWAY.get(env.REPLAY_GATEWAY.idFromName('global-provider-budget-v1'));
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const { pathname } = url;
      if (pathname.startsWith('/api/')) {
        if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
        if (pathname === '/api/config') {
          const live = configured(env) && Boolean(env.REPLAY_GATEWAY?.get && env.LIVE_RATE_LIMITER?.limit);
          return json({
            version: VERSION, live, rawExports: false, mode: live ? 'live' : 'illustrative',
            windows: WINDOWS, chartTtlSeconds: LIMITS.artifactTtlMs / 1000,
            ...(live ? {} : { reason: 'Live replay is not connected yet. You can explore the illustrative replay.' }),
          });
        }
        if (pathname === '/api/sample' || Object.values(chartPaths).includes(pathname)) {
          return await sampleResponse(pathname, request, env);
        }
        if (pathname === '/api/connection' || pathname === '/api/replay') {
          requireLive(env);
          const liveGateway = gateway(env);
          if (pathname === '/api/replay') replayArguments(url);
          await limit(request, env.LIVE_RATE_LIMITER, 'You have reached the replay request limit. Try again in a minute.');
          return await liveGateway.fetch(new Request(url.href, { method: 'GET' }));
        }
        if (/^\/api\/live\/[a-f0-9-]{36}\/(price|volume)\.png$/.test(pathname)) {
          requireLive(env);
          await limit(request, env.SAMPLE_RATE_LIMITER, 'Chart request limit reached. Try again in a minute.');
          return await gateway(env).fetch(new Request(url.href, { method: 'GET' }));
        }
        return json({ error: 'Not found.' }, 404);
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, HEAD' });
      }
      if (!assets.has(pathname)) return json({ error: 'Not found.' }, 404);
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
      return new Response(asset.body, { status: asset.status, headers });
    } catch (error) { return errorResponse(error); }
  },
};
