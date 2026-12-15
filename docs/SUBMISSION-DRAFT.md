# After the Spike — submission draft

Research checked on 12 December 2026; handoff status updated on 15 December 2026. This document prepares the submission; it does not record a submitted entry.

## Current handoff — 15 December 2026

- **Live app:** https://after-the-spike-preview.fujoe.workers.dev/
- **Public repository:** https://github.com/fujoe0/after-the-spike
- **Published X demo — 72 seconds:** https://x.com/fujoe_/status/2132110223670480915

The builder has published the updated 72-second demo film. It supersedes the earlier walkthrough and the 2:35 recording plan below. Completed release evidence is recorded in the [README](../README.md#release-verification) and [VALIDATION.md](VALIDATION.md); the older pre-release table below is retained as history.

**Still unconfirmed:** the organizer tags on the published X post and the final competition submission receipt. The required X guidance is **@coingecko_api** and **@superteam**; publication of the demo alone does not confirm that both tags are present.

## Official requirements and dates

The [official event page](https://superteam.fun/earn/hackathon/long-tail/) gives a **1–15 December 2026** build window and **22 December** results. The organizer-linked [Builder Kit submission checklist](https://faint-thicket-5vqq.here.now/start/index.html) explicitly sets the submission deadline at **15 December 2026, 23:59 UTC**, which is **16 December, 00:59 Lagos time**. Complete the entry earlier on 15 December in Lagos. This differs from the API-access deadline below.

Requirements from the [Analytics, Data & Media listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/):

- Working app/demo, public GitHub repository, publicly viewable video of at most three minutes (YouTube, Loom or X).
- README setup, safe `.env.example`, CoinGecko-use and Solana-use explanations, two to four screenshots/GIFs; identify work from 1 December when extending an existing project.
- Meaningful CoinGecko data and Solana use, visible attribution, no exposed keys or fabricated results. Submit the working generator with sample output. **One project, one track; different projects may be entered in different tracks.**

Solana onchain data qualifies; wallets/transactions are optional. Judging covers usefulness, data use, execution, integration, design and accurate/original insight. X guidance: tag **@coingecko_api** and **@superteam**. No minimum post count was stated.

The Builder Kit includes having posted on X with both tags in its before-submission checklist. The demo post has now been published; whether that post includes both organizer tags still needs checking.

The Analyst-access claim cutoff is **12 December, 23:59 UTC** (**13 December, 00:59 Lagos**); access ends **31 December 2026**. The project already has an issued key; do not request another.

Use explicit README headings: `How CoinGecko API is used`, `How Solana is used`, and a dated hackathon-work section. Add the deployed app and demo links at the top.

## Public display and analytical report cards

[CoinGecko's official licensing clarification](https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses) permits paid-plan public charts and analytics with attribution. FAQ 11 expressly permits research containing limited market figures alongside original analysis or derived comparisons. FAQ 13 says clearly dated reports published during the subscription may remain after access ends. Standard rights do not cover reusable dataset distribution, raw-feed resale or API sublicensing. Selected or reformatted fields are not automatically exempt.

**Application to this project:** retain public analytical charts, limited explanatory figures and dated PNG report cards. Keep a generic data proxy and bulk raw CSV/JSON distribution out of the public product. This is an implementation interpretation of the cited guidance, not a claim that every possible export is covered. Ordinary public display does not require a blanket custom-license approval gate.

The [attribution guide](https://brand.coingecko.com/resources/attribution-guide) accepts **Powered by CoinGecko API**, linked to `https://www.coingecko.com/en/api`, for both market and onchain data. Put a legible credit near the chart/report and include a readable source URL on exported images. Do not imply endorsement.

The [API terms](https://www.coingecko.com/en/api_terms), especially sections 4, 6 and 7, govern plan scope, attribution, caching and public-product policies. Use a short cache, protect credentials, and maintain an accessible user agreement and privacy policy. The terms call for refreshing display caches at least every 24 hours, protecting stored data and deleting stored provider data on termination, subject to the published-report clarification above. These conditions do not require replacing analytical functionality with synthetic-only output.

## Historical pre-release implementation review — superseded

This table records the source and documentation inspected before release integration. Its outstanding-evidence column is historical, not the current release checklist. See the [README release verification](../README.md#release-verification) and [VALIDATION.md](VALIDATION.md) for completed production observations and remaining limits. This handoff update is not a new production test.

| Item | Verified in source at this review | Release evidence still needed |
| --- | --- | --- |
| Live provider adapter | Server-only CoinGecko Pro requests; Solana token-pool lookup and hourly OHLCV; SOL benchmark | Successful authenticated replay on the public deployment |
| Analysis | 24/48/72-hour windows; token/SOL relative return; end versus highest hourly close; equal-half volume comparison; gap handling | Check actual returned figures on the final public URL |
| Original Node interface | Replay, scrubbing, formulas, source receipts, report cards and caption/window links | Confirm the final published interface retains these features |
| Existing Worker | An illustrative-only deployment path existed in the reviewed source | The illustrative preview alone is not the live-data submission |
| Credentials | `.env.example` contains placeholders; adapter sends the key in a server-side header | Final repository/history scan and hosted secret verification |
| Documentation | Setup and method explanations exist | Final README sections, current links and 2–4 actual screenshots |
| Demo and submission | Copy and recording plan below are prepared | Hosted video URL and final submission receipt |

Do not describe immutable saved reports, streaming ticks, historical liquidity leadership, wallet execution or predictive signals as implemented features. The current method selects one pool using current pool information and reconstructs completed hourly observations. A replay link fixes a requested token/window; it does not freeze the provider response.

## Submission fields

| Field | Prepared value |
| --- | --- |
| Project | After the Spike |
| Track | Analytics, Data & Media |
| Builder | Joseph Sanni / Fujoe |
| Short description | Turn a Solana token move into an explained, dated visual report. |
| Live app | https://after-the-spike-preview.fujoe.workers.dev/ |
| Public GitHub repository | https://github.com/fujoe0/after-the-spike |
| Demo video | https://x.com/fujoe_/status/2132110223670480915 — published 72-second film |

### Project description

After the Spike helps Solana researchers, writers and market observers explain a token move beyond its headline percentage. Choose a token and a 24-, 48- or 72-hour window to compare its USD performance with SOL, see where it finished relative to its highest hourly close, and examine changes in trading volume.

The replay brings those four perspectives into one visual account. Calculations include their inputs, observation coverage, selected pool and retrieval time, so readers can inspect how each statement was produced. A dated report card and factual caption turn the analysis into a concise shareable explanation.

The tool describes observed price and volume behavior in one selected pool. Missing data stays visible. It does not invent a cause for the move or predict what comes next.

### How CoinGecko API is used

The server uses CoinGecko's Solana token-pool lookup to identify a pool and its token side, then requests completed hourly OHLCV for that pool and a declared SOL/USDC benchmark. The calculation layer normalizes timestamps, preserves missing observations, and derives the displayed comparisons. CoinGecko powers the analysis, rather than merely providing a decorative price widget. The API key remains on the server.

### How Solana is used

The input is a Solana token mint. The replay is built from actual Solana DEX pool observations and compares the selected token with SOL over matching timestamps. The source view identifies the token mint and both pools. This is an onchain-data research application; it does not require users to connect a wallet or submit a transaction.

### Hackathon work statement

The December 2026 work includes the replay interface, deterministic comparison calculations, server-only CoinGecko integration, source/coverage presentation, analytical report-card generation, validation and deployment. Before submission, align this statement with the final commit history and explicitly identify any component that predates 1 December. Do not claim an earlier component was newly built.

## Historical demo plan — target 2 minutes 35 seconds (superseded)

This earlier recording plan and its voiceover script are retained for reference. The submission uses the [published 72-second film](https://x.com/fujoe_/status/2132110223670480915), an animated tour of actual app captures, rather than this planned recording.

Record the actual released app with real provider data. Choose the token and period after checking their returned observations. Keep the token and SOL labels readable throughout.

| Time | On screen | Narration direction |
| --- | --- | --- |
| 0:00–0:18 | App title and one completed report | A price spike is easy to notice. Understanding how it held up takes more context. |
| 0:18–0:40 | Select token mint and window; generate replay | Show the real input and live request. Explain the selected pool and time window. |
| 0:40–1:10 | Replay chart and token/SOL comparison | Explain USD return versus performance measured in SOL using the actual result. |
| 1:10–1:35 | Remaining metrics | Explain final price versus highest hourly close and volume in equal halves. Do not call volume net inflow. |
| 1:35–1:58 | Formula, coverage and sources | Open one calculation. Show its inputs, missing-data treatment and source timestamp. |
| 1:58–2:22 | Generate and download a report card | Show the dated visual explanation, prominent pair labels and attribution. |
| 2:22–2:35 | App/repository links | Name the intended reader and close on the value of a traceable market explanation. |

Use authentic screen footage. If a synthetic sample appears, leave its illustrative label visible and explain it. A failure or incomplete window is valid evidence of handling limitations; do not replace it with fabricated market results.

### Historical voiceover script — not used in the published film

The script below avoids numerical claims that would need rewriting when a different live window is recorded. Speak at a comfortable pace, leaving room to show each interaction. Target approximately 2:35; trim pauses before cutting evidence.

**0:00–0:18 — The purpose**

After a token spikes, there are several questions worth asking. Did it outperform SOL? How much of the move held? And did trading activity hold up? After the Spike brings those questions into one traceable replay for Solana researchers, writers and market observers.

**0:18–0:40 — Build a replay**

I start with a Solana token mint and choose the period I want to examine. The application finds a trading pool and requests its hourly observations from CoinGecko, alongside a SOL benchmark. The selected token, pool and time window stay visible as I explore the result.

**0:40–1:10 — Read the move**

The chart puts the token and SOL on the same starting scale, so their paths can be compared. I can play the window or move through it myself. The first result shows the token's USD change. The next measures its performance relative to SOL using matching return ratios. Those are different perspectives on the same move.

**1:10–1:35 — Add the other two layers**

This result shows where the token finished relative to its highest observed hourly close. The volume comparison uses equal halves of the selected window. It describes reported trading activity; it does not establish net money flowing into the token. Each label states exactly what is being measured.

**1:35–1:58 — Inspect the evidence**

I can open a calculation to see its formula and inputs. Coverage shows how many observations were available, while the source section identifies the pools and retrieval time. Missing observations remain missing. If the required evidence is unavailable, the tool shows that limitation instead of inventing a result.

**1:58–2:22 — Make the report**

Once I have checked the replay, I generate a report card. The token and SOL are clearly identified, and the period, analytical findings and source attribution travel with the image. I can download the card, copy a factual caption or keep a link to the selected window.

**2:22–2:35 — Close**

That is After the Spike: four layers, one move. A clear visual explanation, with calculations readers can inspect. Built with CoinGecko's Solana onchain data for the Long Tail Analytics, Data and Media track.

## Earlier X post options — retained for reference

The builder's published demo post is linked in the current handoff above. These alternative captions remain unpublished reference options; their inclusion of both organizer tags does not verify the tags on the actual post.

Use one after the public app has passed its release check. Replace `LIVE_URL` with the verified app address. Counts below include both tags, line breaks and a 23-character URL allowance, following [X's link-counting rule](https://help.x.com/en/using-x/how-to-post-a-link); each stays below the standard 280-character limit. No real market percentages are claimed.

### Option 1 — campaign line (241 characters with URL)

```text
Four layers, one move.

After the Spike turns Solana token moves into visual reports: USD return, performance against SOL, distance from the highest hourly close, and volume changes.

Try it: LIVE_URL
@coingecko_api @superteam
```

### Option 2 — personal builder voice (230 characters with URL)

```text
I built After the Spike to make Solana market moves easier to explain.

Choose a token and a time window. Replay the move, inspect the calculations and export a dated report card.

LIVE_URL
@coingecko_api @superteam
```

### Option 3 — lead with the insight (246 characters with URL)

```text
Did the token outperform SOL? How much of the move held? Did trading activity hold up?

After the Spike puts those questions into one visual replay, with calculations and sources you can inspect.

LIVE_URL
@coingecko_api @superteam
```

Suggested attachment: the strongest real report card with large token/SOL labels, or a short screen recording from the final demo. Keep numerical claims consistent with the attached period.

## Suggested screenshot set

1. A completed real replay showing the token/SOL comparison and period.
2. The four comparisons with one expanded calculation.
3. The source/coverage section with the API key absent.
4. A dated analytical report card with source attribution.

## Final handoff

The live application, public repository and published 72-second demo are linked above. Review the completed form against the Analytics, Data & Media track, confirm the published X post contains the organizer tags, and retain the final submission receipt. **Final competition submission remains unconfirmed and is still for the user to complete.** No X post was changed and no competition form was submitted by this documentation update.
