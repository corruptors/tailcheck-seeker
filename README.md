# TailCheck — Seeker edition

**Before you ape a long-tail Solana token, check it in 5 seconds.**

TailCheck is a native Android app for Solana Seeker (and any Android phone) that turns CoinGecko's long-tail onchain data into one plain-language verdict: paste a Solana token address and get a 0–100 safety score with the exact red flags behind it — mint/freeze authority, thin liquidity, holder concentration, pool age, honeypot signals. Save tokens to a watchlist, re-check in one tap, share the verdict. Every stat card (Price, Liquidity, 24h volume, Top-10 holders) and every score-breakdown row (Mint control, Liquidity, Holder spread, Pool age) is tappable: a bottom sheet explains the status for this token, what the metric means in plain language, and a rule-of-thumb threshold. Real coin logos come from CoinGecko `image_url`, with an initial-avatar fallback.

Built for the **Long Tail hackathon (CoinGecko API × Superteam), Seeker Mobile Apps track**, 1–15 Dec 2026.

## How CoinGecko API is used
- `GET /onchain/networks/solana/tokens/{address}/info` — token identity, logo (`image_url`), price, security fields (mint/freeze authority, holder concentration, honeypot).
- `GET /onchain/networks/solana/tokens/{address}/pools` — top pool liquidity (reserve USD), 24h volume, pool creation time.
- Live data via CoinGecko's public GeckoTerminal onchain API, or an optional backend proxy (`EXPO_PUBLIC_COINGECKO_PROXY_URL`, see `.env.example`) that injects an Analyst key server-side. **No API key is bundled in the app/APK or committed to this repo.** If live data is unavailable, a bundled real-data snapshot is shown and labelled as a snapshot.
- Live multi-token fetch verified 34/34 curated Solana tokens (major, stable, 15 memecoins, 7 staking/LST incl. stSOL, DeFi). Security fields arrive as `yes`/`no`/`unknown` strings, pools are sorted by reserve client-side, holder concentration reads `holders.distribution_percentage.top_10`.
- CoinGecko attribution is shown in-app ("Data by CoinGecko").

## How Solana is used
- Every lookup is a Solana mainnet token (network id `solana`); addresses are validated as Solana base58 mints.
- Mobile Wallet Adapter / Seeker Connect: connect + sign-message proof of ownership from the header or Wallet tab (verified on a physical Seeker, cashbags.skr). The check flow itself is read-only and never sends a transaction.
- Wallet tab shows live holdings after connect: SOL plus SPL / Token-2022 balances via Solana mainnet RPC, total USD value, SKR balance, Sign and Disconnect.
- Four tabs: Check, Tokens (34 curated tokens with search + category filters), Watchlist, Wallet. QR scan, Random Long-tail shuffle, real coin logos, Bricolage Grotesque, original TailCheck palette (#08070D, #9945FF → #14F195).
- Android package `com.damaidarmawan.tailcheck`, ready for the Solana dApp Store.

## Run it
```bash
npm install
cp .env.example .env   # optional proxy URL only — never put an API key in the app
npm run android        # development build (MWA needs native modules — not Expo Go)
npm test               # scoring-logic unit tests (node --test)
```

## Scoring
Pure, unit-tested logic in `src/verdict.mjs`: starts at 100, deducts for active mint/freeze authority, liquidity under $50k/$10k, top-10 holders over 30%/50%, pool under 24h/1h; honeypot signals zero the score. ≥75 Looks OK, ≥45 Caution, else High risk.

## Screenshots
| Home | Clean verdict | High-risk verdict | Info panel |
|---|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Tokens](docs/screenshots/tokens.png) | ![Clean verdict](docs/screenshots/verdict-clean.png) | ![High-risk verdict](docs/screenshots/verdict-high-risk.png) | ![Info panel](docs/screenshots/info-panel.png) |

_Final APK v1.0.9 (versionCode 10), scaffold expo-web3js-wallet, verified on a physical Solana Seeker: connect + sign, live token data, holdings._

Not financial advice. Independent project, not affiliated with CoinGecko, Superteam, or Solana Mobile.

## Seeker / dApp Store readiness
- Native Android (Expo/React Native), package `com.damaidarmawan.tailcheck`, arm64 APK for Solana Seeker.
- Mobile Wallet Adapter (Seeker Connect): optional connect + sign-message proof; checks are read-only and never send a transaction.
- CoinGecko data: public GeckoTerminal onchain API, or a backend proxy (`EXPO_PUBLIC_COINGECKO_PROXY_URL`) that injects the Analyst key server-side. **No API key is bundled in the APK.**
- QR scan for token addresses, SKR (Seeker token) featured, CoinGecko attribution in-app.
- Icon, adaptive icon and splash included; listing copy in SUBMISSION-TEXT.md.

## Scaffold / template provenance

Project structure aligned with the official Solana Mobile template
**expo-web3js-wallet** (`npx solana-mobile@latest create --template expo-web3js-wallet`,
gh:solana-mobile/templates/mobile/expo-web3js-wallet): template entry
(`index.js` + `polyfill.js`), `metro.config.js`, `tsconfig.json`,
`constants/` layout, and Mobile Wallet Adapter wiring
(`@solana-mobile/mobile-wallet-adapter-protocol-web3js` + `@solana/web3.js`).
The app code was ported onto that scaffold without UI or feature changes;
dependency versions stay on the Expo SDK 54 line the app was verified on
(the current template ships a newer SDK), to avoid breaking the verified
connect/sign flow on Seeker.
