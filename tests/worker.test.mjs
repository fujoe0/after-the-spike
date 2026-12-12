import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import worker from '../src/worker.mjs';
import { sampleReplay } from '../src/replay.mjs';

const request = (path, options) => new Request('https://preview.example' + path, options);

test('live replay needs both configuration and its quota bindings', async () => {
  const env = { COINGECKO_API_KEY: 'unused', ALLOW_PUBLIC_LIVE: 'true', ENABLE_RAW_EXPORTS: 'true' };
  const config = await worker.fetch(request('/api/config'), env);
  assert.equal(config.status, 200);
  assert.equal(config.headers.get('Cache-Control'), 'no-store');
  const settings = await config.json();
  assert.equal(settings.live, false);
  assert.equal(settings.rawExports, false);
  assert.equal(settings.mode, 'illustrative');
  assert.deepEqual(settings.windows, [24, 48, 72]);
  for (const path of ['/api/connection', '/api/replay', '/api/replay?export=csv']) {
    assert.equal((await worker.fetch(request(path), env)).status, 503);
  }
});

test('sample exposes only display fields derived from the existing synthetic replay', async () => {
  const req = request('/api/sample', { headers: { 'CF-Connecting-IP': '192.0.2.1' } });
  const env = { SAMPLE_RATE_LIMITER: { limit: async ({ key }) => {
    assert.equal(key, '192.0.2.1');
    return { success: true };
  } } };
  const response = await worker.fetch(req, env);
  assert.equal(response.status, 200);
  const data = await response.json();
  const source = sampleReplay();
  assert.equal(data.illustrative, true);
  assert.deepEqual(Object.keys(data).sort(), [
    'benchmarkPool', 'claims', 'coverage', 'evidence', 'expiresAt', 'fetchedAt', 'illustrative', 'images', 'metrics', 'notes', 'period', 'pool',
    'priceScale', 'summary', 'token', 'version', 'volumeReason',
  ]);
  assert.deepEqual(data.coverage, source.coverage);
  assert.equal(data.summary, source.summary);
  assert.deepEqual(data.claims, source.claims.map(({ label, value, text, formula, inputs }) => (
    { label, value: Number(value.toFixed(2)), text, formula, inputs }
  )));
  assert.deepEqual(data.period, { start: source.period.start, end: source.period.end, hours: source.period.hours });
  assert.deepEqual(data.token, { symbol: source.token.symbol, name: source.token.name, address: null });
  assert.deepEqual(data.pool, { name: source.pool.name, dex: source.pool.dex, address: null, side: null, url: null });
  assert.deepEqual(data.evidence, []);
  assert.equal(data.fetchedAt, null);
  assert.equal(data.expiresAt, null);
  assert.deepEqual(data.metrics, {
    volumeBeforeUsd: source.metrics.volumeBeforeUsd, volumeAfterUsd: source.metrics.volumeAfterUsd,
  });
  assert.deepEqual(data.images, { price: '/api/sample/price.png', volume: '/api/sample/volume.png' });
  assert.deepEqual(Object.keys(data.priceScale).sort(), ['max', 'min']);
});

test('charts contain rendered pixels only, including when raw export or frame parameters are supplied', async () => {
  const env = { SAMPLE_RATE_LIMITER: { limit: async () => ({ success: true }) } };
  const get = path => worker.fetch(request(path), env);
  for (const [name, height] of [['price', 360], ['volume', 160]]) {
    const path = '/api/sample/' + name + '.png';
    const res = await get(path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Type'), 'image/png');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    const chunks = [];
    let pixels;
    for (let offset = 8; offset < bytes.length;) {
      const size = bytes.readUInt32BE(offset);
      const type = bytes.toString('ascii', offset + 4, offset + 8);
      const data = bytes.subarray(offset + 8, offset + 8 + size);
      chunks.push(type);
      if (type === 'IHDR') {
        assert.equal(data.readUInt32BE(0), 1000);
        assert.equal(data.readUInt32BE(4), height);
        assert.equal(data[9], 3);
      }
      if (type === 'IDAT') pixels = inflateSync(data);
      offset += size + 12;
    }
    assert.deepEqual(chunks, ['IHDR', 'PLTE', 'IDAT', 'IEND']);
    assert.equal(pixels.length, 1001 * height);
    assert.ok(pixels.includes(3), 'chart has plotted the token');
    assert.ok(pixels.includes(name === 'price' ? 4 : 5), 'chart has both series or halves');
    const query = await get(path + '?raw=1&format=json&hour=1');
    assert.deepEqual(Buffer.from(await query.arrayBuffer()), bytes);
  }
  const summary = await get('/api/sample?format=csv&raw=true');
  assert.equal('points' in await summary.json(), false);
  for (const path of ['/api/sample.csv', '/api/sample.json', '/api/sample/data', '/api/export']) {
    assert.equal((await get(path)).status, 404);
  }
});

test('the rate limiter applies to summaries and to each chart, including cached images', async () => {
  const env = { SAMPLE_RATE_LIMITER: { limit: async () => ({ success: false }) } };
  for (const path of ['/api/sample', '/api/sample/price.png', '/api/sample/volume.png']) {
    const limited = await worker.fetch(request(path), env);
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('Retry-After'), '60');
  }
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
