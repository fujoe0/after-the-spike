# Rebuild validation

- `npm test`: 20 passing tests for mint validation, completed windows, duplicate and malformed candles, return arithmetic, highest observed close, equal-half volume, missing data, pool side, provider authentication, redirect rejection, rate limits, mocked full replay and benchmark failure.
- Local HTTP smoke test: homepage, configuration, synthetic replay and live-disabled response verified with a Node HTTP client.
- Offline Chromium UI harness: desktop and mobile viewport, sample warning, playback/restart, formula expansion, PNG/JSON/CSV downloads and error handling. The browser was unable to navigate to the local server due to an environment restriction, so the UI was tested using the exact HTML/CSS/JS and mocked same-origin responses. This is not a live browser-to-provider test.
- Original JUP export: independent calculation cross-check recorded separately; no provider data file is included in the rebuild.
- Pending: real API authentication, live historical replay and actual phone sharing on the new deployment, external user testing, public data-use review and release security review.
