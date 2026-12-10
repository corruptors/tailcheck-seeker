// CoinGecko API layer. With EXPO_PUBLIC_COINGECKO_API_KEY set it calls the
// Analyst (pro) onchain endpoints; without a key it returns clearly-labelled
// demo data so judges can run the full flow from the README.
const KEY = process.env.EXPO_PUBLIC_COINGECKO_API_KEY;
const BASE = 'https://pro-api.coingecko.com/api/v3';

export type TokenReport = {
  address: string; name: string; symbol: string; priceUsd: number | null;
  liquidityUsd: number | null; volume24hUsd: number | null;
  mintAuthority: boolean; freezeAuthority: boolean;
  top10HolderPct: number | null; poolAgeHours: number | null;
  honeypot: boolean; demo: boolean; imageUrl: string | null;
};

const DEMO: Record<string, Partial<TokenReport>> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { name: 'USD Coin', symbol: 'USDC', priceUsd: 1.0, liquidityUsd: 48_000_000, volume24hUsd: 900_000_000, top10HolderPct: 18, poolAgeHours: 20000, imageUrl: 'https://coin-images.coingecko.com/coins/images/6319/large/USDC.png' },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { name: 'Bonk', symbol: 'BONK', priceUsd: 0.000012, liquidityUsd: 6_500_000, volume24hUsd: 42_000_000, top10HolderPct: 24, poolAgeHours: 9000, imageUrl: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg' },
};

export async function fetchTokenReport(address: string): Promise<TokenReport> {
  if (!KEY) {
    const d = DEMO[address] ?? { name: 'Unknown long-tail token', symbol: '???', priceUsd: 0.00042, liquidityUsd: 8_400, volume24hUsd: 61_000, mintAuthority: true, top10HolderPct: 57, poolAgeHours: 3 };
    return { address, name: d.name!, symbol: d.symbol!, priceUsd: d.priceUsd ?? null, liquidityUsd: d.liquidityUsd ?? null, volume24hUsd: d.volume24hUsd ?? null, mintAuthority: !!d.mintAuthority, freezeAuthority: !!d.freezeAuthority, top10HolderPct: d.top10HolderPct ?? null, poolAgeHours: d.poolAgeHours ?? null, honeypot: false, demo: true, imageUrl: d.imageUrl ?? null };
  }
  const headers = { 'x-cg-pro-api-key': KEY, accept: 'application/json' };
  const [infoRes, poolsRes] = await Promise.all([
    fetch(`${BASE}/onchain/networks/solana/tokens/${address}/info`, { headers }),
    fetch(`${BASE}/onchain/networks/solana/tokens/${address}/pools`, { headers }),
  ]);
  if (!infoRes.ok) throw new Error(`CoinGecko token info failed (${infoRes.status})`);
  const info = (await infoRes.json())?.data?.attributes ?? {};
  const pools = poolsRes.ok ? ((await poolsRes.json())?.data ?? []) : [];
  // Verified live 10 Dec 2026: pools are not sorted by liquidity, security
  // fields are "yes"/"no"/"unknown" strings, holder concentration lives in
  // holders.distribution_percentage.top_10, price on the pool attributes.
  const top = [...pools].sort((a, b) => Number(b?.attributes?.reserve_in_usd ?? 0) - Number(a?.attributes?.reserve_in_usd ?? 0))[0]?.attributes ?? {};
  const created = top.pool_created_at ? Date.parse(top.pool_created_at) : NaN;
  const yes = (v: unknown) => v === true || v === 'yes';
  const top10 = info.holders?.distribution_percentage?.top_10;
  return {
    address,
    name: info.name ?? 'Unknown', symbol: info.symbol ?? '???',
    priceUsd: top.token_price_usd ? Number(top.token_price_usd) : null,
    liquidityUsd: top.reserve_in_usd ? Number(top.reserve_in_usd) : null,
    volume24hUsd: top.volume_usd?.h24 ? Number(top.volume_usd.h24) : null,
    mintAuthority: yes(info.mint_authority), freezeAuthority: yes(info.freeze_authority),
    top10HolderPct: top10 ? Number(top10) : null,
    poolAgeHours: Number.isNaN(created) ? null : (Date.now() - created) / 3_600_000,
    honeypot: yes(info.is_honeypot), demo: false,
    imageUrl: typeof info.image_url === 'string' && info.image_url ? info.image_url : null,
  };
}
