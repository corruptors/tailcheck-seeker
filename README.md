# TailCheck — Seeker edition

**Before you ape a long-tail Solana token, check it in 5 seconds.**

TailCheck is a native Android app for Solana Seeker (and any Android phone) that turns CoinGecko's long-tail onchain data into one plain-language verdict: paste a Solana token address and get a 0–100 safety score with the exact red flags behind it — mint/freeze authority, thin liquidity, holder concentration, pool age, honeypot signals. Save tokens to a watchlist, re-check in one tap, share the verdict. Every stat card (Price, Liquidity, 24h volume, Top-10 holders) and every score-breakdown row (Mint control, Liquidity, Holder spread, Pool age) is tappable: a bottom sheet explains the status for this token, what the metric means in plain language, and a rule-of-thumb threshold. Real coin logos come from CoinGecko `image_url`, with an initial-avatar fallback.

Built for the **Long Tail hackathon (CoinGecko API × Superteam), Seeker Mobile Apps track**, 1–15 Dec 2026.

## How CoinGecko API is used
- `GET /onchain/networks/solana/tokens/{address}/info` — token identity, logo (`image_url`), price, security fields (mint/freeze authority, holder concentration, honeypot).
- `GET /onchain/networks/solana/tokens/{address}/pools` — top pool liquidity (reserve USD), 24h volume, pool creation time.
- Analyst plan key via `EXPO_PUBLIC_COINGECKO_API_KEY` (see `.env.example`). Without a key the app runs on clearly-labelled demo data so the full flow is reviewable.
- Endpoints verified live against the Analyst plan on 10 Dec 2026 (ping, token info and token pools all HTTP 200 on Solana USDC). Security fields arrive as `yes`/`no`/`unknown` strings, pools are sorted by reserve client-side, holder concentration reads `holders.distribution_percentage.top_10`.
- CoinGecko attribution is shown in-app ("Data by CoinGecko").

## How Solana is used
- Every lookup is a Solana mainnet token (network id `solana`); addresses are validated as Solana base58 mints.
- Mobile Wallet Adapter packages are included for Seeker wallet connect (Seed Vault via MWA); the check flow itself is read-only and needs no signature — by design, a safety tool should never ask for one before a buy.
- Android package `com.damaidarmawan.tailcheck`, ready for the Solana dApp Store.

## Run it
```bash
npm install
cp .env.example .env   # add your CoinGecko Analyst key (optional; demo mode works without)
npm run android        # development build (MWA needs native modules — not Expo Go)
npm test               # scoring-logic unit tests (node --test)
```

## Scoring
Pure, unit-tested logic in `src/verdict.mjs`: starts at 100, deducts for active mint/freeze authority, liquidity under $50k/$10k, top-10 holders over 30%/50%, pool under 24h/1h; honeypot signals zero the score. ≥75 Looks OK, ≥45 Caution, else High risk.

## Screenshots
| Home | Clean verdict | High-risk verdict | Info panel |
|---|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Clean verdict](docs/screenshots/verdict-clean.png) | ![High-risk verdict](docs/screenshots/verdict-high-risk.png) | ![Info panel](docs/screenshots/info-panel.png) |

_UI rendered from the app's exact styles in demo mode (labelled in-app); live mode uses the CoinGecko Analyst key._

Not financial advice. Independent project, not affiliated with CoinGecko, Superteam, or Solana Mobile.
