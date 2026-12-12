import { Plot } from './display-png.mjs';

export const chartPaths = {
  price: '/api/sample/price.png',
  volume: '/api/sample/volume.png',
};

function priceScale(points) {
  const values = points.flatMap(point => [point.tokenIndex, point.solIndex]).filter(Number.isFinite);
  const low = Math.min(100, ...values);
  const high = Math.max(100, ...values);
  const padding = Math.max(1, (high - low) * 0.08);
  return { min: Math.floor(low - padding), max: Math.ceil(high + padding) };
}

const counts = ({ observed, expected }) => ({ observed, expected });
const rounded = value => Number.isFinite(value) ? Number(value.toFixed(2)) : null;

const poolURL = address => address ? `https://www.geckoterminal.com/solana/pools/${address}` : null;
const inputNames = new Set(['startingOpen', 'finalClose', 'tokenStart', 'tokenEnd', 'solStart', 'solEnd',
  'highestClose', 'closeTime', 'firstHalfUsd', 'secondHalfUsd', 'hoursPerHalf',
  'firstHalfHoursObserved', 'secondHalfHoursObserved']);
const scalarInputs = inputs => Object.fromEntries(Object.entries(inputs || {}).filter(([key, value]) => (
  inputNames.has(key) && (value === null || typeof value === 'string' || typeof value === 'number' && Number.isFinite(value))
)));

export function displaySummary(replay, { images = chartPaths, expiresAt = null } = {}) {
  const { version, illustrative, period, token, pool, coverage, metrics, volumeReason } = replay;
  // Keep this an allowlist. The calculation model also holds observations,
  // provider receipts, timestamps of peaks and individual inputs to formulas.
  return {
    version, illustrative,
    period: { start: period.start, end: period.end, hours: period.hours },
    token: { name: token.name, symbol: token.symbol, address: token.address || null },
    pool: { name: pool.name, dex: pool.dex, address: pool.address || null, side: pool.side || null, url: poolURL(pool.address) },
    benchmarkPool: {
      name: replay.benchmarkPool?.name || 'SOL benchmark', address: replay.benchmarkPool?.address || null,
      dex: replay.benchmarkPool?.dex || null, url: poolURL(replay.benchmarkPool?.address),
    },
    fetchedAt: replay.fetchedAt || null, expiresAt,
    summary: replay.summary,
    claims: replay.claims.map(({ label, value, text, formula, inputs }) => ({
      label, value: rounded(value), text, formula, inputs: scalarInputs(inputs),
    })),
    coverage: {
      token: counts(coverage.token),
      sol: counts(coverage.sol),
      volume: { first: counts(coverage.volume.first), second: counts(coverage.volume.second) },
    },
    metrics: {
      volumeBeforeUsd: rounded(metrics.volumeBeforeUsd),
      volumeAfterUsd: rounded(metrics.volumeAfterUsd),
    },
    volumeReason, priceScale: priceScale(replay.points), images,
    evidence: (replay.evidence || []).map(({ label, endpoint, fetchedAt }) => ({ label, endpoint, fetchedAt })),
    notes: [...(replay.notes || [])],
  };
}

export function priceChart(points) {
  const chart = new Plot(1000, 360);
  const left = 20, right = 980, top = 18, bottom = 342;
  const { min, max } = priceScale(points);
  const position = value => top + (max - value) / (max - min) * (bottom - top);
  for (let row = 0; row <= 4; row++) {
    const y = Math.round(top + (bottom - top) * row / 4);
    chart.rect(left, y, right, y, 1);
  }
  const baseline = position(100);
  for (let x = left; x < right; x += 12) chart.rect(x, baseline, x + 5, baseline, 2);
  for (const [key, color] of [['solIndex', 4], ['tokenIndex', 3]]) {
    let previous = null;
    for (const [index, point] of points.entries()) {
      if (!Number.isFinite(point[key])) {
        previous = null;
        continue;
      }
      const x = left + index / Math.max(1, points.length - 1) * (right - left);
      const y = position(point[key]);
      if (previous) chart.line(previous.x, previous.y, x, y, color, 2);
      else chart.rect(x - 2, y - 2, x + 2, y + 2, color);
      previous = { x, y };
    }
  }
  return chart.png();
}

export function volumeChart(points) {
  const chart = new Plot(1000, 160);
  const left = 20, right = 980, top = 8, bottom = 152;
  const hours = points.slice(1);
  const step = (right - left) / hours.length;
  const maxVolume = Math.max(1, ...hours.map(point => point.volume).filter(Number.isFinite));
  chart.rect(left, bottom, right, bottom, 1);
  for (const [index, point] of hours.entries()) {
    const x = left + (index + 0.5) * step;
    if (!Number.isFinite(point.volume)) {
      chart.line(x - 3, bottom - 7, x + 3, bottom - 1, 4, 0);
      chart.line(x + 3, bottom - 7, x - 3, bottom - 1, 4, 0);
    } else if (point.volume === 0) {
      chart.rect(x - 3, bottom - 5, x + 3, bottom - 1, 3);
      chart.rect(x - 2, bottom - 4, x + 2, bottom - 2, 0);
    } else {
      const height = Math.max(1, point.volume / maxVolume * (bottom - top));
      chart.rect(x - step * 0.40, bottom - height, x + step * 0.40, bottom - 1,
        index < hours.length / 2 ? 5 : 3);
    }
  }
  return chart.png();
}
