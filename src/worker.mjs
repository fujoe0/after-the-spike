import { sampleReplay } from './replay.mjs';
import { chartPaths, displaySummary, priceChart, volumeChart } from './display-replay.mjs';

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Robots-Tag': 'noindex, nofollow',
};

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { ...securityHeaders, 'Cache-Control': 'no-store', ...headers },
  });
}

// Only the fixed synthetic example is retained between requests. Cache completed
// images, never a stream or promise attached to another request's I/O lifetime.
let sample, summary, priceImage, volumeImage;

async function sampleResponse(pathname, request, env) {
  const key = request.headers.get('CF-Connecting-IP') || 'unknown';
  const { success } = await env.SAMPLE_RATE_LIMITER.limit({ key });
  if (!success) {
    return json({ error: 'Request limit reached. Try again in a minute.' }, 429, { 'Retry-After': '60' });
  }
  sample ??= sampleReplay();
  if (pathname === '/api/sample') {
    summary ??= displaySummary(sample);
    return json(summary);
  }
  let image;
  if (pathname === chartPaths.price) {
    priceImage ??= await priceChart(sample.points);
    image = priceImage;
  } else {
    volumeImage ??= await volumeChart(sample.points);
    image = volumeImage;
  }
  return new Response(image, {
    headers: { ...securityHeaders, 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' },
  });
}
export default {
  async fetch(request, env) {
    try {
      const { pathname } = new URL(request.url);
      if (pathname.startsWith('/api/')) {
        if (request.method !== 'GET') {
          return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
        }
        switch (pathname) {
          case '/api/config':
            return json({ live: false, rawExports: false });
          case '/api/sample':
          case chartPaths.price:
          case chartPaths.volume:
            return await sampleResponse(pathname, request, env);
          case '/api/connection':
          case '/api/replay':
            return json({ error: 'This preview uses illustrative data only. Explore the illustrative replay.' }, 503);
          default:
            return json({ error: 'Not found.' }, 404);
        }
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, HEAD' });
      }
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
      return new Response(asset.body, { status: asset.status, headers });
    } catch {
      return json({ error: 'An unexpected server error occurred.' }, 500);
    }
  },
};
