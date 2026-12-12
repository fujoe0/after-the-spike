# Release validation

Updated 12 December 2026. This log separates automated evidence from actual provider and browser verification.

## Automated release checks

- **42/42 Node tests passed**, with zero failures or skipped tests, after the production fetch-receiver fix on 12 December.
- Tests cover Solana mint validation, completed UTC windows, malformed/duplicate/missing candles, return arithmetic, quote-side pools, missing and zero volume, provider failure and unavailable SOL benchmark.
- Live Worker tests cover missing credentials, disabled mode, missing bindings, Worker-to-gateway routing, selected display fields, PNG output, invalid arguments before provider access, persistent global quotas, concurrent coalescing, cache expiry, concurrency limits and disabled raw exports.
- Syntax checks pass for the frontend and all new backend modules.
- Frontend HTML/JavaScript inspection found no missing literal ID references or duplicate IDs.
- An independent read-only frontend review found a report-card race during changing replays, long-symbol layout collisions and a cancellation-message issue. All three were corrected; frontend syntax and ID consistency checks passed again.

### Production fetch-receiver regression

The first live connection attempt returned “CoinGecko did not respond. Try again shortly.” The gateway had stored ambient `fetch` on an instance and invoked it as `this.fetcher(...)`. Cloudflare's runtime rejects the unrelated receiver before outbound I/O; the provider adapter's catch block hid that distinction behind the generic connection message. Node's native fetch and the existing arrow-function mocks did not expose the runtime requirement.

The repair invokes the constructor's lexical `fetcher(url, options)` directly. A new regression uses an ordinary async provider function that rejects an unrelated receiver, then exercises both the connection check and full replay. It failed against the old code with HTTP 502 and passed after the fix. The complete suite then passed all 42 tests.

References: [Cloudflare's receiver-error documentation](https://developers.cloudflare.com/workers/observability/errors/#illegal-invocation-errors) and the [workerd reproduction of this exact call pattern](https://github.com/cloudflare/workerd/issues/6904).

## Source and credential review

The four existing branches were inspected before release preparation. They share seven unique commits. All **48 unique historical text-file versions** were scanned for common CoinGecko, GitHub, AWS and private-key patterns plus long credential assignments. No matching credentials were detected. The only environment file in that history is the empty `.env.example`.

This is a pattern-based review of the repository's reachable branch history, not a guarantee that every possible secret format can be detected. The final release text files were also scanned after the receiver fix and evidence updates; no matching credentials were detected.

The local starting point was a pinned, Git-blob-verified source snapshot, not a local `git clone`. Cloudflare's build checks run after it clones the connected repository.

## Already verified: illustrative deployment

On 12 December, Cloudflare cloned commit `31626514a4a14ead284f64da8024ff6bc4b4c08c`, passed 28/28 tests and deployed version `d64f3fa2-d396-4bcd-8554-18f97212b671`. The homepage and policy pages loaded without browser errors. That deployment was illustrative-only.

## Successful live deployment and provider observations

Cloudflare successfully deployed the live Worker, SQLite Durable Object migration and required bindings. The production encrypted `COINGECKO_API_KEY` binding was present; its value was not inspected. Following deployment of the receiver fix in commit `92cdc17`, the public application displayed **“CoinGecko connection verified. Choose a token and build a replay.”**

The following real provider replays were then inspected in the connected browser on 12 December. The selected token, pool/source information, UTC period, coverage, retrieval time and available formula inputs were checked in the interface. These are observations from the deployed product, separate from synthetic and mocked-provider tests.

| Replay | Observed coverage | Observed result |
| --- | --- | --- |
| JUP, 24 hours | 22/24 token hours | A missing endpoint and incomplete volume caused affected comparisons to be withheld. No replacement candles or invented volume result appeared. |
| BONK, 48 hours | 43/48 token hours; 48/48 SOL hours | +0.84% USD return, +5.79% relative performance and −1.15% end versus highest hourly close. The incomplete volume comparison was withheld. |
| WIF, 72 hours | 72/72 token hours; 72/72 SOL hours | −3.88% USD return, −0.14% relative performance, −5.53% end versus highest hourly close and −29.62% volume change. |

All three windows ended at **12 December 2026, 02:00 UTC**. JUP covered 11–12 December and was retrieved at 02:20:52.431 UTC; BONK covered 10–12 December and was retrieved at 02:22:30.870 UTC; WIF covered 9–12 December and was retrieved at 02:23:35.119 UTC.

These figures describe the inspected requests, not a continuously current quote. Later requests may return different values or coverage.

### Independent arithmetic from displayed inputs

The observed scalar inputs were recomputed independently using decimal arithmetic, without making new provider calls or treating a downloaded raw dataset as evidence.

| Replay | Displayed inputs used |
| --- | --- |
| WIF | Token start `0.1188803674`, end `0.1142713837`, highest hourly close `0.1209559474`; SOL start `59.911544`, end `57.670943`; first-half volume `510474.507536`, second-half volume `359284.076158`. |
| BONK | Token start `0.0000018741`, end `0.0000018899`, highest hourly close `0.0000019118`; SOL start `60.502972`, end `57.670943`. |

| Calculation | Independently recomputed percentage | Displayed percentage | Assessment |
| --- | --- | --- | --- |
| WIF USD return | −3.8769931493% | −3.88% | Agrees when rounded to two decimals. |
| WIF relative performance | −0.1424728854% | −0.14% | Agrees when rounded to two decimals. |
| WIF end versus highest hourly close | −5.5264448286% | −5.53% | Agrees when rounded to two decimals. |
| WIF volume change | −29.6176261784% | −29.62% | Agrees when rounded to two decimals. |
| BONK USD return | +0.8430713409% | +0.84% | Agrees when rounded to two decimals. |
| BONK relative performance | +5.7951405742% | +5.79% | Consistent within the precision of the displayed inputs; see below. |
| BONK end versus highest hourly close | −1.1455173135% | −1.15% | Agrees when rounded to two decimals. |

The rounded BONK inputs alone produce +5.80% to two decimals. Allowing each input to vary by half its last displayed digit gives a possible relative result of approximately **+5.7895174% to +5.8007640%**, which includes values that display as +5.79%. This is a precision-qualified agreement, not an exact reproduction from full-precision provider values. The WIF figures reproduce every displayed result at two decimals.

## Browser verification

- The live report, chart reveal and expanded calculations worked in the desktop browser. Full-window metrics stayed fixed during chart reveal.
- The actual PNG report-card preview was generated successfully with the selected token/SOL labels and source attribution.
- Caption and window-link controls displayed their success feedback. This records observed application feedback, not an independent clipboard round-trip.
- A **390px viewport override** was inspected. The measured document content width was **375px**, with no horizontal overflow. This was a browser viewport check, not a physical-device test.
- **Completed PNG file download is not independently verified.** The browser download APIs timed out, and the browser's internal downloads page was blocked by tool policy. A successfully rendered report preview does not establish that the downloaded file reached disk.

## Remaining submission deliverables

- [ ] Independently confirm completion of the PNG download and inspect the saved image.
- [x] Four actual production screenshots are included in the README: replay, calculation/volume, source record and generated report preview.
- [ ] Make the reviewed repository public after authorization and verify signed-out access to its runnable default branch. The complete source is already on `main`; public visibility is a separate check.
- [ ] Record and host a publicly viewable demo of no more than three minutes, then verify its link.
- [ ] Publish the selected X post and complete the final Superteam submission, retaining their public link and confirmation receipt.

The production connection and real replay checks are complete. Do not mark the whole submission ready until the remaining download, media and public-access checks are completed. X publishing and final Superteam submission remain separate final actions.

## Historical local evidence

The earlier V2 application was user-tested on Windows on 8 December: connection, JUP 24h (23/24 token hours), BONK 48h (45/48) and WIF 72h (72/72), plus PNG download. These observations belong to the earlier local application and do not establish that the new hosted live release works.

The calculation engine also has an independently checked reference: token $1→$1.50 and SOL $100→$120 produce 50% token return, 20% SOL return and 25% relative outperformance. Missing timestamps are not filled, and volume changes compare equal halves rather than periods around the price peak.
