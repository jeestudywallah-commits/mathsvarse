import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_PRESETS } from './carPhysics';
import {
  appendTelemetrySample,
  computeTelemetryPeaks,
  createTelemetryPoint,
  simulateTuningPullSeries,
  stepTuningSim,
  TelemetryPoint,
} from './telemetry';

test('createTelemetryPoint computes totalG and rpmK accurately', () => {
  const pt = createTelemetryPoint({
    timeS: 2.54,
    speedKmh: 182.4,
    rpm: 6450,
    lateralG: 1.2,
    longitudinalG: 0.9,
    gear: 4,
  });
  assert.equal(pt.timeS, 2.5);
  assert.equal(pt.tLabel, '2.5s');
  assert.equal(pt.speedKmh, 182);
  assert.equal(pt.rpmK, 6.45);
  assert.equal(pt.totalG, 1.5);
});

test('appendTelemetrySample enforces rolling cap and resets on clock rewind', () => {
  let buf: TelemetryPoint[] = [];
  for (let i = 1; i <= 10; i++) {
    buf = appendTelemetrySample(
      buf,
      createTelemetryPoint({
        timeS: i * 0.5,
        speedKmh: i * 20,
        rpm: 3000 + i * 300,
        lateralG: 0.3,
        longitudinalG: 0.4,
        gear: 2,
      }),
      5
    );
  }
  assert.equal(buf.length, 5);
  assert.equal(buf[0].timeS, 3.0);

  // Clock rewind triggers clean reset
  const resetBuf = appendTelemetrySample(
    buf,
    createTelemetryPoint({
      timeS: 0.2,
      speedKmh: 10,
      rpm: 1500,
      lateralG: 0,
      longitudinalG: 0.5,
      gear: 1,
    }),
    5
  );
  assert.equal(resetBuf.length, 1);
  assert.equal(resetBuf[0].timeS, 0.2);
});

test('simulateTuningPullSeries reflects engine power and aero changes in telemetry curves', () => {
  const eco = { ...CAR_PRESETS.balanced, enginePower: 220, tireGrip: 0.95 };
  const hyper = { ...CAR_PRESETS.optimal, enginePower: 680, tireGrip: 1.48 };

  const simEco = simulateTuningPullSeries(eco, 'dry', 55, 0.2);
  const simHyper = simulateTuningPullSeries(hyper, 'dry', 55, 0.2);

  const peaksEco = computeTelemetryPeaks(simEco.points);
  const peaksHyper = computeTelemetryPeaks(simHyper.points);

  assert.ok(peaksHyper.peakSpeedKmh > peaksEco.peakSpeedKmh);
  assert.ok(peaksHyper.peakTotalG > peaksEco.peakTotalG);
  assert.ok(peaksHyper.peakLatG > 0.8 && peaksHyper.peakLatG < 2.6);
  assert.ok(peaksHyper.peakLongG > 0.5);

  const nextPt = stepTuningSim(simHyper.runner, hyper, 0.2, 'dry');
  assert.ok(nextPt.timeS > simHyper.points[simHyper.points.length - 1].timeS);
});
