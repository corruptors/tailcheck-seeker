# TailCheck — Superteam Earn submission text (paste-ready)

Track: Long Tail: Seeker Mobile Apps with CoinGecko Data
Deadline: 15 Dec 2026 23:59 UTC (16 Dec 06:59 WIB)

## Project name
TailCheck

## One-liner / tagline
Paste any Solana token. Know if it's safe in 5 seconds.

## Description
TailCheck is a Seeker-native Android app that gives any long-tail Solana token a 5-second safety verdict. Paste a mint address and CoinGecko onchain data — token security (mint/freeze authority), top-pool liquidity, 24h volume, holder concentration, and pool age — becomes a 0–100 score with plain-language red flags.

Every stat card and score-breakdown row is tappable: a bottom panel explains what the metric means, what it means for this specific token, and a simple rule of thumb (for example, liquidity above $100k is healthy, below $10k is risky; top-10 holders below 30% is spread out, above 50% is concentrated). Real coin logos from CoinGecko, a 24h price sparkline, a watchlist with one-tap re-check, and shareable verdicts make it feel native on Seeker.

Read-only checks by design: a safety check never needs a signature before a buy. Connect is optional and explicit — Mobile Wallet Adapter / Seeker Connect authorize + sign-message proof of ownership, verified on a physical Seeker. The Wallet tab then shows live SOL and token holdings (SPL + Token-2022) with total USD value, SKR balance, Sign and Disconnect. Four tabs: Check, Tokens (34 curated Solana tokens — major, stable, 15 memecoins, 7 staking/LST including stSOL, DeFi), Watchlist, Wallet. QR scan and Random Long-tail included. No CoinGecko API key is bundled in the APK or repo: live data comes from CoinGecko's public GeckoTerminal onchain API, with an optional backend proxy for an Analyst key server-side and a labelled real-data snapshot fallback.

## How CoinGecko API is used
- Onchain token info endpoint: name, symbol, logo (image_url), security fields (mint/freeze authority), holder distribution
- Onchain pools endpoint: deepest-pool liquidity/reserve, 24h volume, token price
- Scoring is transparent and unit-tested; every deduction maps to a tappable breakdown row

## Links (fill before submit)
- GitHub repo: https://github.com/corruptors/tailcheck-seeker
- Demo video (≤3 min): [upload docs/demo.mp4 to YouTube/Loom/X, paste public link]
- App/demo link: https://muse.ai/s/tailcheck-live-oj77xvu8gubxq/zRzjIZ23A6lrGOZ9bxjW9zFBFyHAEMeUUHo0FSU3cug
- APK: docs/TailCheck.apk in repo (v1.0.8)

## Built with
Expo, React Native, Mobile Wallet Adapter, CoinGecko Onchain API, Solana mainnet

## Team
Damai Darmawan — solo builder

## Notes for judges
- Final APK v1.0.8 tested on a physical Seeker: MWA connect + sign verified, live CoinGecko data, no API key in APK/repo (public GeckoTerminal API / optional server-side proxy)
- Not financial advice; heuristics are explained in-app via rule-of-thumb panels
