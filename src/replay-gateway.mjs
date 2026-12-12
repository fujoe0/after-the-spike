import { createClient } from './coingecko.mjs';
import { isMint, periodFor, ReplayError } from './replay.mjs';
import { displaySummary, priceChart, volumeChart } from './display-replay.mjs';
import { errorResponse, imageResponse, json, requireLive } from './http.mjs';

export const LIMITS = Object.freeze({
  providerPerMinute: 60,
  providerPerDay: 10000,
  concurrentReplays: 4,
  requestCacheMs: 60000,
  artifactTtlMs: 600000,
  maxArtifacts: 64,
});

export function replayArguments(url, now = Date.now()) {
  const allowed = new Set(['mint', 'hours', 'end']);
  for (const key of url.searchParams.keys()) {
    if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) {
      throw new ReplayError('Use a token mint, a supported hour window and an optional UTC end time. Raw data exports are not available.');
    }
  }
  const mint = url.searchParams.get('mint');
  if (!isMint(mint)) throw new ReplayError('Enter a valid Solana mint address.');
  const period = periodFor(url.searchParams.get('hours') || 24, url.searchParams.get('end'), now);
  return { mint, period, key: `${mint}:${period.hours}:${period.end}` };
}

// One object is addressed by a fixed name. Only small quota counters are persisted.
// Provider observations live only while calculating; summaries and rendered images
// are held briefly in memory and are never a downloadable candle dataset.
export class ReplayGatewayCore {
  constructor(ctx, env, { fetcher = fetch, now = () => Date.now(), limits = LIMITS } = {}) {
    this.ctx = ctx;
    this.env = env;
    this.now = now;
    this.limits = limits;
    this.pending = new Map();
    this.artifacts = new Map();
    this.cached = new Map();
    this.connectionCache = null;
    this.connectionPending = null;
    this.client = createClient(env.COINGECKO_API_KEY || '', async (url, options) => {
      await this.reserveProviderCall();
      // Keep ambient fetch's receiver neutral; workerd rejects a gateway instance.
      return fetcher(url, options);
    });
  }

  async reserveProviderCall() {
    const now = this.now();
    const minute = Math.floor(now / 60000);
    const day = Math.floor(now / 86400000);
    // The transaction persists reservations before an external call starts. Failed
    // provider calls count too. A restart does not reset the global daily budget.
    await this.ctx.storage.transaction(async (transaction) => {
      const previous = await transaction.get('provider-budget') || {};
      const count = previous.minute === minute ? previous.count : 0;
      const total = previous.day === day ? previous.total : 0;
      if (count >= this.limits.providerPerMinute || total >= this.limits.providerPerDay) {
        const error = new ReplayError(total >= this.limits.providerPerDay
          ? 'The shared daily replay allowance has been reached. The illustrative replay is still available.'
          : 'The shared replay limit was reached. Please try again in a minute.', 429);
        error.retryAfter = total >= this.limits.providerPerDay
          ? Math.max(1, Math.ceil(((day + 1) * 86400000 - now) / 1000)) : 60;
        throw error;
      }
      await transaction.put('provider-budget', { minute, count: count + 1, day, total: total + 1 });
    });
  }

  purge() {
    const now = this.now();
    for (const [id, artifact] of this.artifacts) {
      if (artifact.expiresAt <= now) this.artifacts.delete(id);
    }
    for (const [key, cached] of this.cached) {
      if (cached.until <= now || !this.artifacts.has(cached.id)) this.cached.delete(key);
    }
  }

  async buildReplay(mint, period, key) {
    const replay = await this.client.replay(mint, period.hours, period.end);
    const [price, volume] = await Promise.all([priceChart(replay.points), volumeChart(replay.points)]);
    const id = crypto.randomUUID();
    const expiresAt = this.now() + this.limits.artifactTtlMs;
    const summary = displaySummary(replay, {
      images: { price: `/api/live/${id}/price.png`, volume: `/api/live/${id}/volume.png` },
      expiresAt: new Date(expiresAt).toISOString(),
    });
    const artifact = { summary, expiresAt, price: await price.arrayBuffer(), volume: await volume.arrayBuffer() };
    this.artifacts.set(id, artifact);
    while (this.artifacts.size > this.limits.maxArtifacts) this.artifacts.delete(this.artifacts.keys().next().value);
    this.cached.set(key, { id, until: this.now() + this.limits.requestCacheMs });
    return summary;
  }

  async getReplay(url) {
    const { mint, period, key } = replayArguments(url, this.now());
    this.purge();
    const cached = this.cached.get(key);
    if (cached) return this.artifacts.get(cached.id).summary;
    if (this.pending.has(key)) return this.pending.get(key);
    if (this.pending.size >= this.limits.concurrentReplays) {
      throw new ReplayError('The replay service is busy. Please try again shortly.', 503);
    }
    const work = this.buildReplay(mint, period, key).finally(() => this.pending.delete(key));
    this.pending.set(key, work);
    return work;
  }

  async connection() {
    if (this.connectionCache?.until > this.now()) return this.connectionCache.data;
    if (this.connectionPending) return this.connectionPending;
    this.connectionPending = this.client.connection().then((data) => {
      this.connectionCache = { data, until: this.now() + this.limits.requestCacheMs };
      return data;
    }).finally(() => { this.connectionPending = null; });
    return this.connectionPending;
  }

  async fetch(request) {
    try {
      if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
      requireLive(this.env);
      const url = new URL(request.url);
      if (url.pathname === '/api/connection') return json(await this.connection());
      if (url.pathname === '/api/replay') return json(await this.getReplay(url));
      const match = url.pathname.match(/^\/api\/live\/([a-f0-9-]{36})\/(price|volume)\.png$/);
      if (match) {
        this.purge();
        const artifact = this.artifacts.get(match[1]);
        if (!artifact) throw new ReplayError('This replay chart expired. Build the replay again.', 410);
        return imageResponse(artifact[match[2]], Math.max(1, Math.floor((artifact.expiresAt - this.now()) / 1000)));
      }
      return json({ error: 'Not found.' }, 404);
    } catch (error) { return errorResponse(error); }
  }
}
