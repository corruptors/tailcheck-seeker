import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fetchTokenReport, TokenReport } from './src/coingecko';
// @ts-ignore plain-JS scoring module, unit-tested with node --test
import { scoreToken, isSolanaAddress } from './src/verdict.mjs';

const SAMPLES = [
  { label: 'USDC (clean)', addr: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: 'BONK (memecoin)', addr: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'Random long-tail', addr: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' },
];

const fmtUsd = (n: number | null) =>
  n == null ? '—' : n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `$${(n / 1_000).toFixed(1)}k` : `$${n.toFixed(2)}`;

export default function App() {
  const [addr, setAddr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<TokenReport | null>(null);
  const [watchlist, setWatchlist] = useState<string[]>([]);

  async function check(a: string) {
    const target = a.trim();
    if (!isSolanaAddress(target)) { setError('Paste a valid Solana token address first.'); return; }
    setBusy(true); setError('');
    try { setReport(await fetchTokenReport(target)); }
    catch (e: any) { setError(e?.message ?? 'Lookup failed'); }
    finally { setBusy(false); }
  }

  const scored = report ? scoreToken(report) : null;
  const color = !scored ? '#9fb3a8' : scored.score >= 75 ? '#3ddc84' : scored.score >= 45 ? '#ffc857' : '#ff5c5c';

  return (
    <ScrollView style={s.root} contentContainerStyle={s.pad}>
      <StatusBar style="light" />
      <Text style={s.title}>TailCheck</Text>
      <Text style={s.sub}>Before you ape a long-tail Solana token, check it in 5 seconds. Powered by CoinGecko data, built for Seeker.</Text>

      <TextInput style={s.input} placeholder="Paste Solana token address" placeholderTextColor="#6b7f74"
        value={addr} onChangeText={setAddr} autoCapitalize="none" autoCorrect={false} />
      <Pressable style={s.btn} onPress={() => check(addr)}>
        <Text style={s.btnText}>Check token</Text>
      </Pressable>
      <View style={s.row}>
        {SAMPLES.map((x) => (
          <Pressable key={x.addr} style={s.chip} onPress={() => { setAddr(x.addr); check(x.addr); }}>
            <Text style={s.chipText}>{x.label}</Text>
          </Pressable>
        ))}
      </View>

      {busy && <ActivityIndicator color="#3ddc84" style={{ marginTop: 24 }} />}
      {!!error && <Text style={s.error}>{error}</Text>}

      {report && scored && (
        <View style={s.card}>
          <Text style={s.name}>{report.name} <Text style={s.sym}>${report.symbol}</Text></Text>
          {report.demo && <Text style={s.demo}>Demo data — add a CoinGecko API key for live results</Text>}
          <Text style={[s.score, { color }]}>{scored.score}/100 · {scored.verdict}</Text>
          <View style={s.grid}>
            <Text style={s.stat}>Price{'\n'}{report.priceUsd == null ? '—' : `$${report.priceUsd}`}</Text>
            <Text style={s.stat}>Liquidity{'\n'}{fmtUsd(report.liquidityUsd)}</Text>
            <Text style={s.stat}>24h volume{'\n'}{fmtUsd(report.volume24hUsd)}</Text>
            <Text style={s.stat}>Top-10 holders{'\n'}{report.top10HolderPct == null ? '—' : `${report.top10HolderPct}%`}</Text>
          </View>
          {scored.flags.length === 0
            ? <Text style={s.ok}>No red flags found. Still, this is not financial advice.</Text>
            : scored.flags.map((f: string) => <Text key={f} style={s.flag}>⚠ {f}</Text>)}
          <View style={s.row}>
            <Pressable style={s.chip} onPress={() => setWatchlist((w) => [...new Set([report.address, ...w])])}>
              <Text style={s.chipText}>☆ Watch</Text>
            </Pressable>
            <Pressable style={s.chip} onPress={() => Share.share({ message: `TailCheck: ${report.name} ($${report.symbol}) scored ${scored.score}/100 — ${scored.verdict}. Liquidity ${fmtUsd(report.liquidityUsd)}. Data by CoinGecko.` })}>
              <Text style={s.chipText}>Share verdict</Text>
            </Pressable>
          </View>
        </View>
      )}

      {watchlist.length > 0 && (
        <View style={s.card}>
          <Text style={s.name}>Watchlist</Text>
          {watchlist.map((a) => (
            <Pressable key={a} onPress={() => check(a)}><Text style={s.watch}>{a.slice(0, 8)}…{a.slice(-6)} — tap to re-check</Text></Pressable>
          ))}
        </View>
      )}
      <Text style={s.foot}>Data by CoinGecko · Solana mainnet · Not financial advice</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07130d' },
  pad: { padding: 20, paddingTop: 56 },
  title: { color: '#eafff2', fontSize: 40, fontWeight: '800' },
  sub: { color: '#9fb3a8', fontSize: 15, marginVertical: 10, lineHeight: 21 },
  input: { backgroundColor: '#0e2117', color: '#eafff2', borderRadius: 14, padding: 16, fontSize: 15, borderWidth: 1, borderColor: '#1d3a2a' },
  btn: { backgroundColor: '#3ddc84', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 12 },
  btnText: { color: '#04120a', fontWeight: '800', fontSize: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { borderColor: '#2b5240', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { color: '#c9e8d6', fontSize: 13 },
  error: { color: '#ff5c5c', marginTop: 16 },
  card: { backgroundColor: '#0e2117', borderRadius: 18, padding: 18, marginTop: 20, borderWidth: 1, borderColor: '#1d3a2a' },
  name: { color: '#eafff2', fontSize: 22, fontWeight: '700' },
  sym: { color: '#3ddc84' },
  demo: { color: '#ffc857', marginTop: 4, fontSize: 12 },
  score: { fontSize: 30, fontWeight: '800', marginVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  stat: { color: '#c9e8d6', fontSize: 14, lineHeight: 20, minWidth: '40%' },
  flag: { color: '#ffc857', marginTop: 8, lineHeight: 20 },
  ok: { color: '#3ddc84', marginTop: 8 },
  watch: { color: '#c9e8d6', marginTop: 8 },
  foot: { color: '#6b7f74', textAlign: 'center', marginTop: 28, fontSize: 12 },
});
