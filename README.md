# After the Spike

Replay Solana token moves, compare them with SOL, and inspect the calculations behind a dated visual market report.

Built by Joseph Sanni / Fujoe for Long Tail 2026, Analytics, Data & Media. This is a **standalone rebuild**, not an export of the original private Site. The existing deployment has not been modified.

## Review the display-only Worker

On the `cloudflare-illustrative-preview` branch, run these commands from the repository root with Node.js 22 or later:

```sh
npm ci
npm test
npx --yes wrangler@4.172.0 dev --local --ip 127.0.0.1 --port 8787
```

Open `http://127.0.0.1:8787` to review the synthetic replay, user agreement and privacy policy. The Worker serves the charts as images and sends the browser selected full-window findings. It requires no credentials. Its static files are in `preview-public/`.

## Run the original Node app locally

Requires Node.js 22 or later. There are no third-party runtime dependencies.

```sh
npm ci
npm test
npm start
```

Open `http://127.0.0.1:3000`. The default experience uses a clearly marked synthetic replay, so no API key is required to explore the interface.

For live requests, copy `.env.example` to `.env` and enter your CoinGecko Pro/Analyst API key locally. Restart the server. Use **Check connection**, then select a token mint and build a replay. Never put the key in a browser, repository, screenshot or shared archive. The original Site's secret is not automatically available to this rebuild.

Windows PowerShell: `Copy-Item .env.example .env` (then edit `.env` locally).

## Features

- Solana mint validation and a 24-, 48- or 72-hour window with optional historical UTC end time.
- A fixed token pool per replay, selected by current reported reserves among up to 20 returned pools. The SOL benchmark uses the declared SOL/USDC Orca pool from the original verified export.
- Completed hourly observations, indexed price comparison, playback, scrubbing and volume chart.
- Full-window return, relative return against SOL, end versus highest observed close and equal-half volume change.
- Expandable formulas, inputs, coverage, source requests and timestamps.
- PNG story cards, factual captions, window links and optional local JSON/CSV exports. Synthetic data is labelled throughout.

## Architecture

`server.mjs` serves the static interface and same-origin API. `src/coingecko.mjs` is the server-only provider adapter; `src/replay.mjs` is the deterministic calculation layer. `public/` contains the responsive interface, original vector lens motif and browser-generated report cards. `tests/` contains synthetic fixtures and mocked-provider tests. No provider datasets are bundled.

CoinGecko Pro requests use a fixed HTTPS origin and the documented token-pool lookup and hourly pool OHLCV endpoints. The key is sent only in the provider request header. Redirects are not followed. Missing observations are left as gaps, not fabricated or forward-filled.

## Interpretation

| Measure | Formula |
| --- | --- |
| USD change | 100 × (final close / starting open − 1) |
| Relative to SOL | 100 × ((token final / token start) / (SOL final / SOL start) − 1) |
| End versus highest close | 100 × (final close / highest observed hourly close − 1) |
| Volume change | 100 × (second-half volume / first-half volume − 1) |

The highest observed hourly close is not the intrahour high or maximum drawdown. Volume comparisons require complete observations in both halves and a nonzero first-half volume. A replay describes one selected pool, not every market for the token. Current pool selection does not reconstruct historical liquidity leadership. A replay link fixes the token and time window, not the provider response or pool selection. No causal or predictive claim is made.

## Release status

The rebuilt calculation and mocked-provider tests pass. Offline browser checks and local HTTP smoke tests have been performed; live authentication and historical replay against the new server still require a real key and deployment. See `docs/VALIDATION.md` and `docs/DEPLOYMENT.md` before public release.

Data attribution: [Powered by CoinGecko API](https://www.coingecko.com/en/api).

References: [Top pools by token address](https://docs.coingecko.com/reference/top-pools-contract-address), [Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address).

Historical research and reporting only. Not investment advice. No reuse licence is granted by this draft; confirm competition and third-party terms before publication.
