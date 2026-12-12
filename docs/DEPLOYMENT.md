# Deployment and submission gates

1. Keep the existing private Site unchanged. Import this clean rebuild into the private GitHub repository and run `npm ci && npm test` from a clean clone.
2. Choose a Node.js 22-compatible host. Run `npm start` and set `PORT` to the platform's port. For container hosts, use `HOST=0.0.0.0`.
3. Add the CoinGecko key using the host's private environment-variable settings. Do not copy the original Site's credential into a repository. Rotate a key if it may have been exposed.
4. The server binds to loopback by default. On a non-loopback host, live data remains disabled unless `ALLOW_PUBLIC_LIVE=true`. Only enable this after confirming the applicable CoinGecko terms for public display, retention and derived reports. A loopback server must not be exposed through a reverse proxy before the same review.
5. Keep `ENABLE_RAW_EXPORTS=false` for public use. This setting only enables live raw JSON/CSV downloads in a loopback session; the browser necessarily receives observations for chart rendering, so disabling downloads is not a substitute for licensing review.
6. Before public access, verify rate limits against the actual plan. The current single-process server has a 60-second in-memory cache, in-flight request coalescing, four requests/minute per socket IP, twelve uncached requests/minute globally, and a six-request concurrency cap. Use platform-level authentication or throttling as appropriate. Do not trust arbitrary forwarded IP headers. Use HTTPS on the public host.
7. Test connection and at least three real historical windows, including a missing-data case. Verify token identity, pool side, SOL benchmark, timestamps, calculations and mobile exports. Capture actual product footage for the demo; the synthetic sample must not be presented as a real event.
8. Scan the full repository and history for credentials before making it public. Confirm code/asset licensing, data attribution and hackathon requirements. Check the public URL in a signed-out browser. Complete the demo video and submission only after the release gates pass.

The standalone rebuild does not implement immutable saved replay links, historical pool discovery or persistent storage. These were not part of the verified original workflow and are not promised in the submission.

## Render staging settings (proposed)

Use a new Web Service linked to the private GitHub repository and branch `rebuild-v2.1`. Select Node, root directory blank, build command `npm ci && npm test`, start command `npm start`, health check path `/api/config`. Choose Free if available. Configure `HOST=0.0.0.0`, keep `ENABLE_RAW_EXPORTS=false` and `ALLOW_PUBLIC_LIVE=false`. Render supplies the port. Do not add the live key or enable public live access until the data-use review and user approval are complete. An illustrative-only staging URL can be used for smoke testing; it is not a live-data demo. Free services may sleep or have resource limits. Check the host's current plan terms before creating the service.

## Cloudflare Workers illustrative preview

The `cloudflare-illustrative-preview` branch uses `src/worker.mjs` and serves only
`preview-public/` as static assets. Run `npm ci && npm test`, then
`npx --yes wrangler@4.172.0 deploy --dry-run` to verify the bundle. Use Workers Free and
the Cloudflare-provided workers.dev hostname. Keep credentials out of build and
runtime settings. The preview has no provider request path, and its config always
disables live data and raw live exports. The local Node entry point remains
available for existing local workflows.

The illustrative sample uses a Cloudflare rate limiting binding at 30 requests
per minute per client IP in each Cloudflare location. The counters are approximate.
This limit protects the sample endpoint and is unsuitable as a global provider
quota. Live publication requires data-use review, user approval and separate
quota controls before adding any provider credential.

### Workers Builds configuration

Configured on 12 December 2026 for the existing `after-the-spike-preview` Worker:

| Setting | Value |
| --- | --- |
| Repository | `fujoe0/after-the-spike` |
| Production branch | `cloudflare-illustrative-preview` |
| Root directory | `/` |
| Build command | `npm ci && npm test` |
| Deploy command | `npx --yes wrangler@4.172.0 deploy` |
| Preview builds for other branches | Disabled |

Pushes to this branch run the test suite before deployment. Connecting an existing
Worker does not itself deploy the current branch; a subsequent commit starts the
first build. Confirm the resulting commit, build status and active deployment in
Cloudflare before treating an update as published.

The public preview address is
https://after-the-spike-preview.joesanni7.workers.dev.
It remains a synthetic demonstration, without a CoinGecko credential or live
market requests. Do not use `main` (the documentation-only branch) as the production
branch for this Worker.
