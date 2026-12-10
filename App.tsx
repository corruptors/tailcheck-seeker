import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fetchTokenReport, TokenReport } from './src/coingecko';
// @ts-ignore plain-JS scoring module, unit-tested with node --test
import { scoreToken, isSolanaAddress } from './src/verdict.mjs';

const SAMPLES = [
  { label: 'USDC', tag: 'clean', addr: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: 'BONK', tag: 'memecoin', addr: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'Random', tag: 'long-tail', addr: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' },
];

const fmtUsd = (n: number | null) =>
  n == null ? '—' : n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(1)}k` : `$${n.toFixed(2)}`;
const fmtPrice = (n: number | null) =>
  n == null ? '—' : n >= 1 ? `$${n.toFixed(2)}` : `$${n.toPrecision(2)}`;

type Scored = { score: number; verdict: string; flags: string[] };
const tone = (score: number) =>
  score >= 75
    ? { main: '#2ee6a8', soft: 'rgba(46,230,168,0.14)', label: 'LOW RISK' }
    : score >= 45
      ? { main: '#ffb84d', soft: 'rgba(255,184,77,0.14)', label: 'CAUTION' }
      : { main: '#ff5c7a', soft: 'rgba(255,92,122,0.14)', label: 'HIGH RISK' };

/** Pressable with spring scale feedback — every tap feels alive. */
function Spring({ children, style, onPress }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return (
    <Pressable onPress={onPress} onPressIn={() => to(0.96)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Segmented score ring: 48 ticks light up in sequence, count-up in the middle. */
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

  const TICKS = 48, R = 74;
  const lit = Math.round((shown / 100) * TICKS);
  return (
    <View style={s.ringWrap}>
      {Array.from({ length: TICKS }).map((_, i) => {
        const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
        const on = i < lit;
        return (
          <View
            key={i}
            style={[
              s.tick,
              {
                left: 90 + Math.cos(a) * R - 2,
                top: 90 + Math.sin(a) * R - 7,
                transform: [{ rotate: `${(a * 180) / Math.PI + 90}deg` }],
                backgroundColor: on ? color : 'rgba(255,255,255,0.08)',
                opacity: on ? 0.45 + 0.55 * (i / Math.max(lit, 1)) : 1,
              },
            ]}
          />
        );
      })}
      <View style={s.ringCenter}>
        <Text style={[s.ringScore, { color }]}>{shown}</Text>
        <Text style={s.ringOf}>/ 100</Text>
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

export default function App() {
  const [addr, setAddr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<TokenReport | null>(null);
  const [watchlist, setWatchlist] = useState<TokenReport[]>([]);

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
      <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false}>
        <StatusBar style="light" />

        <Rise>
          <View style={s.brandRow}>
            <View style={s.logo}><Text style={s.logoMark}>◈</Text></View>
            <View>
              <Text style={s.title}>TailCheck</Text>
              <Text style={s.tagline}>SOLANA · SEEKER</Text>
            </View>
            <View style={s.livePill}><View style={s.liveDot} /><Text style={s.liveText}>CoinGecko</Text></View>
          </View>
          <Text style={s.sub}>
            Before you ape a long-tail token, check it in 5 seconds — plain-language safety score, no signature ever asked.
          </Text>
        </Rise>

        <Rise delay={80}>
          <View style={s.glass}>
            <Text style={s.label}>TOKEN ADDRESS</Text>
            <TextInput
              style={s.input}
              placeholder="Paste Solana token address…"
              placeholderTextColor="#5d7268"
              value={addr}
              onChangeText={setAddr}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Spring style={s.cta} onPress={() => check(addr)}>
              <Text style={s.ctaText}>{busy ? 'Checking…' : 'Check token  →'}</Text>
            </Spring>
            <View style={s.row}>
              {SAMPLES.map((x) => (
                <Spring key={x.addr} style={s.chip} onPress={() => { setAddr(x.addr); check(x.addr); }}>
                  <Text style={s.chipText}>{x.label} <Text style={s.chipTag}>{x.tag}</Text></Text>
                </Spring>
              ))}
            </View>
          </View>
        </Rise>

        {!!error && <Rise><Text style={s.error}>{error}</Text></Rise>}
        {busy && <Skeleton />}

        {report && scored && t && (
          <Rise>
            <View style={s.card}>
              <View style={s.cardHead}>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{report.name}</Text>
                  <Text style={s.addr}>{report.address.slice(0, 6)}…{report.address.slice(-6)}</Text>
                </View>
                <View style={[s.badge, { backgroundColor: t.soft, borderColor: t.main }]}>
                  <Text style={[s.badgeText, { color: t.main }]}>{t.label}</Text>
                </View>
              </View>
              {report.demo && <Text style={s.demo}>Demo data — add a CoinGecko API key for live results</Text>}

              <ScoreRing score={scored.score} color={t.main} />
              <Text style={[s.verdict, { color: t.main }]}>{scored.verdict}</Text>
              <Text style={s.sym}>${report.symbol} · {fmtPrice(report.priceUsd)}</Text>

              <View style={s.grid}>
                {[
                  ['Liquidity', fmtUsd(report.liquidityUsd)],
                  ['24h volume', fmtUsd(report.volume24hUsd)],
                  ['Top-10 holders', report.top10HolderPct == null ? '—' : `${report.top10HolderPct}%`],
                  ['Pool age', report.poolAgeHours == null ? '—' : report.poolAgeHours >= 48 ? `${Math.round(report.poolAgeHours / 24)}d` : `${Math.round(report.poolAgeHours)}h`],
                ].map(([k, v]) => (
                  <View key={k} style={s.tile}>
                    <Text style={s.tileLabel}>{k}</Text>
                    <Text style={s.tileValue}>{v}</Text>
                  </View>
                ))}
              </View>

              {scored.flags.length === 0 ? (
                <View style={[s.flagRow, { borderColor: 'rgba(46,230,168,0.35)' }]}>
                  <Text style={[s.flagIcon, { color: '#2ee6a8' }]}>✓</Text>
                  <Text style={s.flagText}>No red flags found. Still, not financial advice.</Text>
                </View>
              ) : (
                scored.flags.map((f) => (
                  <View key={f} style={s.flagRow}>
                    <Text style={[s.flagIcon, { color: t.main }]}>!</Text>
                    <Text style={s.flagText}>{f}</Text>
                  </View>
                ))
              )}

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

        {watchlist.length > 0 && (
          <Rise delay={60}>
            <Text style={s.section}>Watchlist</Text>
            {watchlist.map((w) => {
              const ws: Scored = scoreToken(w);
              const wt = tone(ws.score);
              return (
                <Spring key={w.address} style={s.watchCard} onPress={() => check(w.address)}>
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
    </View>
  );
}

const glass = {
  backgroundColor: 'rgba(255,255,255,0.045)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.09)',
  borderRadius: 24,
} as const;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050b09' },
  orb: { position: 'absolute', borderRadius: 999 },
  orbA: { width: 340, height: 340, top: -140, right: -110, backgroundColor: 'rgba(46,230,168,0.13)' },
  orbB: { width: 280, height: 280, top: 380, left: -150, backgroundColor: 'rgba(20,120,255,0.10)' },
  pad: { padding: 22, paddingTop: 60, paddingBottom: 40 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: {
    width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#2ee6a8', shadowColor: '#2ee6a8', shadowOpacity: 0.55, shadowRadius: 16, elevation: 8,
  },
  logoMark: { color: '#04120a', fontSize: 24, fontWeight: '900' },
  title: { color: '#f2fff8', fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
  tagline: { color: '#7d968a', fontSize: 10, fontWeight: '700', letterSpacing: 2.4, marginTop: 1 },
  livePill: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999,
    backgroundColor: 'rgba(46,230,168,0.10)', borderWidth: 1, borderColor: 'rgba(46,230,168,0.30)',
  },
  liveDot: { width: 7, height: 7, borderRadius: 99, backgroundColor: '#2ee6a8' },
  liveText: { color: '#a9f5d8', fontSize: 11, fontWeight: '700' },
  sub: { color: '#93aa9e', fontSize: 15, lineHeight: 22, marginTop: 16, marginBottom: 20 },
  glass: { ...glass, padding: 18 },
  label: { color: '#7d968a', fontSize: 10, fontWeight: '800', letterSpacing: 2.2, marginBottom: 10 },
  input: {
    backgroundColor: 'rgba(0,0,0,0.35)', color: '#f2fff8', borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 15, fontSize: 15,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)',
  },
  cta: {
    backgroundColor: '#2ee6a8', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 12,
    shadowColor: '#2ee6a8', shadowOpacity: 0.45, shadowRadius: 18, elevation: 8,
  },
  ctaText: { color: '#04120a', fontWeight: '900', fontSize: 16, letterSpacing: 0.2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: {
    borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  chipText: { color: '#dff5ea', fontSize: 13, fontWeight: '700' },
  chipTag: { color: '#7d968a', fontWeight: '500' },
  error: { color: '#ff5c7a', marginTop: 16, fontSize: 14 },
  card: { ...glass, padding: 20, marginTop: 20 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  name: { color: '#f2fff8', fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  addr: { color: '#7d968a', fontSize: 12, marginTop: 3 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  badgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  demo: { color: '#ffb84d', marginTop: 8, fontSize: 12 },
  ringWrap: { width: 180, height: 180, alignSelf: 'center', marginTop: 14 },
  tick: { position: 'absolute', width: 4, height: 14, borderRadius: 99 },
  ringCenter: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  ringScore: { fontSize: 56, fontWeight: '900', letterSpacing: -2 },
  ringOf: { color: '#7d968a', fontSize: 15, fontWeight: '700', marginLeft: 4, marginTop: 22 },
  verdict: { textAlign: 'center', fontSize: 20, fontWeight: '900', marginTop: 2 },
  sym: { color: '#93aa9e', textAlign: 'center', fontSize: 13, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  tile: {
    width: '48.5%', borderRadius: 16, padding: 14,
    backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  tileLabel: { color: '#7d968a', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  tileValue: { color: '#f2fff8', fontSize: 19, fontWeight: '800', marginTop: 5 },
  flagRow: {
    flexDirection: 'row', gap: 11, alignItems: 'flex-start', marginTop: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', borderRadius: 14, padding: 13,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  flagIcon: { fontSize: 14, fontWeight: '900', marginTop: 1 },
  flagText: { color: '#d7e8de', fontSize: 14, lineHeight: 20, flex: 1 },
  action: {
    flex: 1, alignItems: 'center', borderRadius: 14, paddingVertical: 13,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  actionOn: { backgroundColor: 'rgba(46,230,168,0.14)', borderColor: 'rgba(46,230,168,0.45)' },
  actionText: { color: '#eafff4', fontWeight: '800', fontSize: 14 },
  section: { color: '#f2fff8', fontSize: 17, fontWeight: '900', marginTop: 26, marginBottom: 12 },
  watchCard: {
    ...glass, borderRadius: 18, padding: 14, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', gap: 13,
  },
  watchScore: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  watchScoreText: { fontSize: 16, fontWeight: '900' },
  watchName: { color: '#f2fff8', fontSize: 15, fontWeight: '800' },
  chev: { color: '#7d968a', fontSize: 24 },
  skel: { height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.10)' },
  foot: { color: '#5d7268', textAlign: 'center', marginTop: 30, fontSize: 12 },
});
