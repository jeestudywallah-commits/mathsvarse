import test from 'node:test';
import assert from 'node:assert/strict';
import { CBSE_CHAPTERS } from './cbseCurriculum';
import {
  CITY_DISCOVERY_MISSIONS,
  CITY_MATH_LANDMARKS,
  computeLandmarkSimulation,
  filterLandmarksByCbse,
  findNearbyLandmarks,
  gradeLandmarkChallenge,
} from './cityDiscovery';

test('every city landmark CBSE chapter reference maps accurately to cbseCurriculum', () => {
  assert.ok(CITY_MATH_LANDMARKS.length >= 16);
  for (const lm of CITY_MATH_LANDMARKS) {
    assert.ok(lm.cbseRefs.length >= 1, `${lm.id} must map to at least 1 CBSE chapter`);
    for (const ref of lm.cbseRefs) {
      const ch = CBSE_CHAPTERS.find((c) => c.id === ref.chapterId);
      assert.ok(ch, `Missing CBSE chapter ${ref.chapterId} referenced by ${lm.id}`);
      assert.equal(ref.classId, ch.classId);
      assert.equal(ref.chapterNo, ch.chapterNo);
      assert.equal(ref.chapterTitle, ch.title);
    }
  }
});

test('findNearbyLandmarks detects proximity accurately based on player coordinates', () => {
  const nearRoundabout = findNearbyLandmarks(0, -50);
  assert.equal(nearRoundabout[0].landmark.id, 'lm-roundabout');
  assert.equal(nearRoundabout[0].inDiscoverZone, true);

  const farAway = findNearbyLandmarks(500, 500);
  assert.equal(farAway[0].inDiscoverZone, false);
});

test('filterLandmarksByCbse filters accurately by Class and Chapter', () => {
  const class9 = filterLandmarksByCbse('class9');
  assert.ok(class9.length >= 5);
  assert.ok(class9.every((l) => l.cbseRefs.some((r) => r.classId === 'class9')));

  const trigApps = filterLandmarksByCbse('class10', 'c10-9');
  assert.ok(trigApps.some((l) => l.id === 'lm-skyscraper'));
});

test('computeLandmarkSimulation returns accurate formulas and metrics', () => {
  const rb = computeLandmarkSimulation('roundabout', 10, 5);
  assert.equal(rb.primaryValue, '62.8 m');

  const trig = computeLandmarkSimulation('heightTrig', 40, 45);
  assert.equal(trig.primaryValue, '40.0 m');

  const truss = computeLandmarkSimulation('trussTriangle', 3, 4);
  assert.equal(truss.primaryValue, '5.00 m');

  const dist = computeLandmarkSimulation('twoPointDist', 60, 80);
  assert.equal(dist.primaryValue, '100.0 m');
});

test('discovery missions track progress accurately across all 7 missions', () => {
  assert.equal(CITY_DISCOVERY_MISSIONS.length, 7);
  const discovered = ['lm-roundabout', 'lm-stadium', 'lm-truss-bridge', 'lm-skyscraper', 'lm-crossroad-origin', 'lm-tunnel', 'lm-factory'];
  const solved = ['lm-roundabout', 'lm-truss-bridge', 'lm-skyscraper', 'lm-tunnel', 'lm-factory'];

  const allCat = CITY_DISCOVERY_MISSIONS.find((m) => m.id === 'mission-all-categories')!;
  assert.equal(allCat.matcher(discovered, solved), 4);

  const solve5 = CITY_DISCOVERY_MISSIONS.find((m) => m.id === 'mission-solve-5')!;
  assert.equal(solve5.matcher(discovered, solved), 5);

  const ind = CITY_DISCOVERY_MISSIONS.find((m) => m.id === 'mission-industry')!;
  assert.equal(ind.matcher(discovered, solved), 2);
});

test('landmark challenge grading validates answers within tolerance', () => {
  const bridge = CITY_MATH_LANDMARKS.find((l) => l.id === 'lm-truss-bridge')!;
  assert.equal(gradeLandmarkChallenge(bridge, 13), true);
  assert.equal(gradeLandmarkChallenge(bridge, 17), false);
});
