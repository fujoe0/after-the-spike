# Deployment

## Current Cloudflare application

- Worker: `after-the-spike-preview`
- URL: https://after-the-spike-preview.joesanni7.workers.dev/
- Repository: `fujoe0/after-the-spike`
- Connected production branch: `cloudflare-illustrative-preview`
- Root directory: `/`
- Build command: `npm ci && npm test`
- Deploy command: `npx --yes wrangler@4.172.0 deploy`
- Builds for other branches: disabled

The name retains `preview` to preserve the established URL. The release supports live mode after the server secret is configured.

## Server secret

Add `COINGECKO_API_KEY` as a **Secret** in the Worker's production variables and secrets. Paste the existing CoinGecko Pro/Analyst key there, not in source or a build log. Keep it out of ordinary text variables, client code, URLs and `.env.example`.

`wrangler.jsonc` sets `ALLOW_PUBLIC_LIVE=true` for this release. Both the switch and a non-empty key are required. Missing credentials leave live mode disabled and keep the separately labelled synthetic example available.

The original ChatGPT Site stores an encrypted secret called `CoinGecko`; that value is not automatically available to this Worker. The operator must add the existing key directly to Cloudflare.

## Runtime bindings

The checked configuration includes:

- Static assets from `preview-public/`, bound as `ASSETS`.
- `SAMPLE_RATE_LIMITER`: 30 requests per minute per client IP at each Cloudflare location.
- `LIVE_RATE_LIMITER`: 4 connection/replay requests per minute per client IP at each location.
- `REPLAY_GATEWAY`: one named SQLite Durable Object that coordinates live provider work.
- A `replay-gateway-v1` SQLite migration for the `ReplayGateway` class exported by `src/entry.mjs`.

The client-IP limit is local to a Cloudflare location. The single gateway separately reserves provider calls against persistent global counters: 60 calls per minute and 10,000 per UTC day. Failed calls count. These are conservative application limits, not a statement of the user's current provider entitlement.

The gateway permits four concurrent uncached replays. It coalesces matching requests and caches a report for 60 seconds. Display summaries and rendered PNG charts are kept in memory for up to 10 minutes (maximum 64 reports); they may disappear earlier if the object restarts or the cache is full. The app explains expiry and asks the visitor to rebuild.

Only aggregate quota counters are persisted. The application does not persist raw provider observations or a visitor database. Cloudflare's platform operations are governed separately by its policies.

## Deployment verification

1. Run `npm ci && npm test`.
2. Push the tested source to the configured production branch. Cloudflare builds, tests and deploys it.
3. Confirm the expected Git commit and a successful build, then the active deployment at 100%.
4. Add the encrypted server secret, if it is not already configured.
5. Open the app, review the terms, check the provider connection and build JUP 24h, BONK 48h and WIF 72h replays.
6. Check the selected mint/pool, UTC range, coverage and displayed formula inputs. Independently recompute at least one return and one volume comparison.
7. Verify a deliberate invalid-input error, a visible missing-data case where available, report PNG generation, attribution and mobile layout.

Keep results in `docs/VALIDATION.md`. Do not describe a successful mock or synthetic replay as a real provider test.

## Local development

Use Node.js 22 or newer:

```sh
npm ci
npm test
cp .dev.vars.example .dev.vars
npx --yes wrangler@4.172.0 dev --local --ip 127.0.0.1 --port 8787
```

The `.dev.vars` file is ignored. The safe `.dev.vars.example` is included. For the earlier Node workflow, copy `.env.example` to `.env` and run `npm start`.

## Data use and attribution

The public product presents analytical charts and original comparisons with source credit. Dated PNG reports include the window, source and coverage. It does not offer a reusable market dataset or general provider API access.

CoinGecko's official licensing FAQ describes public analytical display and dated research reports under its standard paid-plan rights. The actual key must remain covered by the user's active plan or the hackathon access terms. Complimentary Long Tail access ends on 31 December 2026; continued live access afterward needs valid provider access.

- https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses
- https://www.coingecko.com/en/api_terms
- https://brand.coingecko.com/resources/attribution-guide
- https://developers.cloudflare.com/durable-objects/platform/pricing/

To stop live requests, set `ALLOW_PUBLIC_LIVE=false` and deploy that configuration, or remove the server secret. The synthetic example remains separate.
