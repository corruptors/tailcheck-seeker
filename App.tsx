import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fetchTokenReport, TokenReport } from './src/coingecko';
// @ts-ignore plain-JS scoring module, unit-tested with node --test
import { scoreToken, breakdownToken, isSolanaAddress } from './src/verdict.mjs';

const SAMPLES = [
  { label: 'USDC', tag: 'stablecoin', addr: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', imageUrl: 'https://coin-images.coingecko.com/coins/images/6319/large/USDC.png' },
  { label: 'BONK', tag: 'memecoin', addr: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', imageUrl: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg' },
  { label: 'Random', tag: 'long-tail', addr: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', imageUrl: null },
];

/** Real CoinGecko coin logo, falling back to an initial avatar. */
function CoinLogo({ imageUrl, symbol, size = 40 }: { imageUrl?: string | null; symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (imageUrl && !failed) {
    return (
      <Image
        source={{ uri: imageUrl }}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.08)' }}
        accessibilityLabel={`${symbol} logo`}
      />
    );
  }
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[s.avatarText, { fontSize: size * 0.42 }]}>{(symbol || '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}


/** Reference palette: purple -> blue -> green on near-black. */
const GRAD: [number, number, number][] = [[168, 85, 247], [59, 130, 246], [34, 230, 161]];
function gradColor(f: number) {
  const x = Math.max(0, Math.min(1, f)) * (GRAD.length - 1);
  const i = Math.min(GRAD.length - 2, Math.floor(x));
  const k = x - i;
  const c = GRAD[i].map((v, j) => Math.round(v + (GRAD[i + 1][j] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
/** Horizontal purple-blue-green gradient built from clipped strips (no native dep). */
function Gradient({ style, children, radius = 16 }: any) {
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      <View style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}>
        {Array.from({ length: 28 }).map((_, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: gradColor(i / 27) }} />
        ))}
      </View>
      {children}
    </View>
  );
}
/** Per-character gradient text, matching the reference headline. */
function GradientText({ text, style }: { text: string; style?: any }) {
  return (
    <Text style={style}>
      {text.split('').map((ch, i) => (
        <Text key={i} style={{ color: gradColor(text.length <= 1 ? 0 : i / (text.length - 1)) }}>{ch}</Text>
      ))}
    </Text>
  );
}
/** Rounded-square gradient logo with black stacked lines. */
function LogoMark() {
  return (
    <Gradient radius={16} style={s.logo}>
      <View style={s.logoLines}>
        <View style={[s.logoBar, { width: 24 }]} />
        <View style={[s.logoBar, { width: 16, marginLeft: 8 }]} />
        <View style={[s.logoBar, { width: 24 }]} />
      </View>
    </Gradient>
  );
}

const fmtUsd = (n: number | null) =>
  n == null ? '—' : n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(1)}k` : `$${n.toFixed(2)}`;
const fmtPrice = (n: number | null) =>
  n == null ? '—' : n >= 1 ? `$${n.toFixed(2)}` : `$${n.toPrecision(2)}`;

type Scored = { score: number; verdict: string; flags: string[] };
const tone = (score: number) =>
  score >= 75
    ? { main: '#22e6a1', soft: 'rgba(34,230,161,0.14)', label: 'LOW RISK' }
    : score >= 45
      ? { main: '#ffb84d', soft: 'rgba(255,184,77,0.14)', label: 'CAUTION' }
      : { main: '#ff5c7a', soft: 'rgba(255,92,122,0.14)', label: 'HIGH RISK' };

/** Pressable with spring scale feedback — every tap feels alive. */
function Spring({ children, style, onPress, wrapStyle }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return (
    <Pressable style={wrapStyle} onPress={onPress} onPressIn={() => to(0.96)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Smooth thick gradient arc ring, count-up in the middle. */
function ScoreRing({ score, color }: { score: number; color: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    anim.setValue(0);
    const id = anim.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(anim, {
      toValue: score, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    }).start();
    return () => anim.removeListener(id);
  }, [score]);

  const DOTS = 160, R = 82, D = 15;
  const lit = Math.round((shown / 100) * DOTS);
  return (
    <View style={s.ringWrap}>
      {Array.from({ length: DOTS }).map((_, i) => {
        const a = (i / DOTS) * Math.PI * 2 - Math.PI / 2;
        const on = i < lit;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: D, height: D, borderRadius: D / 2,
              left: 100 + Math.cos(a) * R - D / 2,
              top: 100 + Math.sin(a) * R - D / 2,
              backgroundColor: on ? gradColor(lit <= 1 ? 0 : i / (lit - 1)) : 'rgba(255,255,255,0.07)',
            }}
          />
        );
      })}
      <View style={s.ringCenter}>
        <Text style={[s.ringScore, { color }]}>{shown}</Text>
        <Text style={s.ringOf}>out of 100</Text>
      </View>
    </View>
  );
}

/** Gradient progress bar: purple -> blue -> green, or purple -> orange when warning. */
function GradientBar({ pct, warn }: { pct: number; warn?: boolean }) {
  const stops: [number, number, number][] = warn
    ? [[168, 85, 247], [245, 158, 11]]
    : GRAD;
  const col = (f: number) => {
    const x = Math.max(0, Math.min(1, f)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(x));
    const k = x - i;
    const c = stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * k));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  };
  return (
    <View style={s.barTrack}>
      <View style={{ width: `${Math.max(2, Math.min(100, pct))}%`, height: '100%', borderRadius: 99, overflow: 'hidden', flexDirection: 'row' }}>
        {Array.from({ length: 24 }).map((_, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: col(i / 23) }} />
        ))}
      </View>
    </View>
  );
}

/** Fade + rise entrance for cards. */
function Rise({ children, delay = 0, style }: any) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1, duration: 550, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, []);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

function Skeleton() {
  const v = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.8, duration: 650, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <View style={s.card}>
      <Animated.View style={[s.skel, { width: '55%', opacity: v }]} />
      <Animated.View style={[s.skel, { width: '35%', height: 44, marginTop: 16, opacity: v }]} />
      <Animated.View style={[s.skel, { width: '85%', marginTop: 16, opacity: v }]} />
      <Animated.View style={[s.skel, { width: '70%', marginTop: 10, opacity: v }]} />
    </View>
  );
}

type InfoKey = 'price' | 'liquidity' | 'volume' | 'holders' | 'mint' | 'poolAge';
type Info = { title: string; level: 'ok' | 'warn' | 'risk' | 'neutral'; status: string; means: string; rule: string };

const LEVEL = {
  ok: { main: '#22e6a1', soft: 'rgba(34,230,161,0.14)', word: 'Looks OK' },
  warn: { main: '#ffb84d', soft: 'rgba(255,184,77,0.14)', word: 'Caution' },
  risk: { main: '#ff5c7a', soft: 'rgba(255,92,122,0.14)', word: 'Risky' },
  neutral: { main: '#8fd0ff', soft: 'rgba(143,208,255,0.14)', word: 'For this token' },
} as const;

/** Plain-language explainer for one stat, with this token's live status. */
function infoFor(key: InfoKey, r: TokenReport): Info {
  const liq = r.liquidityUsd, vol = r.volume24hUsd, top10 = r.top10HolderPct, age = r.poolAgeHours;
  switch (key) {
    case 'price':
      return {
        title: 'Price', level: 'neutral',
        status: `${r.symbol} trades at ${fmtPrice(r.priceUsd)}. A tiny price does not mean cheap — what matters is market cap and how much liquidity backs it.`,
        means: 'The last traded price in the deepest pool. Long-tail tokens often print wild prices on tiny trades, so treat a single print as a hint, not a valuation.',
        rule: 'Never judge by price alone. A $0.000001 token can already be expensive if supply is huge; check liquidity and holders before anything else.',
      };
    case 'liquidity':
      return {
        title: 'Liquidity',
        level: liq == null ? 'neutral' : liq >= 100_000 ? 'ok' : liq >= 10_000 ? 'warn' : 'risk',
        status: liq == null
          ? 'No pool liquidity reported for this token.'
          : liq >= 100_000
            ? `${fmtUsd(liq)} in the deepest pool — deep enough that normal sells should not crater the price.`
            : liq >= 10_000
              ? `${fmtUsd(liq)} in the pool — thin. A modest sell can move the price hard against you.`
              : `${fmtUsd(liq)} in the pool — very thin. Even a small sell can crash the price, and exiting may be near impossible.`,
        means: 'Money sitting in the trading pool that buyers and sellers trade against. It is your exit door: the less there is, the more the price moves when anyone trades.',
        rule: 'Rule of thumb: over $100k is comfortable, $10k–$100k is thin and slippage-heavy, under $10k is risky — you may not be able to sell at all.',
      };
    case 'volume':
      return {
        title: '24h volume',
        level: vol == null || liq == null || liq === 0 ? 'neutral' : vol / liq > 5 ? 'warn' : 'ok',
        status: vol == null
          ? 'No 24h volume reported for the deepest pool.'
          : liq
            ? `${fmtUsd(vol)} traded in 24h against ${fmtUsd(liq)} of liquidity (${(vol / liq).toFixed(1)}× turnover). ${vol / liq > 5 ? 'That churn is extreme — bots or wash trading can fake demand.' : 'Turnover looks like normal trading rather than churn.'}`
            : `${fmtUsd(vol)} traded in the last 24 hours.`,
        means: 'Total value that changed hands in the pool over the last day. Real demand shows up here, but bots can inflate it by trading with themselves.',
        rule: 'Rule of thumb: volume near or below liquidity is normal. Volume many times the liquidity (5×+) smells like wash trading — do not read it as popularity.',
      };
    case 'holders':
      return {
        title: 'Top 10 holders',
        level: top10 == null ? 'neutral' : top10 > 50 ? 'risk' : top10 > 30 ? 'warn' : 'ok',
        status: top10 == null
          ? 'Holder concentration is not reported for this token.'
          : top10 > 50
            ? `The top 10 wallets hold ${top10}% of supply. One of them selling can dump the price on everyone else.`
            : top10 > 30
              ? `The top 10 wallets hold ${top10}% of supply — concentrated enough that a whale exit hurts.`
              : `The top 10 wallets hold ${top10}% of supply — reasonably spread out for a long-tail token.`,
        means: 'How much of the supply the ten biggest wallets control. If a few wallets hold most of it, they decide the price whenever they sell.',
        rule: 'Rule of thumb: under 30% is healthy, 30–50% is concentrated, over 50% is risky — a single dump can wipe out late buyers.',
      };
    case 'mint':
      return {
        title: 'Mint control',
        level: r.mintAuthority || r.freezeAuthority ? 'risk' : 'ok',
        status: r.mintAuthority && r.freezeAuthority
          ? 'Both mint and freeze authority are still active. Whoever holds them can print new supply and freeze your tokens.'
          : r.mintAuthority
            ? 'Mint authority is still active — new supply can be printed, diluting holders.'
            : r.freezeAuthority
              ? 'Freeze authority is still active — your tokens can be frozen in your wallet.'
              : 'Mint and freeze authority are revoked. Nobody can print more or freeze your tokens.',
        means: 'Mint authority is permission to create brand-new tokens. Freeze authority is permission to lock tokens in someone\'s wallet. Serious projects revoke both.',
        rule: 'Rule of thumb: both revoked is the safe standard. Either one active means you are trusting the team not to use it — that is a real risk, not a formality.',
      };
    case 'poolAge':
      return {
        title: 'Pool age',
        level: age == null ? 'neutral' : age < 1 ? 'risk' : age < 24 ? 'warn' : 'ok',
        status: age == null
          ? 'Pool creation time is not reported.'
          : age < 1
            ? 'This pool is under an hour old. Most rug pulls happen in exactly this window.'
            : age < 24
              ? `This pool is about ${Math.round(age)}h old — still in the window where scams and dumps are most common.`
              : `This pool has survived ${age >= 48 ? `${Math.round(age / 24)} days` : `${Math.round(age)} hours`}. Age alone is not safety, but it has outlived the highest-risk window.`,
        means: 'How long the trading pool has existed. Brand-new pools are where fake tokens, honeypots and instant rug pulls live.',
        rule: 'Rule of thumb: under 1 hour is extreme risk, under 24 hours is high risk, and a pool that has survived weeks has at least passed the first survival test.',
      };
  }
}


/** Deterministic 24h price sample sparkline (labelled sample in UI). */
function Sparkline({ seed, color }: { seed: string; color: string }) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const pts = Array.from({ length: 28 }, (_, i) => {
    h = (h * 1103515245 + 12345) % 2147483648;
    const wave = Math.sin(i / 4.2) * 14 + (h % 17) - 8 + i * 0.9;
    return { x: 8 + i * 11.4, y: 62 - wave };
  });
  return (
    <View style={s.sparkWrap}>
      <View style={s.sparkHead}>
        <Text style={s.tileLabel}>24h price (sample)</Text>
        
      </View>
      <View style={s.sparkBox}>
        {pts.slice(1).map((pt, i) => {
          const a = pts[i];
          const dx = pt.x - a.x, dy = pt.y - a.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          return (
            <View key={i} style={{
              position: 'absolute', left: a.x, top: a.y, width: len, height: 3, borderRadius: 2,
              backgroundColor: color, opacity: 0.55 + (i / pts.length) * 0.45,
              transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
              transformOrigin: 'left center',
            } as any} />
          );
        })}
        <View style={[s.sparkDot, { left: pts[pts.length - 1].x - 4, top: pts[pts.length - 1].y - 4, backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** What-we-found cards: green checks, amber warnings, red flags. */
function findingsFor(r: TokenReport, flags: string[]) {
  const out: { tone: 'ok' | 'warn' | 'risk'; title: string; body: string }[] = [];
  if (!r.mintAuthority && !r.freezeAuthority)
    out.push({ tone: 'ok', title: 'Mint authority revoked', body: 'Nobody can print new supply or freeze your tokens.' });
  if ((r.liquidityUsd ?? 0) >= 100_000)
    out.push({ tone: 'ok', title: 'Healthy liquidity', body: `${fmtUsd(r.liquidityUsd)} in the deepest pool — exits should not crater the price.` });
  if ((r.top10HolderPct ?? 0) > 30)
    out.push({ tone: 'warn', title: 'Concentrated holders', body: `Top 10 wallets hold ${r.top10HolderPct}% of supply.` });
  if (/bonk|meme|doge|pepe|wif/i.test(`${r.name} ${r.symbol}`))
    out.push({ tone: 'warn', title: 'Memecoin volatility', body: 'Memecoins can move 50%+ in a day on sentiment alone. Size accordingly.' });
  for (const f of flags) out.push({ tone: 'risk', title: 'Red flag', body: f });
  if (out.length === 0)
    out.push({ tone: 'ok', title: 'No red flags found', body: 'Still, not financial advice.' });
  return out;
}

/** Bottom sheet explainer: backdrop tap, Got it, Android back and web Esc close it. */
function InfoSheet({ info, onClose }: { info: Info | null; onClose: () => void }) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (info) {
      slide.setValue(0);
      Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 4 }).start();
    }
  }, [info]);
  useEffect(() => {
    if (!info || Platform.OS !== 'web') return;
    const onKey = (e: any) => { if (e.key === 'Escape') onClose(); };
    (globalThis as any).document?.addEventListener?.('keydown', onKey);
    return () => (globalThis as any).document?.removeEventListener?.('keydown', onKey);
  }, [info]);
  if (!info) return null;
  const lv = LEVEL[info.level];
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close explanation">
        <Animated.View
          style={[s.sheet, { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] }]}
        >
          <Pressable onPress={() => {}}>
            <View style={s.grabber} />
            <View style={s.sheetHead}>
              <Text style={s.sheetTitle}>{info.title}</Text>
              <View style={[s.badge, { backgroundColor: lv.soft, borderColor: lv.main }]}>
                <Text style={[s.badgeText, { color: lv.main }]}>{lv.word.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={s.sheetLabel}>STATUS FOR THIS TOKEN</Text>
            <Text style={s.sheetText}>{info.status}</Text>
            <Text style={s.sheetLabel}>WHAT IT MEANS</Text>
            <Text style={s.sheetText}>{info.means}</Text>
            <Text style={s.sheetLabel}>RULE OF THUMB</Text>
            <Text style={s.sheetText}>{info.rule}</Text>
            <Spring onPress={onClose} wrapStyle={{ marginTop: 26 }}>
              <Gradient radius={16} style={s.gotIt}>
                <Text style={s.ctaText}>Got it</Text>
              </Gradient>
            </Spring>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

export default function App() {
  const [addr, setAddr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<TokenReport | null>(null);
  const [watchlist, setWatchlist] = useState<TokenReport[]>([]);
  const [infoKey, setInfoKey] = useState<InfoKey | null>(null);
  const [tab, setTab] = useState<'check' | 'watchlist'>('check');

  async function check(a: string) {
    const target = a.trim();
    if (!isSolanaAddress(target)) { setError('Paste a valid Solana token address first.'); return; }
    setBusy(true); setError(''); setReport(null);
    try { setReport(await fetchTokenReport(target)); }
    catch (e: any) { setError(e?.message ?? 'Lookup failed'); }
    finally { setBusy(false); }
  }

  const scored: Scored | null = report ? scoreToken(report) : null;
  const t = scored ? tone(scored.score) : null;
  const watching = report ? watchlist.some((w) => w.address === report.address) : false;

  return (
    <View style={s.root}>
      {/* ambient glow orbs */}
      <View style={[s.orb, s.orbA]} />
      <View style={[s.orb, s.orbB]} />
      <View style={[s.orb, s.orbC]} />
      <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false}>
        <StatusBar style="light" />

        <Rise>
          <View style={s.brandRow}>
            <LogoMark />
            <View>
              <Text style={s.title}>TailCheck</Text>
              <Text style={s.tagline}>Made for Solana Seeker</Text>
            </View>
            <View style={s.livePill}><View style={s.liveDot} /><Text style={s.liveText}>Seeker</Text></View>
          </View>
          <Text style={s.headline}>Is this token safe to buy?</Text>
          <GradientText text="Know in 5 seconds." style={s.headline} />
        </Rise>

        {tab === 'check' && (
        <Rise delay={80}>
          <View style={s.inputRow}>
            <TextInput
              style={s.input}
              placeholder="Paste a Solana token address"
              placeholderTextColor="#8b8b9e"
              value={addr}
              onChangeText={setAddr}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Spring onPress={() => check(addr)}>
              <Gradient radius={16} style={s.checkBtn}>
                <Text style={s.ctaText}>{busy ? '…' : 'Check'}</Text>
              </Gradient>
            </Spring>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
            {SAMPLES.map((x) => (
              <Spring key={x.addr} style={s.chip} onPress={() => { setAddr(x.addr); check(x.addr); }}>
                <View style={s.chipInner}>
                  <CoinLogo imageUrl={x.imageUrl} symbol={x.label} size={20} />
                  <Text style={s.chipText}>{x.label} <Text style={s.chipTag}>{x.tag}</Text></Text>
                </View>
              </Spring>
            ))}
          </ScrollView>
          <View style={s.readOnly}>
            <Text style={s.lockIcon}>🔒</Text>
            <Text style={s.readOnlyText}>
              <Text style={s.readOnlyBold}>Read-only.</Text> TailCheck never asks for a signature, so your Seed Vault stays untouched.
            </Text>
          </View>
        </Rise>
        )}

        {tab === 'check' && !!error && <Rise><Text style={s.error}>{error}</Text></Rise>}
        {tab === 'check' && busy && <Skeleton />}

        {tab === 'check' && report && scored && t && (
          <Rise>
            <View style={s.card}>
              <View style={s.cardHead}>
                <CoinLogo imageUrl={report.imageUrl} symbol={report.symbol} size={52} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{report.name} <Text style={s.nameSym}>· {report.symbol}</Text></Text>
                  <Pressable onPress={() => Share.share({ message: report.address })}>
                    <Text style={s.addr}>{report.address.slice(0, 6)}…{report.address.slice(-6)}  ⧉</Text>
                  </Pressable>
                </View>
                <Spring style={[s.starBtn, watching && s.actionOn]} onPress={() =>
                  setWatchlist((w) => watching ? w.filter((x) => x.address !== report.address) : [report, ...w])}>
                  <Text style={[s.starText, watching && { color: '#22e6a1' }]}>{watching ? '★' : '☆'}</Text>
                </Spring>
              </View>
              {report.demo && <Text style={s.demo}>Demo data — add a CoinGecko API key for live results</Text>}

              <ScoreRing score={scored.score} color={t.main} />
              <Text style={[s.verdict, { color: t.main }]}>
                {scored.score >= 75 ? 'Looks safe' : scored.verdict}
              </Text>
              <Text style={s.verdictSub}>
                {scored.score >= 75
                  ? 'No major red flags found. Still size your trade carefully.'
                  : scored.flags[0] ?? 'Check the breakdown below before buying.'}
              </Text>
              <Sparkline seed={report.address} color={t.main} />

              <View style={s.grid}>
                {([
                  ['price', 'Price', fmtPrice(report.priceUsd)],
                  ['liquidity', 'Liquidity', fmtUsd(report.liquidityUsd)],
                  ['volume', '24h volume', fmtUsd(report.volume24hUsd)],
                  ['holders', 'Top 10 holders', report.top10HolderPct == null ? '—' : `${report.top10HolderPct}%`],
                ] as [InfoKey, string, string][]).map(([key, k, v]) => (
                  <Spring key={key} wrapStyle={s.tileWrap} style={s.tile} onPress={() => setInfoKey(key)}>
                    <View style={s.tileHead}>
                      <Text style={s.tileLabel}>{k}</Text>
                      <View style={s.infoIcon}><Text style={s.infoIconText}>i</Text></View>
                    </View>
                    <Text style={s.tileValue}>{v}</Text>
                  </Spring>
                ))}
              </View>

              <Text style={s.breakTitle}>Score breakdown <Text style={s.breakHint}>tap a row to learn more</Text></Text>
              <View style={s.breakCard}>
                {breakdownToken(report).map((row: any, idx: number, arr: any[]) => {
                  const barColor = row.status === 'ok' ? '#22e6a1' : row.status === 'warn' ? '#f59e0b' : '#ff5c7a';
                  return (
                    <Spring
                      key={row.key}
                      style={[s.breakRow, idx < arr.length - 1 && s.breakRowDivider]}
                      onPress={() => setInfoKey(row.key as InfoKey)}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={s.breakTop}>
                          <Text style={s.breakLabel}>{row.label}</Text>
                          <View style={s.breakScoreWrap}>
                            <Text style={[s.breakPoints, { color: barColor }]}>{row.factorScore}</Text>
                            <View style={s.infoIcon}><Text style={s.infoIconText}>i</Text></View>
                          </View>
                        </View>
                        <GradientBar pct={row.factorScore} warn={row.status !== 'ok'} />
                      </View>
                    </Spring>
                  );
                })}
              </View>

              <Text style={s.breakTitle}>What we found</Text>
              {findingsFor(report, scored.flags).map((f, i) => {
                const c = f.tone === 'ok' ? '#22e6a1' : f.tone === 'warn' ? '#f59e0b' : '#ff5c7a';
                return (
                  <View key={i} style={s.flagRow}>
                    <View style={[s.flagAccent, { backgroundColor: c }]} />
                    <View style={[s.flagIconBox, { backgroundColor: f.tone === 'ok' ? 'rgba(34,230,161,0.14)' : f.tone === 'warn' ? 'rgba(245,158,11,0.14)' : 'rgba(255,92,122,0.14)' }]}>
                      <Text style={[s.flagIcon, { color: c }]}>{f.tone === 'ok' ? '✓' : '!'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.findTitle}>{f.title}</Text>
                      <Text style={s.flagText}>{f.body}</Text>
                    </View>
                  </View>
                );
              })}

              <View style={s.row}>
                <Spring
                  style={[s.action, watching && s.actionOn]}
                  onPress={() =>
                    setWatchlist((w) =>
                      watching ? w.filter((x) => x.address !== report.address) : [report, ...w],
                    )
                  }
                >
                  <Text style={s.actionText}>{watching ? '★ Watching' : '☆ Watch'}</Text>
                </Spring>
                <Spring
                  style={s.action}
                  onPress={() =>
                    Share.share({
                      message: `TailCheck: ${report.name} ($${report.symbol}) scored ${scored.score}/100 — ${scored.verdict}. Liquidity ${fmtUsd(report.liquidityUsd)}. Data by CoinGecko.`,
                    })
                  }
                >
                  <Text style={s.actionText}>Share verdict</Text>
                </Spring>
              </View>
            </View>
          </Rise>
        )}

        {tab === 'watchlist' && (
          <Rise delay={60}>
            <Text style={s.section}>Watchlist</Text>
            {watchlist.length === 0 && (
              <View style={s.readOnly}>
                <Text style={s.lockIcon}>☆</Text>
                <Text style={s.readOnlyText}>Nothing here yet. Check a token and tap Watch to pin its verdict here.</Text>
              </View>
            )}
            {watchlist.map((w) => {
              const ws: Scored = scoreToken(w);
              const wt = tone(ws.score);
              return (
                <Spring key={w.address} style={s.watchCard} onPress={() => { setTab('check'); check(w.address); }}>
                  <CoinLogo imageUrl={w.imageUrl} symbol={w.symbol} size={46} />
                  <View style={[s.watchScore, { backgroundColor: wt.soft }]}>
                    <Text style={[s.watchScoreText, { color: wt.main }]}>{ws.score}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.watchName}>{w.name} <Text style={s.sym}>${w.symbol}</Text></Text>
                    <Text style={s.addr}>{w.address.slice(0, 8)}…{w.address.slice(-6)} · tap to re-check</Text>
                  </View>
                  <Text style={s.chev}>›</Text>
                </Spring>
              );
            })}
          </Rise>
        )}

        <Text style={s.foot}>Data by CoinGecko · Solana mainnet · Not financial advice</Text>
      </ScrollView>
      <View style={s.bottomNav}>
        <Spring wrapStyle={{ flex: 1 }} onPress={() => setTab('check')}>
          {tab === 'check' ? (
            <Gradient radius={999} style={s.navActive}><Text style={s.navActiveText}>🛡  Check</Text></Gradient>
          ) : (
            <View style={s.navItem}><Text style={s.navText}>🛡  Check</Text></View>
          )}
        </Spring>
        <Spring wrapStyle={{ flex: 1 }} onPress={() => setTab('watchlist')}>
          {tab === 'watchlist' ? (
            <Gradient radius={999} style={s.navActive}><Text style={s.navActiveText}>☆  Watchlist</Text></Gradient>
          ) : (
            <View style={s.navItem}><Text style={s.navText}>☆  Watchlist</Text></View>
          )}
        </Spring>
      </View>
      <InfoSheet
        info={infoKey && report ? infoFor(infoKey, report) : null}
        onClose={() => setInfoKey(null)}
      />
    </View>
  );
}

const glass = {
  backgroundColor: '#0b0b13',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.08)',
  borderRadius: 24,
} as const;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050508' },
  orb: { position: 'absolute', borderRadius: 999 },
  orbA: { width: 340, height: 520, top: -140, left: -240, backgroundColor: 'rgba(124,58,237,0.10)' },
  orbB: { width: 340, height: 520, top: -140, right: -240, backgroundColor: 'rgba(16,185,129,0.08)' },
  orbC: { width: 300, height: 300, top: 300, alignSelf: 'center', backgroundColor: 'rgba(59,130,246,0.04)' },
  pad: { padding: 20, paddingTop: 52, paddingBottom: 130 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: {
    width: 56, height: 56, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#7c3aed', shadowOpacity: 0.55, shadowRadius: 18, elevation: 8,
  },
  logoLines: { gap: 5 },
  logoBar: { height: 5, borderRadius: 3, backgroundColor: '#05050c' },
  title: { color: '#ffffff', fontSize: 29, fontWeight: '900', letterSpacing: -0.5 },
  tagline: { color: '#9a9aad', fontSize: 13, fontWeight: '500', marginTop: 2 },
  headline: { color: '#ffffff', fontSize: 30, lineHeight: 41, fontWeight: '900', letterSpacing: -1, marginTop: 34 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 34,
    backgroundColor: '#101018', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    borderRadius: 24, padding: 8, paddingLeft: 18,
  },
  checkBtn: { paddingHorizontal: 28, paddingVertical: 17, alignItems: 'center', justifyContent: 'center' },
  chipRow: { flexDirection: 'row', gap: 10, marginTop: 16, paddingRight: 8 },
  readOnly: {
    flexDirection: 'row', gap: 13, alignItems: 'flex-start', marginTop: 20,
    backgroundColor: 'rgba(124,58,237,0.09)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.16)',
    borderRadius: 22, padding: 18,
  },
  lockIcon: { fontSize: 19, marginTop: 1 },
  readOnlyText: { color: '#c9c9d6', fontSize: 15, lineHeight: 22, flex: 1 },
  readOnlyBold: { color: '#ffffff', fontWeight: '800' },
  bottomNav: {
    position: 'absolute', left: 28, right: 28, bottom: 26, flexDirection: 'row', gap: 6,
    backgroundColor: 'rgba(14,14,20,0.97)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    borderRadius: 999, padding: 6,
    shadowColor: '#000000', shadowOpacity: 0.6, shadowRadius: 24, elevation: 12,
  },
  navActive: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  navActiveText: { color: '#05050c', fontSize: 16, fontWeight: '900' },
  navItem: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  navText: { color: '#9a9aad', fontSize: 16, fontWeight: '700' },
  livePill: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 999,
    backgroundColor: '#101018', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
    paddingHorizontal: 14, paddingVertical: 9,
  },
  liveDot: { width: 9, height: 9, borderRadius: 99, backgroundColor: '#22e6a1' },
  liveText: { color: '#d6d6e2', fontSize: 13, fontWeight: '600' },
  sub: { color: '#a7a7b8', fontSize: 15, lineHeight: 22, marginTop: 16, marginBottom: 20 },
  glass: { ...glass, padding: 18 },
  label: { color: '#9a9aad', fontSize: 10, fontWeight: '800', letterSpacing: 2.2, marginBottom: 10 },
  input: { flex: 1, color: '#ffffff', paddingVertical: 12, fontSize: 16 },
  cta: {
    backgroundColor: '#22e6a1', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 12,
    shadowColor: '#22e6a1', shadowOpacity: 0.45, shadowRadius: 18, elevation: 8,
  },
  ctaText: { color: '#05050c', fontWeight: '900', fontSize: 16, letterSpacing: 0.2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: {
    borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#101018', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
  },
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  avatar: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(124,58,237,0.22)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.45)',
  },
  avatarText: { color: '#c4b5fd', fontWeight: '900' },
  chipText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  chipTag: { color: '#9a9aad', fontWeight: '500', fontSize: 14 },
  error: { color: '#ff5c7a', marginTop: 16, fontSize: 14 },
  card: { ...glass, borderRadius: 28, padding: 20, marginTop: 22 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  name: { color: '#ffffff', fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  nameSym: { color: '#9a9aad', fontSize: 18, fontWeight: '700' },
  starBtn: {
    width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#101018', borderWidth: 1, borderColor: 'rgba(245,158,11,0.45)',
  },
  starText: { color: '#d6d6e2', fontSize: 20 },
  outOf: { color: '#9a9aad', textAlign: 'center', fontSize: 13, marginTop: 12 },
  sparkWrap: { marginTop: 18, borderRadius: 16, padding: 14, backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  sparkHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sparkUp: { fontSize: 12, fontWeight: '800' },
  sparkBox: { height: 84, marginTop: 6 },
  sparkDot: { position: 'absolute', width: 9, height: 9, borderRadius: 99 },
  breakTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTrack: { height: 7, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 9, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 99 },
  findTitle: { color: '#ffffff', fontSize: 15, fontWeight: '800', marginBottom: 3 },
  addr: { color: '#9a9aad', fontSize: 12, marginTop: 3 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  badgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  demo: { color: '#ffb84d', marginTop: 8, fontSize: 12 },
  ringWrap: { width: 200, height: 200, alignSelf: 'center', marginTop: 20 },
  ringCenter: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  ringScore: { fontSize: 64, fontWeight: '900', letterSpacing: -2, lineHeight: 68 },
  ringOf: { color: '#9a9aad', fontSize: 13, fontWeight: '500', marginTop: 2 },
  verdict: { textAlign: 'center', fontSize: 26, fontWeight: '900', marginTop: 14, letterSpacing: -0.5 },
  sym: { color: '#a7a7b8', textAlign: 'center', fontSize: 13, marginTop: 4 },
  verdictSub: { color: '#9a9aad', textAlign: 'center', fontSize: 14, lineHeight: 20, marginTop: 8, paddingHorizontal: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  tileWrap: { width: '47.5%' },
  tile: {
    width: '100%', borderRadius: 16, padding: 14,
    backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  tileLabel: { color: '#9a9aad', fontSize: 13, fontWeight: '500', flex: 1 },
  tileValue: { color: '#ffffff', fontSize: 20, fontWeight: '800', marginTop: 6, letterSpacing: -0.3 },
  infoIcon: {
    width: 18, height: 18, borderRadius: 99, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'transparent',
  },
  infoIconText: { color: '#9a9aad', fontSize: 11, fontWeight: '900', fontStyle: 'italic', lineHeight: 13 },
  breakTitle: { color: '#ffffff', fontSize: 17, fontWeight: '800', marginTop: 24, marginBottom: 12, letterSpacing: -0.3 },
  breakHint: { color: '#9a9aad', fontSize: 13, fontWeight: '500' },
  breakCard: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.02)',
  },
  breakRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 14 },
  breakRowDivider: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  breakScoreWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 99 },
  breakLabel: { color: '#d6d6e2', fontSize: 14, fontWeight: '500' },
  breakDetail: { color: '#a7a7b8', fontSize: 12, marginTop: 2 },
  breakPoints: { fontSize: 15, fontWeight: '900' },
  backdrop: { flex: 1, backgroundColor: 'rgba(3,3,12,0.78)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#0d0d1a', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', padding: 24, paddingBottom: 34,
  },
  grabber: {
    width: 44, height: 5, borderRadius: 99, alignSelf: 'center', marginBottom: 18,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sheetTitle: { color: '#ffffff', fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  sheetLabel: { color: '#9a9aad', fontSize: 10, fontWeight: '800', letterSpacing: 2.2, marginTop: 20, marginBottom: 7 },
  sheetText: { color: '#e8e8f2', fontSize: 15, lineHeight: 22 },
  gotIt: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  flagRow: {
    flexDirection: 'row', gap: 11, alignItems: 'flex-start', marginTop: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 13,
    backgroundColor: 'rgba(10,10,22,0.66)',
  },
  flagIcon: { fontSize: 15, fontWeight: '900' },
  flagText: { color: '#e8e8f2', fontSize: 14, lineHeight: 20, flex: 1 },
  action: {
    flex: 1, alignItems: 'center', borderRadius: 14, paddingVertical: 13,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  actionOn: { backgroundColor: 'rgba(124,58,237,0.22)', borderColor: 'rgba(167,139,250,0.55)' },
  actionText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  section: { color: '#ffffff', fontSize: 17, fontWeight: '900', marginTop: 26, marginBottom: 12 },
  watchCard: {
    ...glass, borderRadius: 18, padding: 14, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', gap: 13,
  },
  watchScore: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  watchScoreText: { fontSize: 16, fontWeight: '900' },
  watchName: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  chev: { color: '#9a9aad', fontSize: 24 },
  skel: { height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.10)' },
  foot: { color: '#8b8b9e', textAlign: 'center', marginTop: 30, fontSize: 13 },
});
