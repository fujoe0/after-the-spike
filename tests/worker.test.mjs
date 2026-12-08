import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/worker.mjs';
import { sampleReplay } from '../src/replay.mjs';

const request = (path, options) => new Request('https://preview.example' + path, options);

test('preview stays illustrative even if live settings are present', async () => {
  const env = { COINGECKO_API_KEY: 'unused', ALLOW_PUBLIC_LIVE: 'true', ENABLE_RAW_EXPORTS: 'true' };
  const config = await worker.fetch(request('/api/config'), env);
  assert.equal(config.status, 200);
  assert.equal(config.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await config.json(), { live: false, rawExports: false });
  for (const path of ['/api/connection', '/api/replay', '/api/replay?export=csv']) {
    assert.equal((await worker.fetch(request(path), env)).status, 503);
  }
});

test('sample uses the existing synthetic replay and respects the rate limiter', async () => {
  const req = request('/api/sample', { headers: { 'CF-Connecting-IP': '192.0.2.1' } });
  const env = { SAMPLE_RATE_LIMITER: { limit: async ({ key }) => {
    assert.equal(key, '192.0.2.1');
    return { success: true };
  } } };
  const response = await worker.fetch(req, env);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.illustrative, true);
  assert.deepEqual(data, JSON.parse(JSON.stringify(sampleReplay())));
  env.SAMPLE_RATE_LIMITER.limit = async () => ({ success: false });
  const limited = await worker.fetch(req, env);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
});

test('only asset paths reach the static binding, with security headers applied', async () => {
  const env = { ASSETS: { fetch: async (req) => {
    assert.equal(new URL(req.url).pathname, '/');
    return new Response('preview', { headers: { 'Content-Type': 'text/html' } });
  } } };
  const asset = await worker.fetch(request('/'), env);
  assert.equal(await asset.text(), 'preview');
  assert.match(asset.headers.get('Content-Security-Policy'), /connect-src 'self'/);
  assert.equal(asset.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.equal((await worker.fetch(request('/api/missing'), env)).status, 404);
  assert.equal((await worker.fetch(request('/api/sample', { method: 'POST' }), env)).status, 405);
});
