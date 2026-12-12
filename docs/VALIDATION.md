# Release validation

Updated 12 December 2026. This log separates automated evidence from actual provider and browser verification.

## Live Worker release candidate

- **41/41 Node tests passed**, with zero failures or skipped tests, on the release source prepared on 12 December.
- Tests cover Solana mint validation, completed UTC windows, malformed/duplicate/missing candles, return arithmetic, quote-side pools, missing and zero volume, provider failure and unavailable SOL benchmark.
- Live Worker tests cover missing credentials, disabled mode, missing bindings, Worker-to-gateway routing, selected display fields, PNG output, invalid arguments before provider access, persistent global quotas, concurrent coalescing, cache expiry, concurrency limits and disabled raw exports.
- Syntax checks pass for the frontend and all new backend modules.
- Frontend HTML/JavaScript inspection found no missing literal ID references or duplicate IDs.
- An independent read-only frontend review found a report-card race during changing replays, long-symbol layout collisions and a cancellation-message issue. All three were corrected; frontend syntax and ID consistency checks passed again.

## Source and credential review

The four existing branches were inspected before release preparation. They share seven unique commits. All **48 unique historical text-file versions** were scanned for common CoinGecko, GitHub, AWS and private-key patterns plus long credential assignments. No matching credentials were detected. The only environment file in that history is the empty `.env.example`.

This is a pattern-based review of the repository's reachable branch history, not a guarantee that every possible secret format can be detected. A final scan of the release files is required before public visibility is changed.

The local starting point was a pinned, Git-blob-verified source snapshot, not a local `git clone`. Cloudflare's build checks run after it clones the connected repository.

## Already verified: illustrative deployment

On 12 December, Cloudflare cloned commit `31626514a4a14ead284f64da8024ff6bc4b4c08c`, passed 28/28 tests and deployed version `d64f3fa2-d396-4bcd-8554-18f97212b671`. The homepage and policy pages loaded without browser errors. That deployment was illustrative-only.

## Pending for the live release

- [ ] Cloudflare successfully bundles and deploys the live Worker and SQLite Durable Object migration.
- [ ] The operator adds the existing CoinGecko key as an encrypted production secret.
- [ ] Actual provider connection succeeds on the public host.
- [ ] JUP 24h, BONK 48h and WIF 72h replays are checked against the displayed sources, timestamps and calculation inputs.
- [ ] Missing-data reporting is confirmed using an actual incomplete window if available; mocked coverage remains recorded separately.
- [ ] Desktop and 390px mobile layouts, chart reveal, calculation expansion and PNG download are checked on the new public deployment.
- [ ] Two to four screenshots are added to the README.
- [ ] The public repository's default branch contains the runnable release.
- [ ] A publicly viewable demo of no more than three minutes is recorded from the working product.

Do not mark the submission ready until the live-data and deliverable checks are completed. X publishing and final Superteam submission are separate final actions.

## Historical local evidence

The earlier V2 application was user-tested on Windows on 8 December: connection, JUP 24h (23/24 token hours), BONK 48h (45/48) and WIF 72h (72/72), plus PNG download. These observations belong to the earlier local application and do not establish that the new hosted live release works.

The calculation engine also has an independently checked reference: token $1→$1.50 and SOL $100→$120 produce 50% token return, 20% SOL return and 25% relative outperformance. Missing timestamps are not filled, and volume changes compare equal halves rather than periods around the price peak.
