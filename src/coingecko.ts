// CoinGecko data layer. The Analyst API key must NEVER ship in the APK:
// live data comes from CoinGecko's public GeckoTerminal onchain API (no key,
// https://api.geckoterminal.com/api/v2/networks/solana/...), or from
// EXPO_PUBLIC_COINGECKO_PROXY_URL — a backend proxy that injects the key
// server-side and mirrors the same /networks/solana paths. If the network
// fails, the bundled real snapshot below is used (labelled demo) — curated
// tokens NEVER degrade to "Unknown".
const PROXY = process.env.EXPO_PUBLIC_COINGECKO_PROXY_URL;
const BASE = PROXY ?? 'https://api.geckoterminal.com/api/v2';

export type TokenReport = {
  address: string; name: string; symbol: string; priceUsd: number | null;
  liquidityUsd: number | null; volume24hUsd: number | null;
  mintAuthority: boolean; freezeAuthority: boolean;
  top10HolderPct: number | null; poolAgeHours: number | null;
  honeypot: boolean; demo: boolean; imageUrl: string | null;
  liveSource?: string; diag?: string;
};
export type TokenListItem = TokenReport & { category: string };

// Bundled snapshot read live from GeckoTerminal (CoinGecko onchain) on
// 11 Dec 2026. Fallback only; fetchTokenList()/fetchTokenReport() refresh
// price/liquidity/volume/logo live and merge over this snapshot.
export const CURATED_TOKENS: TokenListItem[] = [
  {
    "name": "Seeker",
    "symbol": "SKR",
    "address": "SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3",
    "priceUsd": 0.008176410062,
    "liquidityUsd": 485035.1604722884,
    "volume24hUsd": 56763.8910218679,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 61.4548,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/70974/large/seeker-logo.jpg?1764922774",
    "category": "Major",
    "demo": true
  },
  {
    "name": "Solana",
    "symbol": "SOL",
    "address": "So11111111111111111111111111111111111111112",
    "priceUsd": 57.953864799,
    "liquidityUsd": 15667074762.203253,
    "volume24hUsd": 2102091115.08921,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 59.543,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/21629/large/solana.jpg?1696520989",
    "category": "Major",
    "demo": true
  },
  {
    "name": "USD Coin",
    "symbol": "USDC",
    "address": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "priceUsd": 1.0029402725,
    "liquidityUsd": 288607413.6162549,
    "volume24hUsd": 540965809.009915,
    "mintAuthority": true,
    "freezeAuthority": true,
    "top10HolderPct": 42.8772,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png?1769615602",
    "category": "Stable",
    "demo": true
  },
  {
    "name": "USDT",
    "symbol": "USDT",
    "address": "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    "priceUsd": 0.9961976986,
    "liquidityUsd": 91492004.9144013,
    "volume24hUsd": 31311806.1443901,
    "mintAuthority": true,
    "freezeAuthority": true,
    "top10HolderPct": 61.5624,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/325/large/Tether.png?1696501661",
    "category": "Stable",
    "demo": true
  },
  {
    "name": "PayPal USD",
    "symbol": "PYUSD",
    "address": "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
    "priceUsd": 0.9988045881,
    "liquidityUsd": 16112091.860411206,
    "volume24hUsd": 13348384.0274769,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 85.1881,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/31212/large/PYUSD_Token_Logo_2x.png?1765987788",
    "category": "Stable",
    "demo": true
  },
  {
    "name": "Bonk",
    "symbol": "BONK",
    "address": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    "priceUsd": 1.865192444e-06,
    "liquidityUsd": 1304925.7161994453,
    "volume24hUsd": 408363.779819237,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 40.9598,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "dogwifhat",
    "symbol": "WIF",
    "address": "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    "priceUsd": 0.115578775,
    "liquidityUsd": 2329451.3069188506,
    "volume24hUsd": 479770.747034343,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 44.8983,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg?1702499428",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "POPCAT",
    "symbol": "POPCAT",
    "address": "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
    "priceUsd": 0.02380277669,
    "liquidityUsd": 4079524.513316791,
    "volume24hUsd": 195627.040181219,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 41.6559,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/33760/large/image.jpg?1702964227",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "cat in a dogs world",
    "symbol": "MEW",
    "address": "MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5",
    "priceUsd": 0.0002497413996,
    "liquidityUsd": 2924001.543102123,
    "volume24hUsd": 109308.796913744,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 77.445,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/36440/large/MEW.png?1711442286",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Samoyed Coin",
    "symbol": "SAMO",
    "address": "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    "priceUsd": 0.0002035287809,
    "liquidityUsd": 82322.06449154588,
    "volume24hUsd": 4060.2153902932,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 42.3866,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/15051/large/IXeEj5e.png?1696514710",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "BOOK OF MEME",
    "symbol": "BOME",
    "address": "ukHH6c7mMyiWCf1b9pnWe25TSpkDDt3H5pQZgZ74J82",
    "priceUsd": 0.0003978798816,
    "liquidityUsd": 4028610.409949086,
    "volume24hUsd": 344848.233277555,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 70.4974,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/36071/large/bome.png?1710407255",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Myro",
    "symbol": "MYRO",
    "address": "HhJpBhRRn4g56VsyLuT8DL5Bv31HkXqsrahTTUCZeZg4",
    "priceUsd": 0.0001024758153,
    "liquidityUsd": 110360.65570432176,
    "volume24hUsd": 218.7464550741,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 73.7184,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://assets.geckoterminal.com/daxeftxsxixkg7dqrnwqvicfcr5z",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Ponke",
    "symbol": "PONKE",
    "address": "5z3EqYQo9HiCEs3R84RCDMu2n7anpDMxRhdK8PSWmrRC",
    "priceUsd": 0.01095721009,
    "liquidityUsd": 478376.6757563416,
    "volume24hUsd": 35254.997620988,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 49.7583,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/33929/large/ponke-logo.png?1747200908",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Wen",
    "symbol": "WEN",
    "address": "WENWENvqqNya429ubCdR81ZmD69brwQaaBYY6p3LCpk",
    "priceUsd": 4.715906894e-06,
    "liquidityUsd": 341929.55147254287,
    "volume24hUsd": 12595.8962491834,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 33.637,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/34856/large/wen-logo-new.jpg?1741334229",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Peanut the Squirrel",
    "symbol": "PNUT",
    "address": "2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump",
    "priceUsd": 0.02258317645,
    "liquidityUsd": 1730207.3466329146,
    "volume24hUsd": 110380.433800547,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 72.3282,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/51301/large/Peanut_the_Squirrel.png?1734941241",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Goatseus Maximus",
    "symbol": "GOAT",
    "address": "CzLSujWBLFsSjncfkh59rUFqvafWcY5tzedWJSuypump",
    "priceUsd": 0.009757208705,
    "liquidityUsd": 1342142.5768785896,
    "volume24hUsd": 74967.4831654448,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 48.795,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/50717/large/GOAT_LOGO_NEW.jpg?1731292759",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Moo Deng",
    "symbol": "MOODENG",
    "address": "ED5nyyWEzpPPiWimP8vYm7sD7TD3LAt3Q3gRTWHzPJBY",
    "priceUsd": 0.02556193005,
    "liquidityUsd": 1417724.3655897342,
    "volume24hUsd": 106908.817949279,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 58.5313,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/50264/large/MOODENG.jpg?1726726975",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Fartcoin",
    "symbol": "FARTCOIN",
    "address": "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump",
    "priceUsd": 0.0568313848,
    "liquidityUsd": 4213296.728911668,
    "volume24hUsd": 487217.71833131,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 31.3592,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/50891/large/fart.jpg?1729503972",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "SLERF",
    "symbol": "SLERF",
    "address": "7BgBvyjrZX1YKz4oh9mjb8ZScatkkwb8DzFx7LoiVkM3",
    "priceUsd": 0.0113453502,
    "liquidityUsd": 5785540.938862277,
    "volume24hUsd": 1414.5802903599,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 94.7628,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/36178/large/slerf.jpeg?1710753228",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "MOTHER IGGY",
    "symbol": "MOTHER",
    "address": "3S8qX1MsMqRbiwKg2cQyx7nis1oHMgaCuc9c4VfvVdPN",
    "priceUsd": 0.0001351697525,
    "liquidityUsd": 465357.7044422165,
    "volume24hUsd": 272.7046183003,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 61.8299,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/38269/large/mother.png?1716954537",
    "category": "Meme",
    "demo": true
  },
  {
    "name": "Lido Staked SOL",
    "symbol": "stSOL",
    "address": "7dHbWXmci3dT8UFYWYZweBLXgycu7Y3iL6trKn1Y7ARj",
    "priceUsd": 64.7482887711,
    "liquidityUsd": 261415.33948045332,
    "volume24hUsd": 23345.9973430876,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 43.2285,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/18369/large/logo_-_2021-09-15T100934.765.png?1696517862",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "Marinade staked SOL (mSOL)",
    "symbol": "mSOL",
    "address": "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",
    "priceUsd": 82.5758254935,
    "liquidityUsd": 2004767.107593097,
    "volume24hUsd": 662617.589200726,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 37.3461,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/17752/large/mSOL.png?1696517278",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "Jito Staked SOL",
    "symbol": "jitoSOL",
    "address": "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
    "priceUsd": 76.4257157481,
    "liquidityUsd": 4740997.290839259,
    "volume24hUsd": 3203637.78557562,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 37.3668,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/28046/large/JitoSOL_Token_Logo_Green.png?1779807693",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "BlazeStake Staked SOL (bSOL)",
    "symbol": "bSOL",
    "address": "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1",
    "priceUsd": 77.2000449754,
    "liquidityUsd": 612451.0886089929,
    "volume24hUsd": 68653.5735012381,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 93.596,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/26636/large/blazesolana.png?1696525709",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "Jupiter Staked SOL",
    "symbol": "jupSOL",
    "address": "jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v",
    "priceUsd": 71.1636199724,
    "liquidityUsd": 1230979.113421081,
    "volume24hUsd": 868324.281723844,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 63.8431,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/37482/large/jupsol.png?1714473916",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "Helius Staked SOL",
    "symbol": "hSOL",
    "address": "he1iusmfkpAdwvxLNGV8Y1iSbj4rUy6yMhEA3fotn9A",
    "priceUsd": 68.2605540642,
    "liquidityUsd": 1111951.5081222025,
    "volume24hUsd": 354763.611575066,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 59.031,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/37480/large/solana.png?1714472253",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "Infinity",
    "symbol": "INF",
    "address": "5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm",
    "priceUsd": 86.8833396547,
    "liquidityUsd": 483313.49932985945,
    "volume24hUsd": 268707.601379958,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 67.6184,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/18468/large/infSOL.png?1710325032",
    "category": "Staking",
    "demo": true
  },
  {
    "name": "Jupiter",
    "symbol": "JUP",
    "address": "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    "priceUsd": 0.1932440934,
    "liquidityUsd": 3123646.204571256,
    "volume24hUsd": 2763255.78321173,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 64.7005,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489",
    "category": "DeFi",
    "demo": true
  },
  {
    "name": "Raydium",
    "symbol": "RAY",
    "address": "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    "priceUsd": 1.1588857544,
    "liquidityUsd": 6629098.779727488,
    "volume24hUsd": 1745230.74874228,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 82.9789,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/13928/large/PSigc4ie_400x400.jpg?1696513668",
    "category": "DeFi",
    "demo": true
  },
  {
    "name": "Pyth Network",
    "symbol": "PYTH",
    "address": "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    "priceUsd": 0.04080903403,
    "liquidityUsd": 621755.8448901584,
    "volume24hUsd": 384445.952870974,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 45.6038,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/31924/large/pyth.png?1701245725",
    "category": "DeFi",
    "demo": true
  },
  {
    "name": "Orca",
    "symbol": "ORCA",
    "address": "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
    "priceUsd": 0.9999842067,
    "liquidityUsd": 1250641.5312511723,
    "volume24hUsd": 305602.607022923,
    "mintAuthority": true,
    "freezeAuthority": false,
    "top10HolderPct": 61.8045,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/17547/large/Orca_Logo.png?1696517083",
    "category": "DeFi",
    "demo": true
  },
  {
    "name": "JITO",
    "symbol": "JTO",
    "address": "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
    "priceUsd": 0.1547427193,
    "liquidityUsd": 609644.0212715851,
    "volume24hUsd": 225774.911558522,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 53.504,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/33228/large/jto.png?1701137022",
    "category": "DeFi",
    "demo": true
  },
  {
    "name": "Kamino",
    "symbol": "KMNO",
    "address": "KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS",
    "priceUsd": 0.0182863334,
    "liquidityUsd": 1689492.4484214645,
    "volume24hUsd": 1562733.03994225,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 52.3908,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/35801/large/Kamino_200x200.png?1767944671",
    "category": "DeFi",
    "demo": true
  },
  {
    "name": "Drift",
    "symbol": "DRIFT",
    "address": "DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7",
    "priceUsd": 0.006964508275,
    "liquidityUsd": 116981.04377998484,
    "volume24hUsd": 3087.0956846841,
    "mintAuthority": false,
    "freezeAuthority": false,
    "top10HolderPct": 53.7565,
    "poolAgeHours": 20000,
    "honeypot": false,
    "imageUrl": "https://coin-images.coingecko.com/coins/images/37509/large/DRIFT.png?1715842607",
    "category": "DeFi",
    "demo": true
  }
];

const byAddress = new Map(CURATED_TOKENS.map((t) => [t.address, t]));

// wSOL mint is how CoinGecko/GeckoTerminal expose native SOL pools; users
// expect "Solana · SOL", never "Wrapped SOL", in verdict/tokens/watchlist.
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
export const displayName = (address: string, name?: string | null) =>
  address === WSOL_MINT ? 'Solana' : (name ?? 'Unknown');

function demoReport(address: string): TokenReport {
  const snap = byAddress.get(address);
  if (snap) return { ...snap, demo: true };
  return { address, name: 'Unknown long-tail token', symbol: '???', priceUsd: 0.00042, liquidityUsd: 8_400, volume24hUsd: 61_000, mintAuthority: true, freezeAuthority: false, top10HolderPct: 57, poolAgeHours: 3, honeypot: false, demo: true, imageUrl: null };
}

type Diag = { json: any | null; err: string };
async function getJsonDiag(url: string): Promise<Diag> {
  let err = 'network';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      // DexScreener 403s requests without a UA (verified); Android fetch
      // normally sends okhttp UA, but set one explicitly for all sources.
      const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'TailCheck/1.0.11 (Android; Solana Seeker)' }, signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) return { json: await res.json(), err: '' };
      err = `HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) return { json: null, err };
    } catch (e: any) { err = e?.name === 'AbortError' ? 'timeout' : 'network'; }
    if (attempt < 2) await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
  }
  return { json: null, err };
}
const getJson = async (url: string) => (await getJsonDiag(url)).json;

const yes = (v: unknown) => v === true || v === 'yes';
const num = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

// Public live fallbacks that work from a phone with no key. GeckoTerminal
// (CoinGecko) stays primary for identity/security/holders; DexScreener and
// Jupiter only refresh price/liquidity/volume when CoinGecko is unreachable
// from the device (mobile-IP rate limit / Cloudflare), so a verdict is live
// instead of snapshot whenever ANY source answers.
async function dexBest(addresses: string[]): Promise<{ map: Map<string, any>; err: string }> {
  const map = new Map<string, any>(); let err = '';
  for (let i = 0; i < addresses.length; i += 30) {
    const r = await getJsonDiag(`https://api.dexscreener.com/tokens/v1/solana/${addresses.slice(i, i + 30).join(',')}`);
    if (!r.json) { err = r.err; continue; }
    for (const pair of Array.isArray(r.json) ? r.json : []) {
      const a = pair?.baseToken?.address;
      if (!a) continue;
      const prev = map.get(a);
      if (!prev || Number(pair?.liquidity?.usd ?? 0) > Number(prev?.liquidity?.usd ?? 0)) map.set(a, pair);
    }
  }
  return { map, err };
}
async function jupPrices(addresses: string[]): Promise<{ map: Map<string, any>; err: string }> {
  const r = await getJsonDiag(`https://lite-api.jup.ag/price/v3?ids=${addresses.join(',')}`);
  const map = new Map<string, any>();
  if (r.json) for (const [a, v] of Object.entries(r.json)) if (v) map.set(a, v);
  return { map, err: r.err };
}

export async function fetchTokenReport(address: string): Promise<TokenReport> {
  const [infoR, poolsR, dex, jup] = await Promise.all([
    getJsonDiag(`${BASE}/networks/solana/tokens/${address}/info`),
    getJsonDiag(`${BASE}/networks/solana/tokens/${address}/pools`),
    dexBest([address]),
    jupPrices([address]),
  ]);
  const snap = byAddress.get(address);
  let info = infoR.json?.data?.attributes;
  let gtErr = infoR.err || poolsR.err;
  if (!info?.name) {
    const tokenR = await getJsonDiag(`${BASE}/networks/solana/tokens/${address}`);
    info = tokenR.json?.data?.attributes;
    if (!info?.name) gtErr = tokenR.err || gtErr;
  }
  const pair = dex.map.get(address);
  const jp: any = jup.map.get(address);
  if (!info?.name && !pair && !jp && !snap) return { ...demoReport(address), diag: `GT ${gtErr || 'empty'} · DEX ${dex.err || 'empty'} · JUP ${jup.err || 'empty'}` };
  info = info ?? {};
  const pools = poolsR.json?.data ?? [];
  const top = [...pools].sort((a, b) => Number(b?.attributes?.reserve_in_usd ?? 0) - Number(a?.attributes?.reserve_in_usd ?? 0))[0]?.attributes ?? {};
  const created = top.pool_created_at ? Date.parse(top.pool_created_at) : pair?.pairCreatedAt ?? NaN;
  const top10 = info.holders?.distribution_percentage?.top_10;
  const liveSource = info.name || pools.length ? 'CoinGecko' : pair ? 'DexScreener' : jp ? 'Jupiter' : '';
  return {
    address,
    name: displayName(address, info.name ?? pair?.baseToken?.name ?? snap?.name),
    symbol: snap?.symbol ?? info.symbol ?? pair?.baseToken?.symbol ?? '???',
    priceUsd: num(top.token_price_usd) ?? num(pair?.priceUsd) ?? num(jp?.usdPrice) ?? snap?.priceUsd ?? null,
    liquidityUsd: num(top.reserve_in_usd) ?? num(pair?.liquidity?.usd) ?? num(jp?.liquidity) ?? snap?.liquidityUsd ?? null,
    volume24hUsd: num(top.volume_usd?.h24) ?? num(pair?.volume?.h24) ?? snap?.volume24hUsd ?? null,
    mintAuthority: info.mint_authority == null ? !!snap?.mintAuthority : yes(info.mint_authority),
    freezeAuthority: info.freeze_authority == null ? !!snap?.freezeAuthority : yes(info.freeze_authority),
    top10HolderPct: num(top10) ?? snap?.top10HolderPct ?? null,
    poolAgeHours: Number.isNaN(created) ? snap?.poolAgeHours ?? null : Math.max((Date.now() - created) / 3_600_000, snap?.poolAgeHours ?? 0),
    honeypot: yes(info.is_honeypot), demo: !liveSource,
    liveSource: liveSource || undefined,
    diag: liveSource ? undefined : `GT ${gtErr || 'empty'} · DEX ${dex.err || 'empty'} · JUP ${jup.err || 'empty'}`,
    imageUrl: (typeof info.image_url === 'string' && info.image_url) ? info.image_url : pair?.info?.imageUrl ?? snap?.imageUrl ?? null,
  };
}

// All 34 rows refresh live: CoinGecko multi primary, DexScreener +
// Jupiter fill any row CoinGecko misses from the device. A row is only
// snapshot when every source misses it.
export async function fetchTokenList(): Promise<TokenListItem[]> {
  const addresses = CURATED_TOKENS.map((t) => t.address);
  const [dex, jup] = await Promise.all([dexBest(addresses), jupPrices(addresses)]);
  const live = new Map<string, any>();
  for (let i = 0; i < addresses.length; i += 15) {
    const json = await getJson(`${BASE}/networks/solana/tokens/multi/${addresses.slice(i, i + 15).join(',')}`);
    for (const row of json?.data ?? []) {
      if (row?.attributes?.address) live.set(row.attributes.address, row.attributes);
    }
  }
  return CURATED_TOKENS.map((t) => {
    const m = live.get(t.address);
    const pair = dex.map.get(t.address);
    const jp: any = jup.map.get(t.address);
    if (!m && !pair && !jp) return { ...t, demo: true, diag: `DEX ${dex.err || 'empty'} · JUP ${jup.err || 'empty'}` };
    return {
      ...t,
      name: displayName(t.address, m?.name ?? pair?.baseToken?.name ?? t.name),
      priceUsd: num(m?.price_usd) ?? num(pair?.priceUsd) ?? num(jp?.usdPrice) ?? t.priceUsd,
      liquidityUsd: num(m?.total_reserve_in_usd) ?? num(pair?.liquidity?.usd) ?? num(jp?.liquidity) ?? t.liquidityUsd,
      volume24hUsd: num(m?.volume_usd?.h24) ?? num(pair?.volume?.h24) ?? t.volume24hUsd,
      imageUrl: m?.image_url ?? pair?.info?.imageUrl ?? t.imageUrl,
      demo: false,
      liveSource: m ? 'CoinGecko' : pair ? 'DexScreener' : 'Jupiter',
    };
  });
}
