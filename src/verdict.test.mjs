import { test } from 'node:test';
import assert from 'node:assert';
import { scoreToken, breakdownToken, isSolanaAddress } from './verdict.mjs';

test('clean token scores high', () => {
  const r = scoreToken({ liquidityUsd: 500000, top10HolderPct: 12, poolAgeHours: 5000 });
  assert.equal(r.verdict, 'Looks OK'); assert.ok(r.score >= 75);
});
test('mint+freeze+thin liquidity is high risk', () => {
  const r = scoreToken({ mintAuthority: true, freezeAuthority: true, liquidityUsd: 2000, top10HolderPct: 70, poolAgeHours: 0.5 });
  assert.equal(r.verdict, 'High risk'); assert.ok(r.flags.length >= 4);
});
test('honeypot zeroes score', () => {
  assert.equal(scoreToken({ honeypot: true, liquidityUsd: 999999 }).score, 0);
});
test('address validation', () => {
  assert.ok(isSolanaAddress('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'));
  assert.ok(!isSolanaAddress('not an address!'));
});
test('breakdown mirrors score deductions', () => {
  const t = { mintAuthority: true, liquidityUsd: 8400, top10HolderPct: 57, poolAgeHours: 3 };
  const rows = breakdownToken(t);
  assert.equal(rows.length, 4);
  assert.equal(rows.reduce((a, r) => a + r.points, 0), 100 - scoreToken(t).score);
  assert.equal(rows.find((r) => r.key === 'liquidity').status, 'risk');
  assert.equal(rows.find((r) => r.key === 'poolAge').status, 'warn');
  const clean = breakdownToken({ liquidityUsd: 500000, top10HolderPct: 12, poolAgeHours: 5000 });
  assert.ok(clean.every((r) => r.status === 'ok' && r.points === 0));
});
