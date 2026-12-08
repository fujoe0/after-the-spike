# After the Spike

Evidence-backed Solana market replays powered by CoinGecko.

After the Spike helps researchers and creators replay token price movements, compare performance with SOL, and inspect the calculations and sources behind a visual market report.

Built by Joseph Sanni / Fujoe for the Long Tail hackathon, Analytics, Data & Media track.

> **Development status:** Private submission preparation. The original application source has not yet been imported into this repository. Local setup instructions and the public demo link will be added after the final build is verified.

## The replay

1. Select a Solana token mint and a historical window.
2. Retrieve hourly USD price and reported trading volume for a declared trading pool.
3. Compare the token with SOL over matching timestamps.
4. Inspect the return, highest hourly close, relative performance, trading activity and evidence.
5. Generate an attributed visual report.

## Methodology

Let P0 and P1 be the token's starting open and final close, S0 and S1 the matching SOL values, H the highest observed hourly close, and V1 and V2 the reported trading volumes in equal halves of the window.

| Measure | Calculation |
| --- | --- |
| Token return | 100 × (P1/P0 − 1) |
| Highest hourly close return | 100 × (H/P0 − 1) |
| End relative to highest hourly close | 100 × (P1/H − 1) |
| Relative performance against SOL | 100 × ((P1/P0)/(S1/S0) − 1) |
| Volume change | 100 × (V2/V1 − 1), undefined when V1 is zero |

The analysis describes a selected pool, not every market for a token. The highest hourly close is not the intrahour high, and the end-versus-peak measure is not maximum drawdown. Trading volume measures reported activity, not net inflows. Missing observations must be disclosed.

## CoinGecko and Solana

The prototype uses CoinGecko's onchain token-pool lookup and hourly OHLCV endpoints for Solana. Token mint addresses identify assets; selected DEX pools supply the historical observations and SOL benchmark.

Data attribution: [Powered by CoinGecko API](https://www.coingecko.com/en/api).

## Submission readiness

- [x] Initial private repository
- [x] Independent arithmetic check of the recorded JUP replay
- [ ] Import and review original application source
- [ ] Verify clean-clone setup and tests
- [ ] Review API credentials, repository history and data-use rights
- [ ] Verify public demo and additional live replays
- [ ] Complete screenshots, demo video and final submission

No provider datasets or API credentials should be committed. Public data-export features and retention must follow applicable API terms. Final code and asset licensing will be confirmed before publication.

Historical research and reporting only; not investment advice.
