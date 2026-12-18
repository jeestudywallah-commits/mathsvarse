import {
  CarDesign,
  EnvConditionId,
  IDLE_RPM,
  LiveVehicleState,
  stepVehicleLongitudinal,
} from './carPhysics';

export interface TelemetryPoint {
  timeS: number;
  tLabel: string;
  speedKmh: number;
  rpmK: number; // RPM / 1000 so it overlays cleanly with Speed/G scales
  rpm: number;
  lateralG: number;
  longitudinalG: number;
  totalG: number;
  gear: number;
}

export interface TelemetryPeaks {
  peakSpeedKmh: number;
  peakRpm: number;
  peakLatG: number;
  peakLongG: number;
  peakTotalG: number;
}

export function createTelemetryPoint(params: {
  timeS: number;
  speedKmh: number;
  rpm: number;
  lateralG: number;
  longitudinalG: number;
  gear: number;
}): TelemetryPoint {
  const timeS = Number(params.timeS.toFixed(1));
  const lateralG = Number(Math.abs(params.lateralG).toFixed(2));
  const longitudinalG = Number(params.longitudinalG.toFixed(2));
  const totalG = Number(Math.hypot(lateralG, longitudinalG).toFixed(2));
  const rpm = Math.round(params.rpm);
  return {
    timeS,
    tLabel: `${timeS.toFixed(1)}s`,
    speedKmh: Math.round(params.speedKmh),
    rpmK: Number((rpm / 1000).toFixed(2)),
    rpm,
    lateralG,
    longitudinalG,
    totalG,
    gear: params.gear,
  };
}

export function appendTelemetrySample(
  buffer: TelemetryPoint[],
  point: TelemetryPoint,
  maxPoints = 64
): TelemetryPoint[] {
  const last = buffer[buffer.length - 1];
  // Reset cleanly if simulation restarted (clock jumped backwards)
  const base = last && point.timeS + 0.05 < last.timeS ? [] : buffer;
  const next = [...base, point];
  if (next.length > maxPoints) {
    return next.slice(next.length - maxPoints);
  }
  return next;
}

export function computeTelemetryPeaks(points: TelemetryPoint[]): TelemetryPeaks {
  if (points.length === 0) {
    return {
      peakSpeedKmh: 0,
      peakRpm: 0,
      peakLatG: 0,
      peakLongG: 0,
      peakTotalG: 0,
    };
  }
  let peakSpeedKmh = 0;
  let peakRpm = 0;
  let peakLatG = 0;
  let peakLongG = 0;
  let peakTotalG = 0;
  for (const p of points) {
    if (p.speedKmh > peakSpeedKmh) peakSpeedKmh = p.speedKmh;
    if (p.rpm > peakRpm) peakRpm = p.rpm;
    if (p.lateralG > peakLatG) peakLatG = p.lateralG;
    if (Math.abs(p.longitudinalG) > peakLongG) peakLongG = Math.abs(p.longitudinalG);
    if (p.totalG > peakTotalG) peakTotalG = p.totalG;
  }
  return {
    peakSpeedKmh,
    peakRpm,
    peakLatG: Number(peakLatG.toFixed(2)),
    peakLongG: Number(peakLongG.toFixed(2)),
    peakTotalG: Number(peakTotalG.toFixed(2)),
  };
}

/**
 * Computes throttle, brake, and turn radius for a cyclic 14-second dyno + cornering test profile.
 */
export function getTuningCycleProfile(cycleTimeS: number): {
  throttle: number;
  brake: number;
  turnRadius: number;
} {
  const t = ((cycleTimeS % 14) + 14) % 14;
  if (t < 5.6) {
    // Straight full-throttle launch through gears
    return { throttle: 1, brake: 0, turnRadius: Infinity };
  }
  if (t < 7.8) {
    // Straight-line threshold braking before turn-in
    return { throttle: 0, brake: 0.94, turnRadius: Infinity };
  }
  if (t < 11.4) {
    // Steady-state high-speed sweep (125m apex)
    return { throttle: 0.72, brake: 0, turnRadius: 125 };
  }
  // Exit deceleration back toward next pull
  return { throttle: 0, brake: 0.92, turnRadius: Infinity };
}

export interface TuningSimRunner {
  state: LiveVehicleState;
  elapsedS: number;
}

export function createTuningSimRunner(design: CarDesign): TuningSimRunner {
  return {
    state: {
      speedMs: 0,
      gear: 0,
      rpm: IDLE_RPM,
      fuelL: design.fuelTank,
      wheelAngle: 0,
      lateralG: 0,
      longitudinalG: 0,
    },
    elapsedS: 0,
  };
}

export function stepTuningSim(
  runner: TuningSimRunner,
  design: CarDesign,
  dt = 0.15,
  envId: EnvConditionId = 'dry'
): TelemetryPoint {
  const { throttle, brake, turnRadius } = getTuningCycleProfile(runner.elapsedS);
  const subSteps = 3;
  const subDt = dt / subSteps;
  for (let i = 0; i < subSteps; i++) {
    stepVehicleLongitudinal(runner.state, design, throttle, brake, turnRadius, subDt, envId);
  }
  runner.elapsedS += dt;
  // Reset fuel gently so long live sessions never hit limp mode
  if (runner.state.fuelL < 2) runner.state.fuelL = design.fuelTank;

  return createTelemetryPoint({
    timeS: runner.elapsedS,
    speedKmh: runner.state.speedMs * 3.6,
    rpm: runner.state.rpm,
    lateralG: runner.state.lateralG,
    longitudinalG: runner.state.longitudinalG ?? 0,
    gear: runner.state.gear + 1,
  });
}

export function simulateTuningPullSeries(
  design: CarDesign,
  envId: EnvConditionId = 'dry',
  pointCount = 52,
  dt = 0.2
): { runner: TuningSimRunner; points: TelemetryPoint[] } {
  const runner = createTuningSimRunner(design);
  const points: TelemetryPoint[] = [];
  for (let i = 0; i < pointCount; i++) {
    points.push(stepTuningSim(runner, design, dt, envId));
  }
  return { runner, points };
}
