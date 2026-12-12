import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import { ReplayGatewayCore, LIMITS } from '../src/replay-gateway.mjs';
import { JUP, SOL, SOL_POOL, HOUR } from '../src/replay.mjs';

const POOL = 'C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg';
const NOW = Date.UTC(2026, 11, 10, 12);
const END = NOW / 1000;
const req = path => new Request('https://app.example' + path, { headers: { 'CF-Connecting-IP': '192.0.2.8' } });
const pathFor = (hours = 24, end = END) => `/api/replay?mint=${JUP}&hours=${hours}&end=${end}`;

function storage() {
  const map = new Map();
  let queue = Promise.resolve();
  const transaction = { get: async key => structuredClone(map.get(key)), put: async (key, value) => map.set(key, structuredClone(value)) };
  return {
    map,
    transaction(fn) {
      const work = queue.then(() => fn(transaction));
      queue = work.catch(() => {});
      return work;
    },
  };
}

function provider({ missingHour = false, benchmarkFails = false, empty = false, waitForPool } = {}) {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: url.href, options });
    assert.equal(url.origin, 'https://pro-api.coingecko.com');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers['x-cg-pro-api-key'], 'TEST_ONLY_NOT_REAL');
    if (url.pathname.endsWith('/simple/price')) return Response.json({ solana: { usd: 100 } });
    if (url.pathname.includes('/tokens/')) {
      if (waitForPool) await waitForPool;
      return Response.json({
        data: [{ attributes: { address: POOL, name: 'TEST / SOL', reserve_in_usd: '1000' },
          relationships: { base_token: { data: { id: 'solana_' + JUP } }, quote_token: { data: { id: 'solana_' + SOL } }, dex: { data: { id: 'raydium' } } } }],
        included: [{ id: 'solana_' + JUP, attributes: { name: 'Synthetic test token', symbol: 'TEST' } }, { id: 'raydium', attributes: { name: 'Raydium' } }],
      });
    }
    const benchmark = url.pathname.includes(SOL_POOL);
    if (benchmark && benchmarkFails) return new Response(null, { status: 503 });
    const hours = Number(url.searchParams.get('limit')) - 2;
    const end = Number(url.searchParams.get('before_timestamp')) + 1;
    let rows = Array.from({ length: hours }, (_, i) => {
      const open = (benchmark ? 100 : 1) * (1 + i / hours * .2);
      const close = (benchmark ? 100 : 1) * (1 + (i + 1) / hours * .2);
      return [end - hours * HOUR + i * HOUR, open, close, open, close, i < hours / 2 ? 100 : 50];
    });
    if (!benchmark && missingHour) rows.splice(4, 1);
    if (!benchmark && empty) rows = [];
    return Response.json({ data: { attributes: { ohlcv_list: rows } }, meta: { base: { address: benchmark ? SOL : JUP } } });
  };
  return { calls, fetcher };
}

function setup({ fetcher, limits = LIMITS, state = storage(), now = () => NOW } = {}) {
  const mock = provider();
  const env = {
    COINGECKO_API_KEY: 'TEST_ONLY_NOT_REAL', ALLOW_PUBLIC_LIVE: 'true',
    LIVE_RATE_LIMITER: { limit: async () => ({ success: true }) },
    SAMPLE_RATE_LIMITER: { limit: async () => ({ success: true }) },
  };
  const core = new ReplayGatewayCore({ storage: state }, env, { fetcher: fetcher || mock.fetcher, limits, now });
  env.REPLAY_GATEWAY = {
    idFromName(name) { assert.equal(name, 'global-provider-budget-v1'); return name; },
    get() { return core; },
  };
  return { env, core, state, calls: mock.calls };
}

test('live config requires a key, explicit switch and quota infrastructure; no credential is exposed', async () => {
  const { env } = setup();
  const live = await (await worker.fetch(req('/api/config'), env)).json();
  assert.equal(live.live, true);
  assert.equal(live.rawExports, false);
  assert.ok(!JSON.stringify(live).includes('TEST_ONLY'));
  for (const changes of [{ COINGECKO_API_KEY: '' }, { ALLOW_PUBLIC_LIVE: 'false' }, { REPLAY_GATEWAY: undefined }, { LIVE_RATE_LIMITER: undefined }]) {
    const e = { ...env, ...changes };
    assert.equal((await (await worker.fetch(req('/api/config'), e)).json()).live, false);
    assert.equal((await worker.fetch(req(pathFor()), e)).status, 503);
  }
});

test('provider fetch is invoked without a gateway receiver for connection and replay requests', async () => {
  const upstream = provider();
  const { env } = setup({
    // Workerd's global fetch rejects unrelated receivers; Node fetch and arrow
    // mocks tolerate them, so enforce the runtime contract at this boundary.
    fetcher: async function (url, options) {
      assert.equal(this, undefined, 'provider fetch must not receive the gateway instance as this');
      return upstream.fetcher(url, options);
    },
  });
  const connection = await worker.fetch(req('/api/connection'), env);
  assert.equal(connection.status, 200);
  assert.equal((await connection.json()).connected, true);
  const replay = await worker.fetch(req(pathFor()), env);
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).illustrative, false);
  assert.equal(upstream.calls.length, 4);
});

test('actual Worker flow returns a sourced live summary and rendered charts, never raw rows or secrets', async () => {
  const { env, calls } = setup();
  const response = await worker.fetch(req(pathFor(72)), env);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.illustrative, false);
  assert.equal(data.token.address, JUP);
  assert.equal(data.pool.address, POOL);
  assert.equal(data.benchmarkPool.address, SOL_POOL);
  assert.equal(data.coverage.token.observed, 72);
  assert.equal(data.claims[0].value, 20);
  assert.equal(data.claims[3].value, -50);
  assert.equal(data.claims[0].inputs.startingOpen, 1);
  assert.equal(data.evidence.length, 3);
  assert.ok(data.evidence.every(e => new URL(e.endpoint).origin === 'https://pro-api.coingecko.com'));
  assert.match(data.fetchedAt, /^\d{4}-/);
  assert.equal(data.expiresAt, new Date(NOW + 600000).toISOString());
  assert.ok(!('points' in data));
  assert.ok(!JSON.stringify(data).includes('ohlcv_list'));
  assert.ok(!JSON.stringify(data).includes('TEST_ONLY_NOT_REAL'));
  for (const imagePath of Object.values(data.images)) {
    assert.match(imagePath, /^\/api\/live\/[a-f0-9-]{36}\/(price|volume)\.png$/);
    const image = await worker.fetch(req(imagePath), env);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('Content-Type'), 'image/png');
    assert.deepEqual([...new Uint8Array(await image.arrayBuffer()).slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  }
  assert.equal(calls.length, 3, 'chart requests do not call the provider again');
});

test('invalid replay arguments fail before quota reservation or provider requests', async () => {
  const { env, calls, state } = setup();
  for (const path of ['/api/replay?mint=invalid&hours=24', pathFor(25), pathFor(24, END + 10 * HOUR), pathFor() + '&raw=1', pathFor() + '&hours=72']) {
    assert.equal((await worker.fetch(req(path), env)).status, 400, path);
  }
  assert.equal(calls.length, 0);
  assert.equal(state.map.size, 0);
});

test('per-client throttle stops provider access and reports retry timing', async () => {
  const { env, calls } = setup();
  env.LIVE_RATE_LIMITER.limit = async () => ({ success: false });
  const response = await worker.fetch(req(pathFor()), env);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '60');
  assert.equal(calls.length, 0);
});

test('same-window concurrent requests and cached repeats share one provider fetch', async () => {
  const { core, calls } = setup();
  const responses = await Promise.all([core.fetch(req(pathFor())), core.fetch(req(pathFor())), core.fetch(req(pathFor()))]);
  const results = await Promise.all(responses.map(r => r.json()));
  assert.deepEqual(results[0].images, results[1].images);
  assert.deepEqual(results[1].images, results[2].images);
  assert.equal((await core.fetch(req(pathFor()))).status, 200);
  assert.equal(calls.length, 3);
});

test('charts expire with 410 and never refetch a market dataset through image requests', async () => {
  let now = NOW;
  const { core, calls } = setup({ now: () => now });
  const replay = await (await core.fetch(req(pathFor()))).json();
  now += LIMITS.artifactTtlMs + 1;
  const expired = await core.fetch(req(replay.images.price));
  assert.equal(expired.status, 410);
  assert.match((await expired.json()).error, /expired/);
  assert.equal(calls.length, 3);
});

test('global provider reservations survive object restart and reject concurrent budget overspend', async () => {
  const state = storage();
  const limits = { ...LIMITS, providerPerMinute: 2, providerPerDay: 10 };
  const a = setup({ state, limits }), b = setup({ state, limits });
  const results = await Promise.all([a.core.fetch(req('/api/connection')), b.core.fetch(req('/api/connection'))]);
  assert.deepEqual(results.map(r => r.status), [200, 200]);
  const restarted = setup({ state, limits });
  assert.equal((await restarted.core.fetch(req('/api/connection'))).status, 429);
  assert.equal(restarted.calls.length, 0);
  assert.equal(state.map.get('provider-budget').total, 2);
});

test('global daily limit survives minute boundaries and resets only after the UTC day changes', async () => {
  const state = storage();
  let now = NOW;
  const limits = { ...LIMITS, providerPerMinute: 10, providerPerDay: 1 };
  let item = setup({ state, limits, now: () => now });
  assert.equal((await item.core.fetch(req('/api/connection'))).status, 200);
  now += 60001;
  item = setup({ state, limits, now: () => now });
  const limited = await item.core.fetch(req('/api/connection'));
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('Retry-After')) > 60);
  now += 86400000;
  item = setup({ state, limits, now: () => now });
  assert.equal((await item.core.fetch(req('/api/connection'))).status, 200);
});

test('upstream authentication, malformed data, timeout and rate-limit failures stay useful and sanitized', async () => {
  for (const [fetcher, expected] of [
    [async () => new Response('internal provider body TEST_ONLY_NOT_REAL', { status: 401 }), 502],
    [async () => new Response('not json'), 502],
    [async () => { throw new Error('TEST_ONLY_NOT_REAL'); }, 502],
    [async () => new Response('', { status: 429 }), 429],
    [async () => Response.json(null), 502],
  ]) {
    const { core } = setup({ fetcher });
    const response = await core.fetch(req(pathFor()));
    assert.equal(response.status, expected);
    assert.ok(!(await response.text()).includes('TEST_ONLY_NOT_REAL'));
  }
});

test('missing token hours keep volume unavailable; benchmark failure preserves honestly labelled token data', async () => {
  for (const option of [{ missingHour: true }, { benchmarkFails: true }]) {
    const upstream = provider(option);
    const { core } = setup({ fetcher: upstream.fetcher });
    const response = await core.fetch(req(pathFor()));
    assert.equal(response.status, 200);
    const data = await response.json();
    if (option.missingHour) {
      assert.equal(data.coverage.token.observed, 23);
      assert.equal(data.claims[3].value, null);
      assert.match(data.volumeReason, /missing/);
    } else {
      assert.equal(data.coverage.sol.observed, 0);
      assert.equal(data.claims[1].value, null);
      assert.ok(data.notes.some(note => note.includes('benchmark unavailable')));
    }
  }
});

test('empty provider window gives a useful not-found response rather than an empty live report', async () => {
  const { core } = setup({ fetcher: provider({ empty: true }).fetcher });
  const response = await core.fetch(req(pathFor()));
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /No completed hourly observations/);
});

test('live concurrency cap fails before starting a fifth uncached replay', async () => {
  let release;
  const waitForPool = new Promise(resolve => { release = resolve; });
  const upstream = provider({ waitForPool });
  const { core } = setup({ fetcher: upstream.fetcher });
  const work = [24, 48, 72, 24].map((hours, i) => core.fetch(req(pathFor(hours, END - i * HOUR))));
  const fifth = await core.fetch(req(pathFor(24, END - 5 * HOUR)));
  assert.equal(fifth.status, 503);
  release();
  assert.ok((await Promise.all(work)).every(response => response.status === 200));
});

test('raw export paths and private source paths stay unavailable', async () => {
  const { env } = setup();
  env.ASSETS = { fetch: () => { throw new Error('Private path reached assets'); } };
  for (const path of ['/api/replay.csv', '/api/replay.json', '/api/export', '/src/coingecko.mjs', '/.env', '/wrangler.jsonc']) {
    assert.equal((await worker.fetch(req(path), env)).status, 404);
  }
});
