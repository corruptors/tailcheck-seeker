import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { fetchTokenReport, fetchTokenList, CURATED_TOKENS, TokenReport, TokenListItem } from './src/coingecko';
import { connectAndSign, signTestMessage, disconnectWallet, fetchSkrBalance, fetchHoldings, type Holding } from './src/wallet';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
// @ts-ignore plain-JS scoring module, unit-tested with node --test
import { scoreToken, breakdownToken, isSolanaAddress } from './src/verdict.mjs';

const SAMPLES = [
  { label: 'SOL', tag: 'Native', addr: 'So11111111111111111111111111111111111111112', imageUrl: 'https://coin-images.coingecko.com/coins/images/21629/large/solana.jpg' },
  { label: 'USDC', tag: 'Stablecoin', addr: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', imageUrl: 'https://coin-images.coingecko.com/coins/images/6319/large/USDC.png' },
  { label: 'BONK', tag: 'Memecoin', addr: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', imageUrl: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg' },
  { label: 'SKR', tag: 'Seeker', addr: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3', imageUrl: 'https://coin-images.coingecko.com/coins/images/70974/large/seeker-logo.jpg' },
  { label: 'Random', tag: 'Long-tail', addr: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', imageUrl: null },
];

/** Bundled Bricolage Grotesque — exact font from the Claude TailCheck artifact. */
const F = {
  regular: 'BricolageGrotesque-Regular',
  medium: 'BricolageGrotesque-Medium',
  semibold: 'BricolageGrotesque-SemiBold',
  bold: 'BricolageGrotesque-Bold',
  extra: 'BricolageGrotesque-ExtraBold',
} as const;

/** Real CoinGecko coin logo, falling back to an initial avatar. */
function CoinLogo({ imageUrl, symbol, size = 40 }: { imageUrl?: string | null; symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (imageUrl && !failed) {
    return (
      <Image
        source={{ uri: imageUrl }}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#262237' }}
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
const GRAD: [number, number, number][] = [[153, 69, 255], [20, 241, 149]]; // #9945FF -> #14F195
function gradColor(f: number) {
  const x = Math.max(0, Math.min(1, f)) * (GRAD.length - 1);
  const i = Math.min(GRAD.length - 2, Math.floor(x));
  const k = x - i;
  const c = GRAD[i].map((v, j) => Math.round(v + (GRAD[i + 1][j] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
let gradSeq = 0;
/** Horizontal purple-blue-green gradient. SVG is sized from onLayout in
 * explicit pixels with a unique gradient id per instance — percentage-sized
 * absolute SVGs and shared ids clip/mis-measure on Android. */
function Gradient({ style, children, radius = 16 }: any) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const idRef = useRef(`tcGrad${++gradSeq}`);
  const id = idRef.current;
  return (
    <View
      style={[{ borderRadius: radius, overflow: 'hidden', backgroundColor: '#19B5FE' }, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (Math.abs(width - box.w) > 0.5 || Math.abs(height - box.h) > 0.5) setBox({ w: width, h: height });
      }}
    >
      {box.w > 0 && box.h > 0 && (
        <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} preserveAspectRatio="none">
          <Defs>
            <SvgGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#9945FF" />
              <Stop offset="0.55" stopColor="#19B5FE" />
              <Stop offset="1" stopColor="#14F195" />
            </SvgGradient>
          </Defs>
          <Rect x="0" y="0" width={box.w} height={box.h} fill={`url(#${id})`} />
        </Svg>
      )}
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
        <View style={[s.logoBar, { width: 20 }]} />
        <View style={[s.logoBar, { width: 14, marginLeft: 6 }]} />
        <View style={[s.logoBar, { width: 20 }]} />
      </View>
    </Gradient>
  );
}

const fmtUsd = (n: number | null) =>
  n == null ? '—' : n >= 1_000_000_000 ? `$${(n / 1_000_000_000).toFixed(1)}B` : n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(1)}k` : `$${n.toFixed(2)}`;
const fmtPrice = (n: number | null) =>
  n == null ? '—' : n >= 1 ? `$${n.toFixed(2)}` : n >= 0.01 ? `$${n.toFixed(3)}` : `$${n.toFixed(8).replace(/0+$/, '')}`;

type Scored = { score: number; verdict: string; flags: string[] };
const tone = (score: number) =>
  score >= 75
    ? { main: '#14F195', soft: 'rgba(20,241,149,0.16)', label: 'LOW RISK' }
    : score >= 45
      ? { main: '#FFC24B', soft: 'rgba(255,194,75,0.14)', label: 'CAUTION' }
      : { main: '#FF5C7A', soft: 'rgba(255,92,122,0.14)', label: 'HIGH RISK' };


/** Proper wallet (dompet) icon: rounded body, flap, card slot + clasp dot. */
function WalletIcon({ color, style }: { color: string; style?: object }) {
  return (
    <Svg width={19} height={19} style={style} viewBox="0 0 24 24" fill="none">
      <Path d="M2.8 8V7a2.6 2.6 0 0 1 2.6-2.6h13a2.4 2.4 0 0 1 2.4 2.4v1.4" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M2.8 8h15.6a2.8 2.8 0 0 1 2.8 2.8v6a2.8 2.8 0 0 1-2.8 2.8H5.6a2.8 2.8 0 0 1-2.8-2.8V8Z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
      <Path d="M21.2 13h-4.6a2.5 2.5 0 0 0 0 5h4.6" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
      <Circle cx={17.2} cy={15.5} r={1.15} fill={color} />
    </Svg>
  );
}


function ShieldIcon({ color, style }: { color: string; style?: object }) {
  return (
    <Svg width={19} height={19} style={style} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2.8l7.8 3.1v5.9c0 4.7-3.3 7.9-7.8 9.4-4.5-1.5-7.8-4.7-7.8-9.4V5.9L12 2.8Z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
      <Path d="M8.9 12.1l2.1 2.1 4.1-4.3" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function ShuffleIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={11} fill="#9945FF" />
      <Path d="M6.5 8.5h2.2c3.4 0 3.4 7 6.8 7h2" stroke="#fff" strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M15.3 13.2l2.3 2.3-2.3 2.3" stroke="#fff" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6.5 15.5h2.2c1.2 0 2-.9 2.7-2.1M13.3 10.6c.6-1.2 1.3-2.1 2.2-2.1h2" stroke="#14F195" strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M15.3 6.2l2.3 2.3-2.3 2.3" stroke="#14F195" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}


function TokensIcon({ color, style }: { color: string; style?: object }) {
  return (
    <Svg width={19} height={19} style={style} viewBox="0 0 24 24" fill="none">
      <Circle cx={8.9} cy={8.9} r={5.7} stroke={color} strokeWidth={1.9} />
      <Path d="M18.37 10.43a5.7 5.7 0 1 1-8.97 4.67" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}
function StarIcon({ color, size = 19, filled = false, style, tab = false }: { color: string; size?: number; filled?: boolean; style?: object; tab?: boolean }) {
  return (
    <Svg width={size} height={size} style={style} viewBox="0 0 24 24" fill="none">
      <Path d={tab ? "M12 3.63l2.17 6.26 6.63.13-5.28 4 1.92 6.34L12 16.58l-5.44 3.78 1.92-6.34-5.28-4 6.63-.13L12 3.63Z" : "M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.57L12 17.57l-5.9 3.1 1.13-6.57L2.45 9.44l6.6-.96L12 2.5Z"} fill={filled ? color : 'none'} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
/** Standard share icon: arrow rising out of a tray, same 24 grid/stroke as star. */
function ShareIcon({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M8.5 5.5L12 2l3.5 3.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 2v13" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M5 12.5H4a1 1 0 0 0-1 1V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6.5a1 1 0 0 0-1-1h-1" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Pressable with spring scale feedback — every tap feels alive. */
function Spring({ children, style, onPress, wrapStyle, scaleTo = 0.97 }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    Animated.timing(scale, { toValue: v, duration: 190, easing: Easing.bezier(0.3, 1.6, 0.5, 1), useNativeDriver: true }).start();
  return (
    <Pressable style={wrapStyle} onPress={onPress} onPressIn={() => to(scaleTo)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Exact Claude gauge: 236px, dashed track, gradient arc score->#9945FF, glow. */
function ScoreRing({ score, color }: { score: number; color: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    anim.setValue(0);
    const id = anim.addListener(({ value }) => setShown(value));
    Animated.timing(anim, {
      toValue: score, duration: 1200, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: false,
    }).start();
    return () => anim.removeListener(id);
  }, [score]);
  const C = 2 * Math.PI * 100;
  const off = C * (1 - Math.max(0, Math.min(100, shown)) / 100);
  return (
    <View style={s.ringWrap}>
      <Svg width={236} height={236} viewBox="0 0 240 240" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGradient id="rg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color} />
            <Stop offset="1" stopColor="#9945FF" />
          </SvgGradient>
        </Defs>
        <Circle cx={120} cy={120} r={113} fill="none" stroke="#262237" strokeWidth={2} strokeDasharray="2.1 8.5" />
        <Circle cx={120} cy={120} r={100} fill="none" stroke="#262237" strokeWidth={14} strokeDasharray="3.46 7.54" />
        <Circle cx={120} cy={120} r={100} fill="none" stroke={color} strokeWidth={22} strokeLinecap="round"
          strokeDasharray={`${C} ${C}`} strokeDashoffset={off} opacity={0.16} />
        <Circle cx={120} cy={120} r={100} fill="none" stroke="url(#rg)" strokeWidth={14} strokeLinecap="round"
          strokeDasharray={`${C} ${C}`} strokeDashoffset={off} />
      </Svg>
      <View style={s.ringCenter}>
        <Text style={[s.ringScore, { color }]}>{Math.round(shown)}</Text>
        <Text style={s.ringOf}>out of 100</Text>
      </View>
    </View>
  );
}

/** Claude breakdown bar: #9945FF -> status colour, grows with stagger. */
function GradientBar({ pct, color, index = 0 }: { pct: number; color: string; index?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1, duration: 1000, delay: 450 + index * 100,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: false,
    }).start();
  }, []);
  const stops: [number, number, number][] = [[153, 69, 255],
    color === '#14F195' ? [20, 241, 149] : color === '#FFC24B' ? [255, 194, 75] : [255, 92, 122]];
  const col = (f: number) => {
    const c = stops[0].map((s0, j) => Math.round(s0 + (stops[1][j] - s0) * f));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  };
  return (
    <View style={s.barTrack}>
      <Animated.View style={{
        width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(2, Math.min(100, pct))}%`] }),
        height: '100%', borderRadius: 9, overflow: 'hidden', flexDirection: 'row',
      }}>
        {Array.from({ length: 24 }).map((_, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: col(i / 23) }} />
        ))}
      </Animated.View>
    </View>
  );
}

/** Fade + rise entrance for cards. */
function Rise({ children, delay = 0, style }: any) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1, duration: 700, delay, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true,
    }).start();
  }, []);
  return (
    <Animated.View
      style={[style, {
        opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
          { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
        ],
      }]}
    >
      {children}
    </Animated.View>
  );
}

/** Claude radar scan: ping rings + gradient core + progress bar. */
function Skeleton() {
  const rings = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loops = rings.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 600),
      Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    Animated.timing(bar, { toValue: 1, duration: 1450, easing: Easing.out(Easing.ease), useNativeDriver: false }).start();
    return () => loops.forEach((l) => l.stop());
  }, []);
  return (
    <View style={s.scanCard}>
      <View style={s.radar}>
        {rings.map((v, i) => (
          <Animated.View key={i} style={[s.radarRing, {
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.35] }) }],
          }]} />
        ))}
        <Gradient radius={999} style={s.radarCore}><View /></Gradient>
      </View>
      <Text style={s.scanText}>Reading the token…</Text>
      <View style={s.scanBarTrack}>
        <Animated.View style={{ height: '100%', overflow: 'hidden', width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}>
          <Gradient radius={9} style={{ flex: 1 }}><View /></Gradient>
        </Animated.View>
      </View>
    </View>
  );
}

type InfoKey = 'price' | 'liquidity' | 'volume' | 'holders' | 'mint' | 'poolAge';
type Info = { title: string; level: 'ok' | 'warn' | 'risk' | 'neutral'; status: string; means: string; rule: string };

const LEVEL = {
  ok: { main: '#14F195', soft: 'rgba(20,241,149,0.16)', word: 'Looks fine' },
  warn: { main: '#FFC24B', soft: 'rgba(255,194,75,0.14)', word: 'Caution' },
  risk: { main: '#FF5C7A', soft: 'rgba(255,92,122,0.14)', word: 'Risky' },
  neutral: { main: '#8791A6', soft: 'rgba(135,145,166,0.14)', word: 'Info' },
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


/**
 * Claude .sp sparkline: card2 radius18, 12px label, 64px chart, 2px line,
 * gradient fill .35 -> 0, draw-in 1.5s after .35s. Curve itself is precise:
 * deterministic series anchored to price, min/max scaled, Catmull-Rom smooth.
 */
function Sparkline({ seed, color, priceUsd }: { seed: string; color: string; priceUsd: number | null }) {
  const W = 300, H = 64, PAD = 4;
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rand = () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
  const N = 33;
  const raw: number[] = []; let level = 0;
  for (let i = 0; i < N; i++) { level += (rand() - 0.47) * 0.055 + Math.sin(i / 5.1) * 0.012; raw.push(level); }
  const anchor = priceUsd && priceUsd > 0 ? priceUsd : 1;
  const values = raw.map((v) => anchor * Math.exp(v - raw[N - 1]));
  const min = Math.min(...values), max = Math.max(...values), span = max - min || anchor * 0.01;
  const lo = min - span * 0.15, hi = max + span * 0.15;
  const pts = values.map((v, i) => ({
    x: PAD + (i / (N - 1)) * (W - PAD * 2),
    y: 5 + (1 - (v - lo) / (hi - lo)) * (H - 12),
  }));
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < N - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(N - 1, i + 2)];
    d += ` C ${(p1.x + (p2.x - p0.x) / 6).toFixed(2)} ${(p1.y + (p2.y - p0.y) / 6).toFixed(2)}, ${(p2.x - (p3.x - p1.x) / 6).toFixed(2)} ${(p2.y - (p3.y - p1.y) / 6).toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  const area = `${d} L ${pts[N - 1].x.toFixed(2)} ${H} L ${pts[0].x.toFixed(2)} ${H} Z`;
  const draw = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(draw, {
      toValue: 1, duration: 1500, delay: 350, easing: Easing.out(Easing.ease), useNativeDriver: false,
    }).start();
  }, []);
  const [prog, setProg] = useState(0);
  useEffect(() => {
    const id = draw.addListener(({ value }) => setProg(value));
    return () => draw.removeListener(id);
  }, []);
  const LEN = 420;
  return (
    <View style={s.sparkWrap}>
      <Text style={s.sparkLabel}>24h price (sample)</Text>
      <Svg width="100%" height={64} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ marginTop: 4 }}>
        <Defs>
          <SvgGradient id="sg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </SvgGradient>
        </Defs>
        <Path d={area} fill="url(#sg)" opacity={prog} />
        <Path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray={`${LEN} ${LEN}`} strokeDashoffset={LEN * (1 - prog)} />
      </Svg>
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
      Animated.timing(slide, { toValue: 1, duration: 500, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start();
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
            <Text style={s.sheetTitle}>{info.title}</Text>
            <View style={[s.rdBox, { borderColor: lv.main }]}>
              <Text style={[s.rdLabel, { color: lv.main }]}>{lv.word} for this token</Text>
              <Text style={s.rdText}>{info.status}</Text>
            </View>
            <Text style={s.sheetLabel}>What it means</Text>
            <Text style={s.sheetText}>{info.means}</Text>
            <Text style={s.sheetLabel}>Rule of thumb</Text>
            <Text style={s.sheetText}>{info.rule}</Text>
            <Spring onPress={onClose} wrapStyle={{ marginTop: 26 }}>
              <Gradient radius={16} style={s.gotIt}>
                <Text style={s.ctaText} numberOfLines={1}>Got it</Text>
              </Gradient>
            </Spring>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    [F.regular]: require('./assets/fonts/BricolageGrotesque-Regular.ttf'),
    [F.medium]: require('./assets/fonts/BricolageGrotesque-Medium.ttf'),
    [F.semibold]: require('./assets/fonts/BricolageGrotesque-SemiBold.ttf'),
    [F.bold]: require('./assets/fonts/BricolageGrotesque-Bold.ttf'),
    [F.extra]: require('./assets/fonts/BricolageGrotesque-ExtraBold.ttf'),
  });
  const [addr, setAddr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<TokenReport | null>(null);
  const [watchlist, setWatchlist] = useState<TokenReport[]>([]);
  const [infoKey, setInfoKey] = useState<InfoKey | null>(null);
  const [walletAddr, setWalletAddr] = useState('');
  const [authToken, setAuthToken] = useState('');
  const [skrBalance, setSkrBalance] = useState<number | null>(null);
  const [holdings, setHoldings] = useState<{sol:number;tokens:Holding[]}|null>(null);
  const [walletMsg, setWalletMsg] = useState('');
  const [walletBusy, setWalletBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [camPerm, requestCamPerm] = useCameraPermissions();
  const openScanner = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!camPerm?.granted) { const r = await requestCamPerm(); if (!r.granted) { setError('Camera permission denied — paste the address instead.'); return; } }
    setScanOpen(true);
  };
  const onScanned = ({ data }: { data: string }) => {
    const m = data.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/);
    setScanOpen(false);
    if (m) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); setAddr(m[0]); check(m[0]); }
    else setError('That QR code does not contain a Solana address.');
  };
  const shortAddr = walletAddr ? `${walletAddr.slice(0, 4)}…${walletAddr.slice(-4)}` : '';
  const connectWallet = async () => {
    if (walletAddr) { setTab('profile'); return; }
    setWalletBusy(true); setWalletMsg('');
    try {
      const r = await connectAndSign();
      setWalletAddr(r.address); setAuthToken(r.authToken);
      setWalletMsg(r.signed ? 'Connected · sign-in message signed ✓' : 'Connected');
      fetchSkrBalance(r.address).then(setSkrBalance).catch(() => {});
      fetchHoldings(r.address).then(setHoldings).catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) { setWalletMsg(`Connect failed: ${String(e?.message ?? e).slice(0, 90)}`); }
    setWalletBusy(false);
  };
  const signTest = async () => {
    if (!walletAddr || !authToken) { connectWallet(); return; }
    setWalletBusy(true);
    try { setWalletMsg(await signTestMessage(authToken, walletAddr) ? 'Sign passed ✓' : 'Sign failed'); }
    catch (e: any) { setWalletMsg(`Sign failed: ${String(e?.message ?? e).slice(0, 90)}`); }
    setWalletBusy(false);
  };
  const disconnect = async () => {
    const token = authToken;
    setWalletAddr(''); setAuthToken(''); setSkrBalance(null); setHoldings(null); setWalletMsg('Disconnected');
    if (token) disconnectWallet(token).catch(() => {});
  };
  const [tab, setTab] = useState<'check' | 'tokens' | 'watchlist' | 'profile'>('check');
  const [tokenList, setTokenList] = useState<TokenListItem[]>(CURATED_TOKENS);
  const [listBusy, setListBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [listLive, setListLive] = useState(false);
  useEffect(() => {
    if (tab !== 'tokens' || listLive) return;
    setListBusy(true);
    fetchTokenList().then((rows) => { setTokenList(rows); setListLive(rows.every((r) => !r.demo)); })
      .catch(() => {}).finally(() => setListBusy(false));
  }, [tab]);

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

  if (!fontsLoaded) return <View style={s.root} />;

  return (
    <View style={s.root}>
      {/* ambient glow orbs */}
      <View style={[s.orb, s.orbA]} />
      <View style={[s.orb, s.orbB]} />
      <View style={[s.orb, s.orbC]} />
      <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false} decelerationRate="normal" scrollEventThrottle={16} overScrollMode="never">
        <StatusBar style="light" />

        <Rise>
          <View style={s.brandRow}>
            <LogoMark />
            <View>
              <Text style={s.title}>TailCheck</Text>
              <Text style={s.tagline}>Made for Solana Seeker</Text>
            </View>
            <Spring wrapStyle={{ marginLeft: 'auto' }} style={[s.livePill, walletAddr ? s.walletPillOn : null]} onPress={connectWallet}>
              <View style={s.liveDot} />
              <Text style={[s.liveText, walletAddr ? s.walletPillTextOn : null]}>{walletBusy ? 'Connecting…' : walletAddr ? shortAddr : '◎ Connect'}</Text>
            </Spring>
          </View>
          <Text style={[s.headline, { marginTop: 6 }]}>Is this token safe to buy?</Text>
          <GradientText text="Know in 5 seconds." style={s.headline} />
        </Rise>

        {tab === 'check' && (
        <Rise key="check-tab" delay={40}>
          <View style={s.inputRow}>
            <TextInput
              style={s.input}
              placeholder="Paste a Solana token address"
              placeholderTextColor="#8791A6"
              value={addr}
              onChangeText={setAddr}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Spring wrapStyle={{ flexShrink: 0 }} onPress={() => check(addr)}>
              <Gradient radius={16} style={s.checkBtn}>
                <Text style={s.ctaText} numberOfLines={1}>{busy ? '…' : 'Check'}</Text>
              </Gradient>
            </Spring>
          </View>
          <Spring style={[s.chip, { alignSelf: 'flex-start', marginTop: 10 }]} onPress={openScanner}>
            <Text style={s.chipText}>▦ Scan QR code</Text>
          </Spring>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
            {SAMPLES.map((x) => (
              <Spring key={x.addr} style={s.chip} onPress={() => { setAddr(x.addr); check(x.addr); }}>
                <View style={s.chipInner}>
                  {x.label === 'Random' ? <ShuffleIcon /> : <CoinLogo imageUrl={x.imageUrl} symbol={x.label} size={20} />}
                  <Text style={s.chipText}>{x.label} <Text style={s.chipTag}>{x.tag}</Text></Text>
                </View>
              </Spring>
            ))}
          </ScrollView>
          <View style={s.readOnly}>
            <Text style={s.lockIcon}>🔒</Text>
            <Text style={s.readOnlyText}>
              <Text style={s.readOnlyBold}>Read-only.</Text> Checks never need a signature. Optionally connect your Seeker wallet to prove ownership — no transaction is ever sent.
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
                  <StarIcon color={watching ? '#14F195' : '#EEF1F7'} size={20} filled={watching} />
                </Spring>
              </View>
              {report.demo && <Text style={s.demo}>Snapshot data — live refresh unavailable{report.diag ? ` (${report.diag})` : ''}</Text>}

              <ScoreRing score={scored.score} color={t.main} />
              <Text style={[s.verdict, { color: t.main }]}>
                {scored.score >= 75 ? 'Looks safe' : scored.verdict}
              </Text>
              <Text style={s.verdictSub}>
                {scored.score >= 75
                  ? 'No major red flags found. Still size your trade carefully.'
                  : scored.flags[0] ?? 'Check the breakdown below before buying.'}
              </Text>
              <Sparkline seed={report.address} color={t.main} priceUsd={report.priceUsd} />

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
                  const barColor = row.status === 'ok' ? '#14F195' : row.status === 'warn' ? '#FFC24B' : '#FF5C7A';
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
                        <GradientBar pct={row.factorScore} color={barColor} index={idx} />
                      </View>
                    </Spring>
                  );
                })}
              </View>

              <Text style={s.breakTitle}>What we found</Text>
              {findingsFor(report, scored.flags).map((f, i) => {
                const c = f.tone === 'ok' ? '#14F195' : f.tone === 'warn' ? '#FFC24B' : '#FF5C7A';
                return (
                  <Rise key={i} delay={700 + i * 90}>
                  <View style={s.flagRow}>
                    <View style={[s.flagAccent, { backgroundColor: c }]} />
                    <View style={[s.flagIconBox, { backgroundColor: f.tone === 'ok' ? 'rgba(20,241,149,0.14)' : f.tone === 'warn' ? 'rgba(255,194,75,0.14)' : 'rgba(255,92,122,0.14)' }]}>
                      <Text style={[s.flagIcon, { color: c }]}>{f.tone === 'ok' ? '✓' : '!'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.findTitle}>{f.title}</Text>
                      <Text style={s.flagText}>{f.body}</Text>
                    </View>
                  </View>
                  </Rise>
                );
              })}

              <View style={s.actionRow}>
                <Spring
                  style={[s.iconAction, watching && s.actionOn]}
                  onPress={() =>
                    setWatchlist((w) =>
                      watching ? w.filter((x) => x.address !== report.address) : [report, ...w],
                    )
                  }
                >
                  <StarIcon color={watching ? '#14F195' : '#EEF1F7'} size={22} filled={watching} />
                </Spring>
                <Spring
                  style={s.iconAction}
                  onPress={() =>
                    Share.share({
                      message: `TailCheck: ${report.name} ($${report.symbol}) scored ${scored.score}/100 — ${scored.verdict}. Liquidity ${fmtUsd(report.liquidityUsd)}. Data by CoinGecko.`,
                    })
                  }
                >
                  <ShareIcon color="#EEF1F7" size={22} />
                </Spring>
              </View>
            </View>
          </Rise>
        )}

        {tab === 'tokens' && (
          <Rise key="tokens-tab" delay={40}>
            <Text style={[s.headline, { marginTop: 4 }]}>Solana tokens</Text>
            <GradientText text="Tap one. See its score." style={s.headline} />
            <Text style={s.listNote}>Prices & liquidity by CoinGecko · tap a row for the full check</Text>
            <View style={[s.inputRow, s.searchRow]}>
              <Text style={s.searchIcon}>⌕</Text>
              <TextInput style={s.input} placeholder="Search name or symbol" placeholderTextColor="#8791A6"
                value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
              {!!query && <Pressable onPress={() => setQuery('')}><Text style={s.clearX}>✕</Text></Pressable>}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
              {['All', 'Major', 'Stable', 'Meme', 'Staking', 'DeFi'].map((c) => (
                <Spring key={c} onPress={() => setCat(c)}>
                  {cat === c ? (
                    <Gradient radius={99} style={s.catChip}><Text style={s.catActiveText} numberOfLines={1}>{c}</Text></Gradient>
                  ) : (
                    <View style={[s.chip, s.catChip]}><Text style={s.chipText}>{c}</Text></View>
                  )}
                </Spring>
              ))}
            </ScrollView>
            {listBusy && <Text style={s.listNote}>Refreshing live CoinGecko data…</Text>}
            {!listBusy && tokenList.some((t) => t.demo) && <Text style={s.demo}>{tokenList.filter((t) => !t.demo).length}/34 live · {tokenList.filter((t) => t.demo).length} snapshot — reopen Tokens to retry</Text>}
            {!listBusy && tokenList
              .filter((t) => (cat === 'All' || t.category === cat) &&
                (`${t.name} ${t.symbol}`.toLowerCase().includes(query.trim().toLowerCase())))
              .map((t, i) => {
                const ts: Scored = scoreToken(t); const tt = tone(ts.score);
                return (
                  <Rise key={t.address} delay={Math.min(i, 6) * 40}>
                    <Spring style={s.tokenRow} scaleTo={0.985} onPress={() => { setTab('check'); setAddr(t.address); check(t.address); }}>
                      <CoinLogo imageUrl={t.imageUrl} symbol={t.symbol} size={44} />
                      <View style={s.tokenMain}>
                        <Text style={s.tokenName} numberOfLines={1} ellipsizeMode="tail">{t.name} <Text style={s.tokenSym}>${t.symbol}</Text></Text>
                        <Text style={s.tokenMeta} numberOfLines={1}>{fmtPrice(t.priceUsd)}  ·  Liq {fmtUsd(t.liquidityUsd)}</Text>
                      </View>
                      <View style={[s.miniScore, { borderColor: tt.main, backgroundColor: tt.soft }]}>
                        <Text style={[s.miniScoreText, { color: tt.main }]}>{ts.score}</Text>
                      </View>
                      <Text style={s.chev}>›</Text>
                    </Spring>
                  </Rise>
                );
              })}
            {!listBusy && tokenList.length > 0 && tokenList.filter((t) => (cat === 'All' || t.category === cat) && (`${t.name} ${t.symbol}`.toLowerCase().includes(query.trim().toLowerCase()))).length === 0 && (
              <View style={s.readOnly}><Text style={s.lockIcon}>⌕</Text><Text style={s.readOnlyText}>No tokens match that search.</Text></View>
            )}
          </Rise>
        )}

        {tab === 'watchlist' && (
          <Rise key="watch-tab" delay={40}>
            <Text style={[s.headline, { marginTop: 6 }]}>Watchlist</Text>
            <GradientText text="Tap a token to re-check it." style={s.headline} />
            {watchlist.length === 0 && (
              <View style={s.readOnly}>
                <Text style={s.lockIcon}>☆</Text>
                <Text style={s.readOnlyText}>Nothing saved yet. Check a token and tap the star to keep it here.</Text>
              </View>
            )}
            {watchlist.map((w, wi) => {
              const ws: Scored = scoreToken(w);
              const wt = tone(ws.score);
              return (
                <Rise key={w.address} delay={wi * 70}>
                <Spring style={s.watchCard} onPress={() => { setTab('check'); check(w.address); }}>
                  <CoinLogo imageUrl={w.imageUrl} symbol={w.symbol} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.watchName}>{w.name} <Text style={s.sym}>${w.symbol}</Text></Text>
                    <Text style={s.addr}>{w.address.slice(0, 8)}…{w.address.slice(-6)} · tap to re-check</Text>
                  </View>
                  <View style={[s.miniScore, { borderColor: wt.main, backgroundColor: wt.soft }]}>
                    <Text style={[s.miniScoreText, { color: wt.main }]}>{ws.score}</Text>
                  </View>
                  <Text style={s.chev}>›</Text>
                </Spring>
                </Rise>
              );
            })}
          </Rise>
        )}

        {tab === 'profile' && (
          <Rise key="profile-tab" delay={40}>
            <Text style={[s.headline, { marginTop: 6 }]}>Wallet</Text>
            <GradientText text="Your Seeker wallet." style={s.headline} />
            <View style={[s.card, { marginTop: 18 }]}>
              <View style={s.cardHead}>
                <CoinLogo imageUrl="https://coin-images.coingecko.com/coins/images/70974/large/seeker-logo.jpg" symbol="SKR" size={52} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{walletAddr ? shortAddr : 'Not connected'}</Text>
                  <Text style={s.addr}>{walletAddr ? `${walletAddr.slice(0, 8)}…${walletAddr.slice(-8)}` : 'Connect to prove ownership — no transaction is ever sent.'}</Text>
                </View>
              </View>
              {!!walletMsg && <Text style={s.demo}>{walletMsg}</Text>}
              <Spring onPress={connectWallet} wrapStyle={{ width: '100%' }} style={{ marginTop: 18 }}>
                <Gradient radius={18} style={s.connectBar}>
                  <Text style={s.connectBarText} numberOfLines={1}>{walletBusy ? 'Connecting…' : walletAddr ? `◎ ${shortAddr} · connected` : '◎ Connect Seeker wallet'}</Text>
                  <Text style={s.connectBarSub} numberOfLines={1}>Mobile Wallet Adapter · authorize + sign message</Text>
                </Gradient>
              </Spring>
              <View style={s.profileRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.tileLabel}>SKR balance</Text>
                  <Text style={s.tileValue}>{walletAddr ? (skrBalance == null ? '…' : `${skrBalance.toLocaleString(undefined, { maximumFractionDigits: 4 })} SKR`) : '— SKR'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.tileLabel}>Network</Text>
                  <Text style={s.tileValue}>Mainnet</Text>
                </View>
              </View>
              {walletAddr && holdings && (() => {
                const known = holdings.tokens.map(h=>({h, meta: CURATED_TOKENS.find(t=>t.address===h.mint)})).filter(x=>x.meta);
                const solMeta = CURATED_TOKENS.find(t=>t.symbol==='SOL');
                const total = holdings.sol*(solMeta?.priceUsd??0) + known.reduce((sum,x)=>sum+x.h.amount*(x.meta!.priceUsd??0),0);
                const rows = [{symbol:'SOL',name:'Solana',amount:holdings.sol,price:solMeta?.priceUsd??0,image:solMeta?.imageUrl}, ...known.map(x=>({symbol:x.meta!.symbol,name:x.meta!.name,amount:x.h.amount,price:x.meta!.priceUsd??0,image:x.meta!.imageUrl}))].filter(r=>r.amount>0);
                return (<View style={{marginTop:18}}>
                  <Text style={s.tileLabel}>Total holdings</Text>
                  <Text style={[s.tileValue,{fontSize:26}]}>${total.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</Text>
                  {rows.length===0 && <Text style={[s.listNote,{marginTop:6,marginBottom:2}]}>No tokens in this wallet yet.</Text>}
                  {rows.map(r=>(<View key={r.symbol} style={s.watchCard}>
                    <CoinLogo imageUrl={r.image} symbol={r.symbol} size={40} />
                    <View style={{flex:1}}><Text style={s.watchName}>{r.name} <Text style={s.sym}>${r.symbol}</Text></Text>
                    <Text style={s.addr}>{r.amount.toLocaleString(undefined,{maximumFractionDigits:4})} {r.symbol}</Text></View>
                    <Text style={s.watchName}>${(r.amount*r.price).toLocaleString(undefined,{maximumFractionDigits:2})}</Text>
                  </View>))}
                  {holdings.tokens.length>known.length && <Text style={s.listNote}>+{holdings.tokens.length-known.length} other token{holdings.tokens.length-known.length>1?'s':''} in wallet</Text>}
                </View>);
              })()}
              <View style={s.actionRow}>
                <Spring wrapStyle={{ flex: 1 }} style={[s.profileBtn, !walletAddr && s.profileBtnOff]} onPress={signTest}>
                  <Text style={s.chipText}>Sign</Text>
                </Spring>
                <Spring wrapStyle={{ flex: 1 }} style={[s.profileBtn, !walletAddr && s.profileBtnOff]} onPress={disconnect}>
                  <Text style={[s.chipText, { color: '#FF5C7A' }]}>Disconnect</Text>
                </Spring>
              </View>
              <Text style={s.listNote}>Token data by CoinGecko · TailCheck is read-only and never sends a transaction.</Text>
            </View>
          </Rise>
        )}

        <Text style={s.foot}>Data by CoinGecko · Mainnet · Not financial advice</Text>
      </ScrollView>
      <View style={s.bottomNav}>
       <View style={s.navInner}>
        <Spring wrapStyle={{ flex: 1 }} onPress={() => setTab('check')}>
          {tab === 'check' ? (
            <Gradient radius={999} style={s.navActive}><View style={s.navRow}><ShieldIcon color="#050309" style={s.navIconShield} /><Text style={s.navActiveText}>Check</Text></View></Gradient>
          ) : (
            <View style={s.navItem}><View style={s.navRow}><ShieldIcon color="#8791A6" style={s.navIconShield} /><Text style={s.navText}>Check</Text></View></View>
          )}
        </Spring>
        <Spring wrapStyle={{ flex: 1 }} onPress={() => setTab('tokens')}>
          {tab === 'tokens' ? (
            <Gradient radius={999} style={s.navActive}><View style={s.navRow}><TokensIcon color="#050309" style={s.navIconTokens} /><Text style={s.navActiveText}>Tokens</Text></View></Gradient>
          ) : (
            <View style={s.navItem}><View style={s.navRow}><TokensIcon color="#8791A6" style={s.navIconTokens} /><Text style={s.navText}>Tokens</Text></View></View>
          )}
        </Spring>
        <Spring wrapStyle={{ flex: 1 }} onPress={() => setTab('watchlist')}>
          {tab === 'watchlist' ? (
            <Gradient radius={999} style={s.navActive}><View style={s.navRow}><StarIcon color="#050309" tab style={s.navIconStar} /><Text style={s.navActiveText}>Watchlist</Text></View></Gradient>
          ) : (
            <View style={s.navItem}><View style={s.navRow}><StarIcon color="#8791A6" tab style={s.navIconStar} /><Text style={s.navText}>Watchlist</Text></View></View>
          )}
        </Spring>
        <Spring wrapStyle={{ flex: 1 }} onPress={() => setTab('profile')}>
          {tab === 'profile' ? (
            <Gradient radius={999} style={s.navActive}><View style={s.navRow}><WalletIcon color="#050309" style={s.navIconWallet} /><Text style={s.navActiveText}>Wallet</Text></View></Gradient>
          ) : (
            <View style={s.navItem}><View style={s.navRow}><WalletIcon color="#8791A6" style={s.navIconWallet} /><Text style={s.navText}>Wallet</Text></View></View>
          )}
        </Spring>
       </View>
      </View>
      <Modal visible={scanOpen} animationType="slide" onRequestClose={() => setScanOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#08070D' }}>
          <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
          <Spring style={[s.chip, { alignSelf: 'center', margin: 20 }]} onPress={() => setScanOpen(false)}>
            <Text style={s.chipText}>Cancel scan</Text>
          </Spring>
        </View>
      </Modal>
      <InfoSheet
        info={infoKey && report ? infoFor(infoKey, report) : null}
        onClose={() => setInfoKey(null)}
      />
    </View>
  );
}

const glass = {
  backgroundColor: '#12101B',
  borderWidth: 1,
  borderColor: '#262237',
  borderRadius: 24,
} as const;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08070D' },
  orb: { position: 'absolute', borderRadius: 999 },
  orbA: { width: 420, height: 320, top: -110, right: -180, backgroundColor: 'rgba(20,241,149,0.09)' },
  orbB: { width: 380, height: 380, top: 260, left: -260, backgroundColor: 'rgba(153,69,255,0.16)' },
  orbC: { width: 260, height: 260, top: 90, right: -80, backgroundColor: 'rgba(153,69,255,0.10)' },
  pad: { padding: 18, paddingTop: 52, paddingBottom: 96 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 },
  logo: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  logoLines: { gap: 3 },
  logoBar: { height: 4, borderRadius: 2, backgroundColor: '#050309', transform: [{ skewX: '-24deg' }] },
  title: { color: '#EEF1F7', fontSize: 23, fontWeight: '800', letterSpacing: -0.46, lineHeight: 26, includeFontPadding: false },
  tagline: { color: '#8791A6', fontSize: 12, lineHeight: 15, fontWeight: '400', marginTop: 1, includeFontPadding: false },
  headline: { color: '#EEF1F7', fontSize: 30, lineHeight: 35, fontWeight: '800', letterSpacing: -0.9, marginTop: 0, marginBottom: 0, includeFontPadding: false },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, backgroundColor: '#12101B', borderWidth: 1, borderColor: '#262237', borderRadius: 22, padding: 7 },
  checkBtn: { paddingHorizontal: 18, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  chipRow: { flexDirection: 'row', gap: 8, marginTop: 10, paddingLeft: 2, paddingRight: 18, paddingVertical: 2 },
  readOnly: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 14, backgroundColor: 'rgba(153,69,255,0.10)', borderWidth: 1, borderColor: '#262237', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14 },
  lockIcon: { fontSize: 17, color: '#14F195' },
  readOnlyText: { color: '#8791A6', fontSize: 13, lineHeight: 18.2, flex: 1 },
  readOnlyBold: { color: '#EEF1F7', fontWeight: '600' },
  bottomNav: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', justifyContent: 'center' },
  navActive: { height: 48, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  navActiveText: { color: '#050309', fontSize: 13.5, lineHeight: 17, fontWeight: '700', letterSpacing: -0.1, includeFontPadding: false, textAlignVertical: 'center' },
  navItem: { height: 48, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 20, gap: 4 },
  navIconShield: { marginLeft: -1.4, marginRight: -1.4 },
  navIconTokens: { marginLeft: -0.6, marginRight: -0.6 },
  navIconStar: { marginLeft: -0.6, marginRight: -0.6 },
  navIconWallet: { marginLeft: -0.3, marginRight: -0.3 },
  navText: { color: '#8791A6', fontSize: 13.5, lineHeight: 17, fontWeight: '600', letterSpacing: -0.1, includeFontPadding: false, textAlignVertical: 'center' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 99, backgroundColor: '#12101B', borderWidth: 1, borderColor: '#262237', paddingHorizontal: 11, paddingVertical: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 99, backgroundColor: '#14F195', shadowColor: '#14F195', shadowOpacity: 0.9, shadowRadius: 4 },
  liveText: { color: '#8791A6', fontSize: 12, fontWeight: '400' },
  sub: { color: '#8791A6', fontSize: 15, lineHeight: 22, marginTop: 16, marginBottom: 20 },
  glass: { ...glass, padding: 18 },
  label: { color: '#8791A6', fontSize: 10, fontWeight: '800', letterSpacing: 2.2, marginBottom: 10 },
  input: { flex: 1, color: '#EEF1F7', paddingHorizontal: 12, paddingVertical: 0, height: 44, fontSize: 15, lineHeight: 20, fontWeight: '400', includeFontPadding: false, textAlignVertical: 'center' },
  cta: {
    backgroundColor: '#14F195', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 12,
    shadowColor: '#14F195', shadowOpacity: 0.45, shadowRadius: 18, elevation: 8,
  },
  ctaText: { color: '#050309', fontWeight: '700', fontSize: 15 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { borderRadius: 99, paddingHorizontal: 13, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 1, borderColor: '#262237' },
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  avatar: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(153,69,255,0.10)', borderWidth: 1, borderColor: 'rgba(153,69,255,0.45)',
  },
  avatarText: { color: '#c4b5fd', fontWeight: '900', includeFontPadding: false, textAlignVertical: 'center' },
  chipText: { color: '#EEF1F7', fontSize: 13, lineHeight: 16, fontWeight: '600', includeFontPadding: false, textAlignVertical: 'center' },
  chipTag: { color: '#8791A6', fontWeight: '400', fontSize: 13, lineHeight: 16 },
  error: { color: '#FF5C7A', marginTop: 10, marginHorizontal: 4, fontSize: 13 },
  card: { backgroundColor: '#12101B', borderWidth: 1, borderColor: '#262237', borderRadius: 30, paddingTop: 22, paddingHorizontal: 18, paddingBottom: 18, marginTop: 20, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  name: { color: '#EEF1F7', fontSize: 22, fontWeight: '800', letterSpacing: -0.44 },
  nameSym: { color: '#EEF1F7', fontSize: 22, fontWeight: '800' },
  starBtn: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237' },
  starText: { color: '#EEF1F7', fontSize: 18 },
  outOf: { color: '#8791A6', textAlign: 'center', fontSize: 13, marginTop: 12 },
  sparkWrap: { marginTop: 18, borderRadius: 18, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 6, backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237' },
  sparkHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sparkUp: { fontSize: 12, fontWeight: '800' },
  sparkBox: { height: 96, marginTop: 2 },
  sparkDot: { position: 'absolute', width: 9, height: 9, borderRadius: 99 },
  breakTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTrack: { height: 8, borderRadius: 9, backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237', marginTop: 6, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 99 },
  findTitle: { color: '#EEF1F7', fontSize: 15, fontWeight: '600' },
  addr: { color: '#8791A6', fontSize: 12, marginTop: 3, fontFamily: 'monospace' },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  badgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  demo: { color: '#FFC24B', marginTop: 8, fontSize: 12 },
  ringWrap: { width: 236, height: 236, alignSelf: 'center', marginTop: 14, marginBottom: 4 },
  ringCenter: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  ringScore: { fontSize: 76, fontWeight: '800', letterSpacing: -3.8, lineHeight: 68 },
  ringOf: { color: '#8791A6', fontSize: 13, fontWeight: '400', marginTop: 6 },
  verdict: { textAlign: 'center', fontSize: 24, fontWeight: '800', letterSpacing: -0.48 },
  sym: { color: '#8791A6', textAlign: 'center', fontSize: 13, marginTop: 4 },
  verdictSub: { color: '#8791A6', textAlign: 'center', fontSize: 14, lineHeight: 20.3, marginTop: 6, paddingHorizontal: 24, alignSelf: 'center', maxWidth: 300 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  tileWrap: { width: '48.5%' },
  tile: { width: '100%', borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237' },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  tileLabel: { color: '#8791A6', fontSize: 12, fontWeight: '400', flex: 1 },
  tileValue: { color: '#EEF1F7', fontSize: 20, fontWeight: '600', marginTop: 2, letterSpacing: -0.2 },
  infoIcon: { width: 18, height: 18, borderRadius: 99, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#262237' },
  infoIconText: { color: '#8791A6', fontSize: 11, fontWeight: '600', fontFamily: 'serif', lineHeight: 13 },
  breakTitle: { color: '#EEF1F7', fontSize: 16, fontWeight: '600', marginTop: 22, marginHorizontal: 4, marginBottom: 10 },
  breakHint: { color: '#8791A6', fontSize: 12, fontWeight: '400' },
  breakCard: { borderWidth: 1, borderColor: '#262237', borderRadius: 22, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 6, backgroundColor: '#12101B' },
  breakRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 12 },
  breakRowDivider: { },
  breakScoreWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 99 },
  breakLabel: { color: '#8791A6', fontSize: 13, fontWeight: '400' },
  breakDetail: { color: '#8791A6', fontSize: 12, marginTop: 2 },
  breakPoints: { fontSize: 13, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#12101B', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: '#262237', borderBottomWidth: 0, paddingTop: 10, paddingHorizontal: 20, paddingBottom: 24, maxWidth: 440, width: '100%', alignSelf: 'center' },
  grabber: { width: 40, height: 4, borderRadius: 4, alignSelf: 'center', marginBottom: 16, backgroundColor: '#262237' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sheetTitle: { color: '#EEF1F7', fontSize: 22, fontWeight: '800', letterSpacing: -0.44 },
  sheetLabel: { color: '#8791A6', fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 4 },
  sheetText: { color: '#EEF1F7', fontSize: 15, lineHeight: 22.5 },
  gotIt: { paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  flagRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 8, borderWidth: 1, borderColor: '#262237', borderRadius: 18, paddingVertical: 13, paddingHorizontal: 14, backgroundColor: '#12101B', overflow: 'hidden' },
  flagAccent: { width: 3, position: 'absolute', left: 0, top: 14, bottom: 14, borderRadius: 3 },
  flagIconBox: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  flagIcon: { fontSize: 14, fontWeight: '800' },
  flagText: { color: '#8791A6', fontSize: 13, lineHeight: 18.2, marginTop: 2 },
  action: {
    flex: 1, alignItems: 'center', borderRadius: 14, paddingVertical: 13,
    backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237',
  },
  actionOn: { backgroundColor: 'rgba(153,69,255,0.10)', borderColor: 'rgba(153,69,255,0.55)' },
  actionText: { color: '#EEF1F7', fontWeight: '800', fontSize: 14 },
  section: { color: '#EEF1F7', fontSize: 16, fontWeight: '600', marginTop: 22, marginBottom: 10 },
  watchCard: { backgroundColor: '#12101B', borderWidth: 1, borderColor: '#262237', borderRadius: 22, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 13 },
  watchScore: { width: 54, height: 54, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0A12', borderWidth: 1 },
  watchScoreText: { fontSize: 21, fontWeight: '800' },
  watchName: { color: '#EEF1F7', fontSize: 16, lineHeight: 20, fontWeight: '600', letterSpacing: -0.15, includeFontPadding: false },
  chev: { color: '#5E6780', fontSize: 22, lineHeight: 22, width: 14, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center', marginLeft: -4 },
  skel: { height: 18, borderRadius: 9, backgroundColor: '#262237' },
  sparkLabel: { color: '#8791A6', fontSize: 12, fontWeight: '400' },
  rdBox: { marginTop: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, backgroundColor: '#0B0A12' },
  rdLabel: { fontSize: 14, fontWeight: '600' },
  rdText: { color: '#EEF1F7', fontSize: 15, lineHeight: 22.5, marginTop: 3 },
  scanCard: { backgroundColor: '#12101B', borderWidth: 1, borderColor: '#262237', borderRadius: 28, paddingVertical: 44, paddingHorizontal: 20, marginTop: 20, alignItems: 'center' },
  radar: { width: 96, height: 96, marginBottom: 18, alignItems: 'center', justifyContent: 'center' },
  radarRing: { position: 'absolute', inset: 0, borderRadius: 99, borderWidth: 1.5, borderColor: '#9945FF' },
  radarCore: { width: 24, height: 24, shadowColor: '#9945FF', shadowOpacity: 0.8, shadowRadius: 13 },
  scanText: { color: '#8791A6', fontSize: 15 },
  scanBarTrack: { height: 5, borderRadius: 9, backgroundColor: '#0B0A12', marginTop: 20, width: 220, maxWidth: '100%', overflow: 'hidden' },
  navInner: { width: '100%', maxWidth: 420, height: 58, flexDirection: 'row', gap: 2, padding: 4, borderRadius: 99, backgroundColor: 'rgba(18,16,27,0.92)', borderWidth: 1, borderColor: '#262237' },

  listNote: { color: '#8791A6', fontSize: 12.5, lineHeight: 17, marginTop: 7, includeFontPadding: false },
  searchRow: { marginTop: 16, height: 56, paddingVertical: 6, paddingHorizontal: 8 },
  searchIcon: { color: '#8791A6', fontSize: 21, lineHeight: 21, width: 30, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
  clearX: { color: '#8791A6', fontSize: 14, lineHeight: 18, width: 32, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
  catChip: { height: 36, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center' },
  catActiveText: { color: '#050309', fontSize: 13, lineHeight: 16, fontWeight: '700', includeFontPadding: false, textAlignVertical: 'center' },
  tokenRow: { backgroundColor: '#12101B', borderWidth: 1, borderColor: '#262237', borderRadius: 22, height: 76, paddingHorizontal: 14, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tokenMain: { flex: 1, minWidth: 0, justifyContent: 'center' },
  tokenName: { color: '#EEF1F7', fontSize: 16, lineHeight: 20, fontWeight: '600', letterSpacing: -0.15, includeFontPadding: false },
  tokenSym: { color: '#8791A6', fontSize: 14, lineHeight: 20, fontWeight: '500' },
  tokenMeta: { color: '#8791A6', fontSize: 12.5, lineHeight: 16, marginTop: 3, includeFontPadding: false, fontVariant: ['tabular-nums'] },
  miniScore: { width: 52, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  miniScoreText: { fontSize: 17, lineHeight: 20, fontWeight: '800', letterSpacing: -0.2, includeFontPadding: false, textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
  foot: { color: '#8791A6', textAlign: 'center', marginTop: 26, fontSize: 12 },
  walletPillOn: { borderColor: 'rgba(20,241,149,0.55)', backgroundColor: 'rgba(20,241,149,0.10)' },
  walletPillTextOn: { color: '#14F195', fontWeight: '700' },
  connectBar: { width: '100%', minHeight: 58, paddingVertical: 10, paddingHorizontal: 18, marginBottom: 18, alignItems: 'center', justifyContent: 'center', gap: 2 },
  connectBarText: { color: '#050309', fontSize: 16, lineHeight: 20, fontWeight: '800', includeFontPadding: false, textAlignVertical: 'center' },
  connectBarSub: { color: 'rgba(5,3,9,0.72)', fontSize: 11.5, lineHeight: 15, fontWeight: '600', includeFontPadding: false, textAlignVertical: 'center' },
  actionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginTop: 20, marginBottom: 4 },
  iconAction: { width: 56, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237' },
  iconActionText: { color: '#EEF1F7', fontSize: 22, lineHeight: 24, fontWeight: '700', includeFontPadding: false, textAlignVertical: 'center', textAlign: 'center' },
  profileRow: { flexDirection: 'row', gap: 10, marginTop: 18, backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237', borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  profileBtn: { width: '100%', height: 52, paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0A12', borderWidth: 1, borderColor: '#262237' },
  profileBtnOff: { opacity: 0.45 },
});

// Map each style's declared weight onto the bundled Bricolage Grotesque face so
// no text falls back to the platform font or gets faux-bolded.
for (const style of Object.values(s) as any[]) {
  const w = String(style.fontWeight ?? '400');
  style.fontFamily =
    w === '900' || w === '800' ? F.extra :
    w === '700' ? F.bold :
    w === '600' ? F.semibold :
    w === '500' ? F.medium : F.regular;
  delete style.fontWeight;
}
