import { sampleReplay } from './replay.mjs';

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

let sample;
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
          case '/api/sample': {
            const key = request.headers.get('CF-Connecting-IP') || 'unknown';
            const { success } = await env.SAMPLE_RATE_LIMITER.limit({ key });
            if (!success) {
              return json({ error: 'Request limit reached. Try again in a minute.' }, 429, { 'Retry-After': '60' });
            }
            sample ??= sampleReplay();
            return json(sample);
          }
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
