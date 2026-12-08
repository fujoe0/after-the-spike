# Rebuild validation

- `npm test`: 20 passing tests for mint validation, completed windows, duplicate and malformed candles, return arithmetic, highest observed close, equal-half volume, missing data, pool side, provider authentication, redirect rejection, rate limits, mocked full replay and benchmark failure.
- Local HTTP smoke test: homepage, configuration, synthetic replay and live-disabled response verified with a Node HTTP client.
- Offline Chromium UI harness: desktop and mobile viewport, sample warning, playback/restart, formula expansion, PNG/JSON/CSV downloads and error handling. The browser was unable to navigate to the local server due to an environment restriction, so the UI was tested using the exact HTML/CSS/JS and mocked same-origin responses. This is not a live browser-to-provider test.
- Original JUP export: independent calculation cross-check recorded separately; no provider data file is included in the rebuild.
- Pending: real API authentication, live historical replay and actual phone sharing on the new deployment, external user testing, public data-use review and release security review.

## V2.1 (8 December 2026)

- 23/23 automated tests passed on Node.js 22.16.0. Added tests for missing versus zero volume, half-window coverage and positive USD returns that underperform SOL.
- Offline Chromium checks passed for BONK/WIF presets, readable calculation labels, report card generation and PNG download, and a 390px viewport without horizontal overflow. Local HTTP configuration endpoint responded; browser-to-localhost navigation was blocked by the test environment, so the browser checks used synthetic responses.
- User-tested V2 on Windows: 20/20 tests, live connection, JUP 24h (23/24 token hours), BONK 48h (45/48), WIF 72h (72/72), PNG download. WIF reported volume fell 61.64% between equal 36-hour halves; arithmetic agreed with displayed inputs. These are observed application results, not independent provider-data verification.
- V2.1 live API verification and public deployment remain pending. No provider dataset is bundled.

## Display-only Worker review (8 December 2026)

- All 28 Node tests passed, including checks on the summary fields, PNG contents, sample rate limit, disabled live routes and mocked provider.
- Wrangler 4.172.0 built the Worker with seven public assets. The bundle uses the assets and rate limiter bindings.
- Requests to the local Workers runtime returned the two policy pages, a summary and two PNG charts. Both live routes returned HTTP 503. The raw export paths and private source paths checked returned HTTP 404.
- An isolated Chromium session exercised the agreement form, playback, expanded calculation and PNG download at desktop (1280 px) and mobile (390 px) widths. Both viewports rendered without horizontal overflow. All replay requests stayed on the local origin.
