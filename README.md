# After the Spike

**What price alone leaves out.**

After the Spike turns a Solana token's movement into a dated, inspectable market report. Compare its price path with SOL, examine trading activity, and trace each finding to its calculation and source.

Built by **Joseph Sanni / Fujoe** for **Long Tail 2026 — Analytics, Data & Media**.

- [Hosted app](https://after-the-spike-preview.joesanni7.workers.dev/)
- [Validation](docs/VALIDATION.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Submission preparation](docs/SUBMISSION-DRAFT.md)

## Why this exists

A token's percentage gain is only part of a move. It may have gained less than SOL, finished below its highest hourly close, or traded on lower volume in the latter half of the window. After the Spike brings those comparisons together for writers, researchers and Solana market observers who need a clear report they can check.

## Try it

1. Open the hosted app and review its user agreement and privacy policy.
2. Choose JUP, WIF, BONK or SOL, or paste another Solana token mint.
3. Select 24, 48 or 72 hours. Leave the UTC end time blank for the latest completed hour, or set a historical end time.
4. Build the replay. Reveal the hourly price path and expand the calculations behind the four full-window results.
5. Generate a report card or copy its factual caption. Source credit, time window and coverage stay with the report.

The synthetic example is a separate, clearly labelled demonstration. If live access is unavailable, the app explains that state rather than substituting synthetic results.

## How CoinGecko API is used

CoinGecko is the data source for the live product. The server uses its Pro API to select a Solana token pool, retrieve completed hourly OHLCV observations for that pool, and retrieve matching SOL/USDC observations:

- `/onchain/networks/solana/tokens/{mint}/pools`
- `/onchain/networks/solana/pools/{pool}/ohlcv/hour`

The connection check uses `/simple/price?ids=solana&vs_currencies=usd`. The key stays in a server secret and is sent only in the `x-cg-pro-api-key` header to the fixed HTTPS provider origin. It is absent from browser code, share links and report images.

The hosted app returns analytical findings and rendered charts. It does not expose a general API proxy or offer reusable provider datasets for download. Live figures and derived reports carry **Data by CoinGecko API** / **Powered by CoinGecko API** attribution and a source link.

## How Solana is used

The app analyses **Solana onchain pool data**. Inputs are validated 32-byte Solana mint addresses. Each replay records its selected DEX pool and token side, and compares the token with a declared SOL/USDC benchmark pool over matching timestamps.

No wallet connection or transaction is necessary for this research workflow. Solana is the source of the onchain market activity being analysed.

## What was built during the hackathon

After the Spike was developed for the 1–15 December 2026 build window. The standalone repository history starts on 8 December. Work includes the calculation engine, Solana/CoinGecko adapter, responsive interface, tests, Cloudflare deployment and live Worker release preparation on 12 December.

This is the standalone application. It does not export credentials or private source from the earlier ChatGPT Site prototype.

## Run the Cloudflare application locally

Use **Node.js 22 or later** and npm. There are no third-party application runtime dependencies. Wrangler is fetched from the official npm registry at the documented version.

```sh
npm ci
npm test
cp .dev.vars.example .dev.vars
npx --yes wrangler@4.172.0 dev --local --ip 127.0.0.1 --port 8787
```

On Windows PowerShell, use `Copy-Item .dev.vars.example .dev.vars` for the copy step. Open `http://127.0.0.1:8787`.

The synthetic example works without a key. To test live replays, enter your own CoinGecko Pro/Analyst key in the ignored `.dev.vars` file. Do not commit it. The [deployment guide](docs/DEPLOYMENT.md) describes the hosted secret and quota settings.

### Original local Node workflow

The earlier local application remains available for reproducibility:

```sh
cp .env.example .env
npm start
```

Open `http://127.0.0.1:3000`. This serves the earlier `public/` interface. The current public deployment serves the Worker interface in `preview-public/`. Both environment examples contain empty credential values.

## Four questions, four calculations

| Question | Calculation |
| --- | --- |
| How did the token move in USD? | `100 × (final close / starting open − 1)` |
| How did it perform relative to SOL? | `100 × ((token final / token start) / (SOL final / SOL start) − 1)` |
| Where did it finish relative to its highest observed hourly close? | `100 × (final close / highest hourly close − 1)` |
| How did volume change between equal halves? | `100 × (second-half volume / first-half volume − 1)` |

A token moving from $1 to $1.50 while SOL moves from $100 to $120 has a 50% USD return and **25% relative outperformance**, not 30%. The tests include this reference calculation.

Missing observations remain gaps. Missing endpoints make the relevant return unavailable. Volume comparisons require complete observations in both halves and a nonzero first-half total. The highest hourly close is not an intrahour high or maximum drawdown.

Pool selection uses current reported reserves among up to 20 returned pools. It does not establish which pool was historically dominant. A window link fixes the token and period, not an immutable provider response. Playback reveals the rendered path; full-window figures remain fixed.

## Architecture

| Component | Purpose |
| --- | --- |
| `preview-public/` | Responsive app, policies and report-card export |
| `src/entry.mjs` | Cloudflare entry point and Durable Object export |
| `src/worker.mjs` | Same-origin routes, static assets and client limits |
| `src/replay-gateway.mjs` | Shared provider budget and short-lived report cache |
| `src/coingecko.mjs` | Fixed-origin provider adapter and token-side validation |
| `src/replay.mjs` | Deterministic alignment and calculations |
| `src/display-replay.mjs` | Display findings, provenance and rendered charts |
| `tests/` | Arithmetic, missing-data, provider and Worker tests |

No visitor account, wallet, advertising tracker or visitor database is required.

## Release verification

The illustrative deployment passed all 28 tests in Cloudflare on 12 December. The live release currently passes **41 automated tests**, including configuration, provider errors, shared quotas, missing observations and chart expiry. See [VALIDATION.md](docs/VALIDATION.md) for scope and pending checks.

Production live authentication, three actual historical replay checks, final screenshots and the public demo video must be verified before marking the submission complete. Synthetic or mocked-provider tests are not live-market verification.

## References

- [CoinGecko API](https://www.coingecko.com/en/api)
- [Top pools by token address](https://docs.coingecko.com/reference/top-pools-contract-address)
- [Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)
- [Attribution guide](https://brand.coingecko.com/resources/attribution-guide)
- [Official Analytics, Data & Media track](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/)

Historical analysis only; no investment recommendation or prediction is made. The public source does not grant rights to CoinGecko data, marks or API access.
