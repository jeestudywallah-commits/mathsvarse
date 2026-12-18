import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLevelFromXp,
  DEFAULT_PROGRESS,
  evaluateProgressRewards,
  formatSpeedValue,
} from './progression';

test('computeLevelFromXp calculates level and progress percentage cleanly', () => {
  assert.equal(computeLevelFromXp(0).level, 1);
  assert.equal(computeLevelFromXp(1500).level, 2);
  assert.equal(computeLevelFromXp(1500).pct, 50);
});

test('evaluateProgressRewards awards mission and achievement XP and credits once', () => {
  const base = {
    ...DEFAULT_PROGRESS,
    solvedChallengeIds: ['alg-gear-force', 'geo-checkpoint-dist', 'trig-turn-angle'],
  };
  const updated = evaluateProgressRewards({
    progress: base,
    history: [],
    blueprintsCount: 1,
    topSpeedKmh: 350,
  });

  assert.ok(updated.completedMissionIds.includes('mission-first-solve'));
  assert.ok(updated.completedMissionIds.includes('mission-engineer-build'));
  assert.ok(updated.completedMissionIds.includes('mission-350-club'));
  assert.ok(updated.unlockedAchievementIds.includes('ach-first-math'));
  assert.ok(updated.credits > base.credits);
  assert.ok(updated.xp > base.xp);

  // Idempotent on second evaluation
  const second = evaluateProgressRewards({
    progress: updated,
    history: [],
    blueprintsCount: 1,
    topSpeedKmh: 350,
  });
  assert.equal(second.credits, updated.credits);
  assert.equal(second.xp, updated.xp);
});

test('formatSpeedValue converts km/h to mph accurately', () => {
  assert.equal(formatSpeedValue(100, 'kmh'), '100 km/h');
  assert.equal(formatSpeedValue(100, 'mph'), '62 mph');
});
