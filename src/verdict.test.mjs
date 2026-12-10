import { test } from 'node:test';
import assert from 'node:assert';
import { scoreToken, isSolanaAddress } from './verdict.mjs';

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
