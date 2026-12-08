const byId = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const clock = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hourCycle: 'h23',
});
const utc = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const percent = (n) => Number.isFinite(n) ? (n > 0 ? '+' : '') + n.toFixed(2) + '%' : 'Unavailable';
const count = ({ observed, expected }) => observed + '/' + expected;
const set = (id, value) => { byId(id).textContent = value; };
const samplePath = '/api/sample';
const source = 'Powered by CoinGecko API · coingecko.com/en/api';
let replay, chart, playTimer, cardFile, cardURL, toastTimer;

function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}

function notify(text) {
  clearTimeout(toastTimer);
  set('toast', text);
  byId('toast').hidden = false;
  toastTimer = setTimeout(() => { byId('toast').hidden = true; }, 3500);
}

async function loadPlot(url, expectedPath) {
  if (url !== expectedPath) throw new Error('The replay returned an unexpected chart.');
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function drawHour() {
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
  if (progress < 1) {
    ctx.fillStyle = '#657063';
    ctx.fillRect(edge, 0, 2, canvas.height);
  }
}

function pause() {
  clearInterval(playTimer);
  playTimer = undefined;
  set('play', 'Play');
}

function renderReport(volumeChart) {
  const { period, token, coverage } = replay;
  set('window-dates', 'SYNTHETIC DATA · ' + utc(period.start) + ' — ' + utc(period.end));
  set('window-hours', period.hours);
  set('summary', replay.summary);
  set('symbol', token.symbol);
  set('scale-top', replay.priceScale.max.toFixed(1));
  set('scale-bottom', replay.priceScale.min.toFixed(1));
  const canvas = byId('price-plot');
  canvas.width = chart.width;
  canvas.height = chart.height;
  byId('volume-plot').src = volumeChart.src;
  byId('scrub').max = period.hours;
  byId('scrub').value = period.hours;
  set('start-time', clock.format(period.start * 1000));
  set('end-time', clock.format(period.end * 1000));
  drawHour();

  byId('metrics').replaceChildren();
  byId('calculations').replaceChildren();
  for (const claim of replay.claims) {
    const row = document.createElement('div');
    row.className = 'metric-row';
    row.append(element('span', claim.label), element('strong', percent(claim.value)));
    byId('metrics').append(row);
    const detail = document.createElement('details');
    detail.append(element('summary', claim.label), element('p', claim.text), element('code', claim.formula));
    byId('calculations').append(detail);
  }
  set('coverage', 'Hourly coverage · ' + token.symbol + ' ' + count(coverage.token) + ' · SOL ' + count(coverage.sol));
  for (const [key, total] of [['first', replay.metrics.volumeBeforeUsd], ['second', replay.metrics.volumeAfterUsd]]) {
    set(key + '-volume', Number.isFinite(total) ? money.format(total) : 'Incomplete');
    set(key + '-coverage', count(coverage.volume[key]) + ' hourly observations');
  }
  byId('report').hidden = false;
  byId('open').hidden = true;
  byId('report-title').focus({ preventScroll: true });
  byId('report').scrollIntoView({ block: 'start' });
  document.querySelector('.hero-link').href = '#report';
  document.querySelector('.skip').href = '#report';
}

byId('access-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!byId('access-form').reportValidity() || byId('open-replay').disabled) return;
  const status = byId('loading-status');
  status.hidden = false;
  status.textContent = 'Loading the illustrative replay…';
  byId('open-replay').disabled = true;
  byId('agreement').disabled = true;
  try {
    const response = await fetch(samplePath, { credentials: 'omit' });
    if (!response.ok) {
      throw new Error(response.status === 429 ? 'The replay limit was reached. Try again in one minute.' : 'The replay could not load. Please try again.');
    }
    const data = await response.json();
    if (data.illustrative !== true) throw new Error('This preview accepts only illustrative replays.');
    const [priceChart, volumeChart] = await Promise.all([
      loadPlot(data.images.price, samplePath + '/price.png'),
      loadPlot(data.images.volume, samplePath + '/volume.png'),
    ]);
    replay = data;
    chart = priceChart;
    renderReport(volumeChart);
  } catch (error) {
    status.textContent = error instanceof Error && error.name === 'Error' ? error.message : 'The charts could not load. Please try again.';
    byId('open-replay').disabled = false;
    byId('agreement').disabled = false;
  }
});

byId('scrub').addEventListener('input', () => { pause(); drawHour(); });
byId('restart').addEventListener('click', () => { pause(); byId('scrub').value = 0; drawHour(); });
byId('play').addEventListener('click', () => {
  if (playTimer) { pause(); return; }
  const slider = byId('scrub');
  if (slider.valueAsNumber === replay.period.hours) slider.value = 0;
  drawHour();
  set('play', 'Pause');
  playTimer = setInterval(() => {
    slider.value = slider.valueAsNumber + 1;
    drawHour();
    if (slider.valueAsNumber >= replay.period.hours) pause();
  }, 310);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function wrapText(ctx, text, x, y, lineWidth, lineHeight) {
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > lineWidth) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, y);
  return y + lineHeight;
}

async function makeCard() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d0f84b';
  ctx.fillRect(0, 0, 1280, 900);
  ctx.fillStyle = '#fffef8';
  ctx.fillRect(32, 82, 1216, 730);
  ctx.fillStyle = '#182019';
  ctx.font = 'bold 28px Arial';
  ctx.fillText('AFTER THE SPIKE.', 42, 54);
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('ILLUSTRATIVE REPLAY', 1238, 54);
  ctx.textAlign = 'left';
  ctx.font = 'bold 45px Arial';
  ctx.fillText(replay.token.symbol + ' / ' + replay.period.hours + '-hour replay', 62, 146);
  ctx.font = '21px Arial';
  ctx.fillText(utc(replay.period.start) + ' — ' + utc(replay.period.end), 62, 186);
  ctx.font = 'bold 26px Arial';
  wrapText(ctx, replay.summary, 62, 233, 1140, 32);
  ctx.drawImage(chart, 62, 302, 1156, 276);
  ctx.font = '20px Arial';
  ctx.fillStyle = '#577e22';
  ctx.fillRect(62, 604, 28, 5);
  ctx.fillText(replay.token.symbol, 100, 614);
  ctx.fillStyle = '#738077';
  ctx.fillRect(237, 604, 28, 5);
  ctx.fillText('SOL', 275, 614);
  ctx.fillText('Prices indexed to 100', 386, 614);
  ctx.fillStyle = '#182019';
  replay.claims.forEach((claim, i) => {
    const x = 62 + (i % 4) * 289;
    ctx.font = 'bold 18px Arial';
    wrapText(ctx, claim.label, x, 685, 265, 24);
    ctx.font = 'bold 40px Arial';
    ctx.fillText(percent(claim.value), x, 756);
  });
  ctx.font = 'bold 23px Arial';
  ctx.fillText('Synthetic observations · Generated sample', 42, 849);
  ctx.font = '18px Arial';
  ctx.fillText('Project integration · ' + source, 42, 879);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (blob) resolve(blob); else reject(new Error('Image generation failed.'));
  }, 'image/png'));
}

byId('create-card').addEventListener('click', async () => {
  byId('create-card').disabled = true;
  try {
    if (!cardURL) {
      const blob = await makeCard();
      cardURL = URL.createObjectURL(blob);
      byId('card-image').src = cardURL;
      byId('download').href = cardURL;
      if (typeof File !== 'undefined' && navigator.canShare) {
        cardFile = new File([blob], 'after-the-spike-illustrative.png', { type: 'image/png' });
        byId('share').hidden = !navigator.canShare({ files: [cardFile] });
      }
    }
    byId('card-dialog').showModal();
  } catch {
    notify('The report card could not be generated. Try again.');
  } finally {
    byId('create-card').disabled = false;
  }
});

byId('close-card').addEventListener('click', () => byId('card-dialog').close());
byId('share').addEventListener('click', async () => {
  try { await navigator.share({ files: [cardFile], title: 'After the Spike · Illustrative replay' }); }
  catch (error) { if (error.name !== 'AbortError') notify('Sharing is unavailable. Use Download PNG.'); }
});
byId('copy-caption').addEventListener('click', async () => {
  const caption = ['After the Spike · Illustrative replay (synthetic observations)', replay.summary,
    utc(replay.period.start) + ' — ' + utc(replay.period.end), 'Project integration · Powered by CoinGecko API · https://www.coingecko.com/en/api'].join('\n');
  try { await navigator.clipboard.writeText(caption); notify('Caption copied.'); }
  catch { notify('Clipboard access is unavailable. You can download the report card.'); }
});
