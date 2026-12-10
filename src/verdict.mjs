// Pure scoring logic — shared by the app and node tests.
export function scoreToken(t) {
  let score = 100;
  const flags = [];
  if (t.mintAuthority) { score -= 25; flags.push('Mint authority still active — supply can be inflated'); }
  if (t.freezeAuthority) { score -= 20; flags.push('Freeze authority active — your tokens can be frozen'); }
  if ((t.liquidityUsd ?? 0) < 10000) { score -= 25; flags.push('Liquidity under $10k — exit may be impossible'); }
  else if ((t.liquidityUsd ?? 0) < 50000) { score -= 10; flags.push('Thin liquidity under $50k — expect heavy slippage'); }
  if ((t.top10HolderPct ?? 0) > 50) { score -= 20; flags.push('Top 10 holders own over 50% — dump risk'); }
  else if ((t.top10HolderPct ?? 0) > 30) { score -= 10; flags.push('Top 10 holders own over 30%'); }
  if ((t.poolAgeHours ?? 999) < 1) { score -= 15; flags.push('Pool is under 1 hour old'); }
  else if ((t.poolAgeHours ?? 999) < 24) { score -= 5; flags.push('Pool is under 24 hours old'); }
  if (t.honeypot) { score = 0; flags.push('Honeypot signals detected — do not buy'); }
  score = Math.max(0, Math.min(100, score));
  const verdict = score >= 75 ? 'Looks OK' : score >= 45 ? 'Caution' : 'High risk';
  return { score, verdict, flags };
}

export function isSolanaAddress(s) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test((s || '').trim());
}
