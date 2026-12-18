import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_RIVALS,
  CAR_PRESETS,
  computeCarStats,
  computeSpoilerAero,
  formatRaceTimer,
} from './carPhysics';

test('formatRaceTimer formats minutes, seconds, and milliseconds', () => {
  assert.equal(formatRaceTimer(0), '0:00.000');
  assert.equal(formatRaceTimer(63.456), '1:03.456');
  assert.equal(formatRaceTimer(458.483), '7:38.483');
  assert.equal(formatRaceTimer(-5), '0:00.000');
});

test('computeSpoilerAero models peak lift before stall angle', () => {
  const low = computeSpoilerAero(10);
  const peak = computeSpoilerAero(28);
  const stalled = computeSpoilerAero(44);
  assert.equal(peak.stalled, false);
  assert.equal(stalled.stalled, true);
  assert.ok(peak.cl > low.cl);
  assert.ok(stalled.inducedCd > peak.inducedCd);
});

test('optimal car preset outperforms unoptimized preset on lap time', () => {
  const optimalStats = computeCarStats(CAR_PRESETS.optimal, 'dry');
  const heavyStats = computeCarStats(CAR_PRESETS.unoptimized, 'dry');
  assert.ok(optimalStats.estimatedLapTimeS < heavyStats.estimatedLapTimeS);
  assert.ok(optimalStats.zeroTo100s < heavyStats.zeroTo100s);
  assert.equal(AI_RIVALS.length, 3);
});
