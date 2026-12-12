const byId = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const clock = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hourCycle: 'h23' });
const utc = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const percent = (n) => Number.isFinite(n) ? (n > 0 ? '+' : '') + n.toFixed(2) + '%' : 'Unavailable';
const count = ({ observed, expected }) => observed + '/' + expected;
const set = (id, value) => { byId(id).textContent = value; };
const safeName = (value) => String(value).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 25) || 'token';
const sourceURL = 'https://www.coingecko.com/en/api';
const inputLabels = {
  startingOpen: 'Starting open (USD)', finalClose: 'Final close (USD)', tokenStart: 'Token start (USD)', tokenEnd: 'Token end (USD)',
  solStart: 'SOL start (USD)', solEnd: 'SOL end (USD)', highestClose: 'Highest observed close (USD)', closeTime: 'Highest close time (UTC)',
  firstHalfUsd: 'First-half volume (USD)', secondHalfUsd: 'Second-half volume (USD)', hoursPerHalf: 'Hours per half',
  firstHalfHoursObserved: 'First-half observations', secondHalfHoursObserved: 'Second-half observations',
};
let config = { live: false }, replay, chart, playTimer, request, plotURLs = [], cardFile, cardURL, toastTimer;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = String(content);
  if (className) node.className = className;
  return node;
}
function notify(text) {
  clearTimeout(toastTimer);
  set('toast', text);
  byId('toast').hidden = false;
  toastTimer = setTimeout(() => { byId('toast').hidden = true; }, 3800);
}
function status(text, error = false) {
  set('loading-status', text);
  byId('loading-status').hidden = !text;
  byId('loading-status').classList.toggle('error', error);
}
function busy(value) {
  byId('build').disabled = value || !config.live;
  byId('sample').disabled = value;
  byId('connection').disabled = value;
  byId('cancel').hidden = !value;
  byId('replay-form').setAttribute('aria-busy', String(value));
}
function agreed() {
  if (byId('agreement').checked) return true;
  byId('agreement').reportValidity();
  byId('agreement').focus();
  return false;
}
async function readError(response, fallback) {
  try { const data = await response.json(); return typeof data.error === 'string' ? data.error.slice(0, 350) : fallback; }
  catch { return fallback; }
}
async function api(path, signal) {
  const response = await fetch(path, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error(await readError(response, 'The replay could not load. Please try again.'));
  try { return await response.json(); } catch { throw new Error('The server returned an unreadable response. Try again.'); }
}
async function loadPlot(path, kind, illustrative, signal, urls) {
  const valid = illustrative ? path === '/api/sample/' + kind + '.png'
    : typeof path === 'string' && new RegExp('^/api/live/[0-9a-f-]{36}/' + kind + '\\.png$').test(path);
  if (!valid) throw new Error('The replay returned an unexpected chart.');
  const response = await fetch(path, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error(await readError(response, 'The chart could not load. Build the replay again.'));
  if (!response.headers.get('content-type')?.startsWith('image/png')) throw new Error('The chart response was not an image.');
  const url = URL.createObjectURL(await response.blob());
  urls.push(url);
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
function pause() {
  clearInterval(playTimer);
  playTimer = undefined;
  set('play', 'Play');
}
function drawHour() {
  if (!replay || !chart) return;
  const slider = byId('scrub');
  const hour = Number(slider.value);
  const timestamp = replay.period.start + hour * 3600;
  set('play-time', clock.format(timestamp * 1000));
  slider.setAttribute('aria-valuetext', 'Hour ' + hour + ' of ' + replay.period.hours + ', ' + utc(timestamp));
  const canvas = byId('price-plot');
  const ctx = canvas.getContext('2d');
  const progress = hour / replay.period.hours;
  const edge = Math.round(chart.width * (0.02 + progress * 0.96));
  const width = progress === 1 ? chart.width : edge;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(chart, 0, 0, width, chart.height, 0, 0, width, chart.height);
  if (progress < 1) { ctx.fillStyle = '#657063'; ctx.fillRect(edge, 0, 2, canvas.height); }
}
function showCredits() {
  for (const node of document.querySelectorAll('[data-data-credit]')) {
    const link = element('a', 'Powered by CoinGecko API ↗');
    link.href = sourceURL; link.target = '_blank'; link.rel = 'noopener noreferrer';
    node.replaceChildren(document.createTextNode(replay.illustrative ? 'Synthetic observations · Project integration: ' : 'Data by CoinGecko API · '), link);
  }
}
function inputValue(key, value) {
  if (value == null) return 'Unavailable';
  if (!Number.isFinite(value)) return String(value);
  if (/HoursObserved$|^hoursPerHalf$/.test(key)) return String(value);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Math.abs(value) < 1 ? 10 : 6 }).format(value);
}
function provenance() {
  const { token, pool, benchmarkPool, period } = replay;
  byId('scope').replaceChildren();
  const rows = [
    ['Token', token.name + ' (' + token.symbol + ')'], ['Token mint', token.address || 'Synthetic example'],
    ['Selected pool', pool.name + ' · ' + pool.dex], ['Pool address', pool.address || 'Synthetic example'],
    ['SOL benchmark', benchmarkPool?.name || 'SOL'], ['SOL pool', benchmarkPool?.address || 'Synthetic example'],
    ['Window', utc(period.start) + ' — ' + utc(period.end)], ['Retrieved', replay.fetchedAt || 'Not applicable — synthetic example'], ['Method version', replay.version],
  ];
  for (const [label, value] of rows) byId('scope').append(element('dt', label), element('dd', value));
  byId('receipts').replaceChildren();
  if (!replay.evidence?.length) byId('receipts').append(element('p', 'The example uses generated observations. No provider requests were made.'));
  for (const receipt of replay.evidence || []) {
    const row = element('div', null, 'receipt');
    const label = element('span', receipt.label);
    row.append(label, element('small', receipt.fetchedAt));
    try {
      const url = new URL(receipt.endpoint);
      if (url.origin === 'https://pro-api.coingecko.com' && !url.username && !url.password) {
        const endpoint = element('code', url.pathname + url.search);
        row.append(endpoint);
      }
    } catch { /* Keep the human-readable receipt even if its endpoint is absent. */ }
    byId('receipts').append(row);
  }
  byId('notes').replaceChildren(...(replay.notes || []).map(note => element('li', note)));
}
function resetCard() {
  if (cardURL) URL.revokeObjectURL(cardURL);
  cardURL = undefined; cardFile = undefined;
  byId('share').hidden = true;
  byId('card-image').removeAttribute('src');
  byId('download').removeAttribute('href');
  if (byId('card-dialog').open) byId('card-dialog').close();
}
function renderReport(volumeChart) {
  pause(); resetCard();
  const { period, token, coverage } = replay;
  set('window-dates', (replay.illustrative ? 'SYNTHETIC EXAMPLE' : 'SOLANA · ' + replay.pool.dex) + ' / ' + utc(period.start) + ' — ' + utc(period.end));
  set('report-title', replay.illustrative ? 'An illustrative replay' : token.symbol + ': the ' + period.hours + '-hour replay');
  set('window-hours', period.hours); set('summary', replay.summary); set('symbol', token.symbol);
  set('metric-note', 'The complete ' + period.hours + '-hour window. These values stay fixed during playback.');
  set('scale-top', replay.priceScale.max.toFixed(1)); set('scale-bottom', replay.priceScale.min.toFixed(1));
  byId('sample-notice').hidden = !replay.illustrative;
  const canvas = byId('price-plot');
  canvas.width = chart.width; canvas.height = chart.height;
  canvas.setAttribute('aria-label', (replay.illustrative ? 'Synthetic example. ' : 'Data by CoinGecko API. ') + token.symbol + ' and SOL, indexed to 100. ' + replay.summary);
  byId('volume-plot').src = volumeChart.src;
  byId('volume-plot').alt = (replay.illustrative ? 'Synthetic' : token.symbol + ' pool') + ' hourly trading volume. ' + (replay.volumeReason || 'Both halves have complete volume observations.');
  byId('scrub').max = period.hours; byId('scrub').value = period.hours;
  set('start-time', clock.format(period.start * 1000)); set('end-time', clock.format(period.end * 1000));
  drawHour();
  byId('metrics').replaceChildren(); byId('calculations').replaceChildren();
  const metricNotes = ['Starting open to final close', 'Matching growth ratios', 'Final price versus highest hourly close', 'Second half versus first half'];
  replay.claims.forEach((claim, index) => {
    const row = element('div', null, 'metric-row');
    const value = element('strong', percent(claim.value), Number.isFinite(claim.value) ? '' : 'na');
    row.append(element('span', claim.label), element('small', Number.isFinite(claim.value) ? metricNotes[index] : claim.text), value);
    byId('metrics').append(row);
    const detail = document.createElement('details');
    detail.append(element('summary', claim.label + ' · ' + percent(claim.value)), element('p', claim.text), element('code', claim.formula));
    if (claim.inputs) {
      const inputs = element('dl', null, 'formula-inputs');
      for (const [key, val] of Object.entries(claim.inputs)) inputs.append(element('dt', inputLabels[key] || key), element('dd', inputValue(key, val)));
      detail.append(inputs);
    }
    byId('calculations').append(detail);
  });
  set('coverage', 'Hourly coverage · ' + token.symbol + ' ' + count(coverage.token) + ' · SOL ' + count(coverage.sol));
  for (const [key, total] of [['first', replay.metrics.volumeBeforeUsd], ['second', replay.metrics.volumeAfterUsd]]) {
    set(key + '-volume', Number.isFinite(total) ? money.format(total) : 'Incomplete');
    set(key + '-coverage', count(coverage.volume[key]) + ' hourly observations');
  }
  set('volume-note', replay.volumeReason || ''); byId('volume-note').hidden = !replay.volumeReason;
  set('export-note', replay.illustrative ? 'A dated card and factual caption, clearly marked as a synthetic example.' : 'A dated card and factual caption with the pool, window, coverage and CoinGecko source credit. Window links repeat the request; the provider response may change.');
  byId('copy-link').hidden = replay.illustrative || !replay.token.address;
  showCredits(); provenance();
  byId('report').hidden = false;
  byId('report-title').focus({ preventScroll: true });
  byId('report').scrollIntoView({ block: 'start', behavior: 'auto' });
}
async function loadReplay(path, illustrative) {
  if (!agreed()) return;
  if (request) request.abort();
  const controller = new AbortController(); request = controller;
  const newURLs = [];
  busy(true);
  status(illustrative ? 'Loading the synthetic example…' : 'Retrieving the selected pool and completed hourly observations…');
  try {
    const data = await api(path, controller.signal);
    if (data.illustrative !== illustrative) throw new Error('The replay type did not match the requested source.');
    const [priceChart, volumeChart] = await Promise.all([
      loadPlot(data.images.price, 'price', illustrative, controller.signal, newURLs),
      loadPlot(data.images.volume, 'volume', illustrative, controller.signal, newURLs),
    ]);
    if (request !== controller) return;
    if (controller.signal.aborted) { status('Request cancelled.'); return; }
    for (const url of plotURLs) URL.revokeObjectURL(url);
    plotURLs = [...newURLs]; newURLs.length = 0;
    replay = data; chart = priceChart;
    renderReport(volumeChart);
    status(illustrative ? 'Synthetic example ready. It does not describe a real market.' : 'Replay ready. Data by CoinGecko API.');
  } catch (error) {
    controller.abort();
    if (request === controller) status(error.name === 'AbortError' ? 'Request cancelled.' : error.message || 'The replay could not load. Try again.', error.name !== 'AbortError');
  } finally {
    for (const url of newURLs) URL.revokeObjectURL(url);
    if (request === controller) { request = undefined; busy(false); }
  }
}
byId('replay-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!config.live || !byId('replay-form').reportValidity()) return;
  const params = new URLSearchParams({ mint: byId('mint').value.trim(), hours: new FormData(byId('replay-form')).get('hours') });
  if (byId('end').value) {
    const end = Date.parse(byId('end').value + 'Z') / 1000;
    if (!Number.isFinite(end)) { status('Enter a valid UTC end time.', true); return; }
    params.set('end', String(end));
  }
  loadReplay('/api/replay?' + params, false);
});
for (const button of document.querySelectorAll('[data-mint]')) button.addEventListener('click', () => {
  byId('mint').value = button.dataset.mint;
  for (const preset of document.querySelectorAll('[data-mint]')) preset.setAttribute('aria-pressed', String(preset === button));
  byId('mint').focus();
});
byId('mint').addEventListener('input', () => { for (const preset of document.querySelectorAll('[data-mint]')) preset.setAttribute('aria-pressed', String(preset.dataset.mint === byId('mint').value)); });
byId('sample').addEventListener('click', () => loadReplay('/api/sample', true));
byId('cancel').addEventListener('click', () => request?.abort());
byId('connection').addEventListener('click', async () => {
  if (!agreed() || request) return;
  const controller = new AbortController(); request = controller; busy(true); status('Checking the CoinGecko connection…');
  try {
    const result = await api('/api/connection', controller.signal);
    status(result.connected ? 'CoinGecko connection verified. Choose a token and build a replay.' : 'The provider connection is unavailable.', !result.connected);
  } catch (error) { status(error.name === 'AbortError' ? 'Request cancelled.' : error.message, error.name !== 'AbortError'); }
  finally { if (request === controller) { request = undefined; busy(false); } }
});
byId('scrub').addEventListener('input', () => { pause(); drawHour(); });
byId('restart').addEventListener('click', () => { pause(); byId('scrub').value = 0; drawHour(); });
byId('play').addEventListener('click', () => {
  if (playTimer) { pause(); return; }
  const slider = byId('scrub');
  if (slider.valueAsNumber === replay.period.hours) slider.value = 0;
  drawHour(); set('play', 'Pause');
  playTimer = setInterval(() => {
    slider.value = slider.valueAsNumber + 1; drawHour();
    if (slider.valueAsNumber >= replay.period.hours) pause();
  }, 310);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function wrapText(ctx, text, x, y, lineWidth, lineHeight) {
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > lineWidth) { ctx.fillText(line, x, y); y += lineHeight; line = word; }
    else line = next;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lineHeight;
}
function fitText(ctx, text, maxWidth, initial, minimum = 16, weight = 'bold') {
  let size = initial;
  do { ctx.font = weight + ' ' + size + 'px Arial'; if (ctx.measureText(text).width <= maxWidth) return; size--; } while (size >= minimum);
}
async function makeCard(replay, chart) {
  const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d0f84b'; ctx.fillRect(0, 0, 1600, 1120);
  ctx.fillStyle = '#fffef8'; ctx.fillRect(40, 90, 1520, 924);
  ctx.fillStyle = '#182019'; ctx.font = 'bold 30px Arial'; ctx.fillText('AFTER THE SPIKE.', 52, 60);
  ctx.font = 'bold 22px monospace'; ctx.textAlign = 'right'; ctx.fillText(replay.illustrative ? 'SYNTHETIC EXAMPLE' : 'SOLANA / MARKET REPLAY', 1548, 60); ctx.textAlign = 'left';
  const title = replay.token.symbol + ' / SOL · ' + replay.period.hours + '-hour replay';
  fitText(ctx, title, 1440, 56); ctx.fillText(title, 80, 170);
  ctx.fillStyle = '#657063'; ctx.font = '24px Arial'; ctx.fillText(utc(replay.period.start) + ' — ' + utc(replay.period.end), 80, 215);
  ctx.fillStyle = '#182019'; ctx.font = 'bold 30px Arial'; wrapText(ctx, replay.summary, 80, 266, 1440, 38);
  ctx.font = '18px monospace'; ctx.fillStyle = '#657063'; ctx.fillText(replay.priceScale.max.toFixed(1), 80, 365); ctx.fillText(replay.priceScale.min.toFixed(1), 80, 680);
  ctx.drawImage(chart, 144, 345, 1368, 348);
  ctx.font = 'bold 24px Arial'; ctx.fillStyle = '#577e22'; ctx.fillRect(80, 730, 32, 5); ctx.fillText(replay.token.symbol, 124, 741);
  const solLegendX = Math.max(340, 124 + ctx.measureText(replay.token.symbol).width + 44);
  ctx.fillStyle = '#738077'; ctx.fillRect(solLegendX, 730, 32, 5); ctx.fillText('SOL', solLegendX + 46, 741);
  ctx.font = '22px Arial'; ctx.fillText('Indexed to 100 · hourly observations', solLegendX + 210, 741);
  const labels = ['USD CHANGE', 'RELATIVE TO SOL', 'END VS. HIGHEST CLOSE', 'VOLUME CHANGE'];
  replay.claims.forEach((claim, i) => {
    const x = 80 + i * 367;
    ctx.strokeStyle = '#d6dacf'; ctx.beginPath(); ctx.moveTo(x, 782); ctx.lineTo(x + 340, 782); ctx.stroke();
    ctx.fillStyle = '#657063'; ctx.font = '18px monospace'; ctx.fillText(labels[i], x, 816);
    ctx.fillStyle = '#182019'; const value = percent(claim.value); fitText(ctx, value, 338, Number.isFinite(claim.value) ? 50 : 30); ctx.fillText(value, x, 883);
  });
  ctx.fillStyle = '#657063'; ctx.font = '21px Arial';
  wrapText(ctx, 'Pool: ' + replay.pool.name + ' · ' + replay.pool.dex + ' · Coverage: ' + replay.token.symbol + ' ' + count(replay.coverage.token) + '; SOL ' + count(replay.coverage.sol), 80, 933, 1440, 27);
  ctx.font = '18px monospace'; fitText(ctx, 'Pool address: ' + (replay.pool.address || 'synthetic') + ' · Retrieved: ' + (replay.fetchedAt || 'not applicable'), 1440, 18, 14, 'normal');
  ctx.fillText('Pool address: ' + (replay.pool.address || 'synthetic') + ' · Retrieved: ' + (replay.fetchedAt || 'not applicable'), 80, 990);
  ctx.fillStyle = '#182019'; ctx.font = 'bold 25px Arial'; ctx.fillText(replay.illustrative ? 'Synthetic observations — not real market activity.' : 'Data by CoinGecko API · One selected pool · Dated analytical report', 52, 1059);
  ctx.font = '20px Arial'; ctx.fillText((replay.illustrative ? 'Project integration · ' : '') + 'Powered by CoinGecko API · coingecko.com/en/api', 52, 1093);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image export is unavailable.')), 'image/png'));
}
byId('create-card').addEventListener('click', async () => {
  if (!replay) return;
  const exportReplay = replay, exportChart = chart;
  byId('create-card').disabled = true;
  try {
    if (!cardURL) {
      const blob = await makeCard(exportReplay, exportChart);
      if (replay !== exportReplay || chart !== exportChart) return;
      cardURL = URL.createObjectURL(blob);
      const name = 'after-the-spike-' + safeName(exportReplay.token.symbol) + '-' + exportReplay.period.end + '.png';
      byId('card-image').src = cardURL; byId('card-image').alt = (exportReplay.illustrative ? 'Synthetic example. ' : 'Data by CoinGecko API. ') + exportReplay.summary;
      byId('download').href = cardURL; byId('download').download = name;
      if (typeof File !== 'undefined' && navigator.canShare) {
        cardFile = new File([blob], name, { type: 'image/png' }); byId('share').hidden = !navigator.canShare({ files: [cardFile] });
      }
    }
    byId('card-dialog').showModal();
  } catch { notify('The report card could not be generated. Build the replay again and retry.'); }
  finally { byId('create-card').disabled = false; }
});
byId('close-card').addEventListener('click', () => byId('card-dialog').close());
byId('share').addEventListener('click', async () => {
  try { await navigator.share({ files: [cardFile], title: 'After the Spike · ' + replay.token.symbol + ' replay' }); }
  catch (error) { if (error.name !== 'AbortError') notify('Sharing is unavailable. Use Download PNG.'); }
});
async function copy(text) {
  try { await navigator.clipboard.writeText(text); notify('Copied to clipboard.'); }
  catch {
    const input = element('textarea'); input.value = text; input.className = 'clipboard-copy'; document.body.append(input); input.select();
    const result = document.execCommand('copy'); input.remove(); notify(result ? 'Copied to clipboard.' : 'Clipboard access is unavailable. You can download the report card.');
  }
}
byId('copy-caption').addEventListener('click', () => {
  if (!replay) return;
  copy([(replay.illustrative ? 'Illustrative example — synthetic observations.\n' : '') + 'After the Spike · ' + replay.token.symbol + ' / SOL', replay.summary,
    replay.pool.name + ' · ' + replay.pool.dex, utc(replay.period.start) + ' — ' + utc(replay.period.end),
    'Hourly coverage: ' + replay.token.symbol + ' ' + count(replay.coverage.token) + '; SOL ' + count(replay.coverage.sol),
    replay.illustrative ? 'Project integration · Powered by CoinGecko API' : 'Data by CoinGecko API · Powered by CoinGecko API', sourceURL].join('\n'));
});
byId('copy-link').addEventListener('click', () => {
  if (!replay || replay.illustrative || !replay.token.address) return;
  const url = new URL('/', location.origin); url.search = new URLSearchParams({ mint: replay.token.address, hours: replay.period.hours, end: replay.period.end }).toString(); url.hash = 'open'; copy(url.href);
});
function prefill() {
  const params = new URLSearchParams(location.search);
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(params.get('mint') || '')) byId('mint').value = params.get('mint');
  if (['24', '48', '72'].includes(params.get('hours'))) document.querySelector('input[name="hours"][value="' + params.get('hours') + '"]').checked = true;
  const end = Number(params.get('end'));
  if (Number.isSafeInteger(end) && end > 0 && end < 4102444800) byId('end').value = new Date(end * 1000).toISOString().slice(0, 16);
  byId('end').max = new Date(Math.floor(Date.now() / 3600000) * 3600000).toISOString().slice(0, 16);
}
prefill();
api('/api/config').then(value => {
  config = value; set('mode-status', config.live ? 'Live replay' : 'Illustrative mode');
  byId('mode-status').classList.toggle('live', config.live);
  set('config-note', config.live ? 'Live Solana data · API key stays on the server.' : 'Live data is unavailable. You can explore the synthetic example.');
  byId('connection').hidden = !config.live; busy(Boolean(request));
}).catch(() => { set('mode-status', 'Connection unavailable'); set('config-note', 'The service could not be reached. Reload the page to try again.'); });
