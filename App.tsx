import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fetchTokenReport, TokenReport } from './src/coingecko';
// @ts-ignore plain-JS scoring module, unit-tested with node --test
import { scoreToken, breakdownToken, isSolanaAddress } from './src/verdict.mjs';

const SAMPLES = [
  { label: 'USDC', tag: 'clean', addr: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', imageUrl: 'https://coin-images.coingecko.com/coins/images/6319/large/USDC.png' },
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

type InfoKey = 'price' | 'liquidity' | 'volume' | 'holders' | 'mint' | 'poolAge';
type Info = { title: string; level: 'ok' | 'warn' | 'risk' | 'neutral'; status: string; means: string; rule: string };

const LEVEL = {
  ok: { main: '#2ee6a8', soft: 'rgba(46,230,168,0.14)', word: 'Looks OK' },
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
        title: 'Top-10 holders',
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
            <Spring style={s.gotIt} onPress={onClose}>
              <Text style={s.ctaText}>Got it</Text>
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
                  <View style={s.chipInner}>
                    <CoinLogo imageUrl={x.imageUrl} symbol={x.label} size={20} />
                    <Text style={s.chipText}>{x.label} <Text style={s.chipTag}>{x.tag}</Text></Text>
                  </View>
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
                <CoinLogo imageUrl={report.imageUrl} symbol={report.symbol} size={52} />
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
                {([
                  ['price', 'Price', fmtPrice(report.priceUsd)],
                  ['liquidity', 'Liquidity', fmtUsd(report.liquidityUsd)],
                  ['volume', '24h volume', fmtUsd(report.volume24hUsd)],
                  ['holders', 'Top-10 holders', report.top10HolderPct == null ? '—' : `${report.top10HolderPct}%`],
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

              <Text style={s.breakTitle}>Score breakdown <Text style={s.breakHint}>· tap a row</Text></Text>
              {breakdownToken(report).map((row: any) => {
                const lv = LEVEL[row.status as 'ok' | 'warn' | 'risk'];
                return (
                  <Spring key={row.key} style={s.breakRow} onPress={() => setInfoKey(row.key as InfoKey)}>
                    <View style={[s.dot, { backgroundColor: lv.main }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.breakLabel}>{row.label}</Text>
                      <Text style={s.breakDetail}>{row.detail}</Text>
                    </View>
                    <Text style={[s.breakPoints, { color: row.points ? lv.main : '#7d968a' }]}>
                      {row.points ? `−${row.points}` : '±0'}
                    </Text>
                    <View style={s.infoIcon}><Text style={s.infoIconText}>i</Text></View>
                  </Spring>
                );
              })}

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
      <InfoSheet
        info={infoKey && report ? infoFor(infoKey, report) : null}
        onClose={() => setInfoKey(null)}
      />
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
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  avatar: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(46,230,168,0.16)', borderWidth: 1, borderColor: 'rgba(46,230,168,0.35)',
  },
  avatarText: { color: '#a9f5d8', fontWeight: '900' },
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
  tileWrap: { width: '47.5%' },
  tile: {
    width: '100%', borderRadius: 16, padding: 14,
    backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  tileLabel: { color: '#7d968a', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', flex: 1 },
  tileValue: { color: '#f2fff8', fontSize: 19, fontWeight: '800', marginTop: 5 },
  infoIcon: {
    width: 18, height: 18, borderRadius: 99, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(169,245,216,0.45)', backgroundColor: 'rgba(46,230,168,0.10)',
  },
  infoIconText: { color: '#a9f5d8', fontSize: 11, fontWeight: '900', fontStyle: 'italic', lineHeight: 13 },
  breakTitle: { color: '#f2fff8', fontSize: 15, fontWeight: '900', marginTop: 20, marginBottom: 10 },
  breakHint: { color: '#7d968a', fontSize: 12, fontWeight: '600' },
  breakRow: {
    flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 13,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  dot: { width: 9, height: 9, borderRadius: 99 },
  breakLabel: { color: '#f2fff8', fontSize: 14, fontWeight: '800' },
  breakDetail: { color: '#93aa9e', fontSize: 12, marginTop: 2 },
  breakPoints: { fontSize: 15, fontWeight: '900' },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,8,6,0.72)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#0a1712', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', padding: 24, paddingBottom: 34,
  },
  grabber: {
    width: 44, height: 5, borderRadius: 99, alignSelf: 'center', marginBottom: 18,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sheetTitle: { color: '#f2fff8', fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  sheetLabel: { color: '#7d968a', fontSize: 10, fontWeight: '800', letterSpacing: 2.2, marginTop: 20, marginBottom: 7 },
  sheetText: { color: '#d7e8de', fontSize: 15, lineHeight: 22 },
  gotIt: {
    backgroundColor: '#2ee6a8', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 26,
    shadowColor: '#2ee6a8', shadowOpacity: 0.45, shadowRadius: 18, elevation: 8,
  },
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
