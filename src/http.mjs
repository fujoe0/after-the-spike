import { ReplayError } from './replay.mjs';

export const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Robots-Tag': 'noindex, nofollow',
};

export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { ...securityHeaders, 'Cache-Control': 'no-store', ...headers },
  });
}

export function errorResponse(error) {
  const known = error instanceof ReplayError;
  const status = known ? error.status : 500;
  return json({ error: known ? error.message : 'An unexpected server error occurred. Please try again.' }, status,
    status === 429 ? { 'Retry-After': String(error.retryAfter || 60) } : {});
}

export function configured(env) {
  return typeof env.COINGECKO_API_KEY === 'string' && Boolean(env.COINGECKO_API_KEY.trim())
    && env.ALLOW_PUBLIC_LIVE === 'true';
}

export function requireLive(env) {
  if (!configured(env)) {
    throw new ReplayError('Live replay is not connected yet. You can explore the illustrative replay.', 503);
  }
}

export function imageResponse(bytes, maxAge = 0) {
  return new Response(bytes, {
    headers: {
      ...securityHeaders,
      'Content-Type': 'image/png',
      'Cache-Control': maxAge ? `private, max-age=${maxAge}` : 'no-store',
    },
  });
}
