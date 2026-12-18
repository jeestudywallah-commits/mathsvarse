export type VehicleBodyStyle = 'race' | 'supercar' | 'sports' | 'suv';
export type RimStyle = 'forged' | 'star' | 'aero';
export type SpoilerStyle = 'swan-neck' | 'gt-dual' | 'lip' | 'none';
export type ExhaustStyle = 'dual' | 'quad' | 'side';
export type HeadlightTint = 'xenon' | 'amber' | 'laser-blue' | 'violet';
export type InteriorTrim = 'carbon' | 'crimson' | 'cobalt' | 'tan';
export type PaintFinish = 'metallic' | 'matte' | 'gloss';

export interface CarDesign {
  name: string;
  paintHex: string;
  paintFinish?: PaintFinish;
  wheelRadius: number; // metres (0.24 - 0.44)
  bodyLength: number; // metres (3.8 - 5.0)
  bodyWidth: number; // metres (1.65 - 2.2)
  bodyHeight: number; // metres (0.95 - 1.45)
  weightReduction: number; // kg shaved via lightweight materials (0 - 380)
  enginePower: number; // kW (180 - 720)
  gearRatio: number; // final drive ratio (2.4 - 5.2)
  spoilerAngle: number; // degrees (0 - 45)
  fuelTank: number; // litres (15 - 95)
  aeroDragCd: number; // base drag coeff (0.22 - 0.52)
  tireGrip: number; // friction coeff mu (0.90 - 1.55)
  suspensionStiffness?: number; // 0.6 (soft) - 1.6 (track stiff)
  rideHeightOffset?: number; // metres (-0.05 lowered to +0.07 raised)
  steeringRatio?: number; // 10 (quick race rack) - 18 (comfort)
  brakeLevel?: number; // 1 (iron) - 5 (carbon-ceramic 6-piston)
  exhaustStyle?: ExhaustStyle;
  headlightTint?: HeadlightTint;
  interiorTrim?: InteriorTrim;
  bodyStyle?: VehicleBodyStyle;
  rimStyle?: RimStyle;
  spoilerStyle?: SpoilerStyle;
}

export interface ComputedCarStats {
  wheelCircumference: number; // C = 2πr (m)
  frontalArea: number; // A (m²)
  surfaceArea: number; // approx body surface area (m²)
  bodyVolume: number; // approx body volume (m³)
  chassisMass: number; // kg (dry)
  fuelMass: number; // kg
  totalMass: number; // kg (wet)
  powerToWeight: number; // W/kg
  effectiveCd: number; // base Cd + spoiler induced drag
  spoilerLiftCl: number; // lift/downforce coeff from sin(2θ)
  downforceAt200: number; // N at 200 km/h
  dragForceAt200: number; // N at 200 km/h
  ldRatio: number; // downforce / drag ratio
  peakTorqueNm: number; // engine peak torque
  wheelForce1st: number; // N in 1st gear
  topSpeedKmh: number; // physics-limited top speed
  gearLimitedTopKmh: number; // gearing-limited top speed
  zeroTo100s: number; // simulated 0-100 km/h time (s)
  braking100To0m: number; // stopping distance from 100 km/h (m)
  cornerSpeedR60Kmh: number; // max speed on 60m radius turn (km/h)
  rangeKm: number; // estimated full-throttle range (km)
  budgetUsed: number; // engineering cost ($)
  budgetLimit: number; // budget cap ($)
  overBudget: boolean;
  estimatedLapTimeS: number; // predicted lap on circuit
}

export interface OptimizationInsight {
  id: string;
  parameter: string;
  status: 'optimal' | 'good' | 'suboptimal';
  metric: string;
  formula: string;
  explanation: string;
}

export interface RaceTelemetryFrame {
  t: number;
  distance: number;
  speedMs: number;
  rpm: number;
  gear: number;
  fuelRemaining: number;
  downforce: number;
  drag: number;
  lateralG: number;
}

export interface RaceResultSummary {
  id: string;
  timestamp: number;
  trackName: string;
  playerName: string;
  rivalName: string;
  playerTimeS: number;
  rivalTimeS: number;
  won: boolean;
  marginS: number;
  playerTopSpeedKmh: number;
  rivalTopSpeedKmh: number;
  playerAvgCornerKmh: number;
  rivalAvgCornerKmh: number;
  playerZeroTo100S: number;
  rivalZeroTo100S: number;
  playerFuelLeftPct: number;
  playerDesign: CarDesign;
  rivalDesign: CarDesign;
  playerStats: ComputedCarStats;
  rivalStats: ComputedCarStats;
  insights: OptimizationInsight[];
}

export type TrackId = 'gp' | 'apex' | 'oval' | 'alpine' | 'coastal';
export type EnvConditionId = 'dry' | 'wet' | 'desert';

export interface EnvCondition {
  id: EnvConditionId;
  label: string;
  airDensity: number; // kg/m³
  gripMultiplier: number;
  summary: string;
  skyHex: number;
  fogDensity: number;
}

export const ENV_CONDITIONS: Record<EnvConditionId, EnvCondition> = {
  dry: {
    id: 'dry',
    label: 'Dry Asphalt',
    airDensity: 1.225,
    gripMultiplier: 1.0,
    summary: 'Sunlit Alpine · ρ = 1.225 kg/m³ · 100% grip',
    skyHex: 0x8bb6d9,
    fogDensity: 0.0014,
  },
  wet: {
    id: 'wet',
    label: 'Wet Rain',
    airDensity: 1.24,
    gripMultiplier: 0.72,
    summary: 'Overcast rain · ρ = 1.24 kg/m³ · 72% grip (favors downforce)',
    skyHex: 0x5c6e80,
    fogDensity: 0.0028,
  },
  desert: {
    id: 'desert',
    label: 'Desert Heat',
    airDensity: 1.12,
    gripMultiplier: 0.96,
    summary: 'Golden 38°C · ρ = 1.12 kg/m³ · lower drag & downforce',
    skyHex: 0xd9a87a,
    fogDensity: 0.0015,
  },
};

export interface TrackMapConfig {
  id: TrackId;
  name: string;
  subtitle: string;
  width: number;
  groundHex: string;
  controlPts: [number, number][]; // [x, z] points in metres
}

export const TRACK_MAPS: Record<TrackId, TrackMapConfig> = {
  gp: {
    id: 'gp',
    name: 'Alpine Lago GP',
    subtitle: 'Exact sweeping Alpine Grand Prix circuit matching your reference map',
    width: 18,
    groundHex: '#1f3622',
    controlPts: [
      [130, 35],   // main straight descending right-to-bottom
      [215, 130],  // fast approach to south hairpin
      [175, 190],  // southern corner apex
      [95, 120],   // exit climbing northwest
      [35, 35],    // fast uphill right-hander
      [-25, 10],   // ridge crest
      [-85, 80],   // infield drop
      [-155, 145], // lower-left sweeping loop
      [-235, 120], // far-left hairpin bend
      [-215, 35],  // climbing back north
      [-155, -25], // left S-curve entry
      [-205, -105],// northwest mountain hairpin
      [-145, -170],// north ridge straight
      [-65, -125], // fast chicane dip
      [15, -155],  // northeast crest
      [85, -95],   // high-speed sweeping descent
      [75, -25],   // entry to final straight
    ],
  },
  apex: {
    id: 'apex',
    name: 'Apex Grand Prix',
    subtitle: 'Balanced straights, sweeping S-curves & hairpins',
    width: 16,
    groundHex: '#18241d',
    controlPts: [
      [0, 140],
      [110, 140],
      [195, 105],
      [215, 15],
      [155, -55],
      [85, -30],
      [35, -110],
      [-85, -135],
      [-185, -85],
      [-210, 20],
      [-165, 118],
      [-90, 140],
    ],
  },
  oval: {
    id: 'oval',
    name: 'Velocity Oval',
    subtitle: 'High-speed power & low-drag gearing test',
    width: 18,
    groundHex: '#1f2329',
    controlPts: [
      [-90, 120],
      [90, 120],
      [195, 85],
      [225, 0],
      [195, -85],
      [90, -120],
      [-90, -120],
      [-195, -85],
      [-225, 0],
      [-195, 85],
    ],
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Hairpins',
    subtitle: 'Tight switchbacks favoring grip, braking & downforce',
    width: 14,
    groundHex: '#1a2528',
    controlPts: [
      [-110, 130],
      [40, 130],
      [135, 95],
      [110, 25],
      [195, -15],
      [165, -115],
      [45, -75],
      [-10, -145],
      [-135, -120],
      [-115, -35],
      [-205, 15],
      [-185, 105],
    ],
  },
  coastal: {
    id: 'coastal',
    name: 'Coastal Technical',
    subtitle: 'Fast waterfront straights & rhythmic chicanes',
    width: 15,
    groundHex: '#182624',
    controlPts: [
      [-120, 125],
      [85, 125],
      [185, 110],
      [210, 35],
      [130, -10],
      [160, -90],
      [60, -135],
      [-40, -95],
      [-110, -135],
      [-205, -65],
      [-175, 45],
      [-195, 105],
    ],
  },
};

// Physical constants
export const AIR_DENSITY = 1.225; // kg/m³
export const GRAVITY = 9.81; // m/s²
export const FUEL_DENSITY = 0.75; // kg/L
export const DRIVETRAIN_EFF = 0.88;
export const ROLLING_RESISTANCE_CR = 0.014;
export const MAX_ENGINE_RPM = 8200;
export const IDLE_RPM = 1800;
export const BUDGET_LIMIT = 120000;

// 6-speed gearbox internal ratios
export const GEAR_RATIOS = [3.12, 2.18, 1.59, 1.22, 0.98, 0.81];

export const PAINT_SWATCHES = [
  { name: 'Crimson GT3X', hex: '#8b131a' },
  { name: 'Stealth Black', hex: '#10141b' },
  { name: 'GT3 Lime', hex: '#d9f900' },
  { name: 'Cobalt Aero', hex: '#2864c9' },
  { name: 'Titanium Silver', hex: '#9aa4b2' },
  { name: 'Signal Amber', hex: '#e58a12' },
];

export const CAR_PRESETS: Record<string, CarDesign> = {
  balanced: {
    name: '720S GT3X',
    paintHex: '#8b131a',
    wheelRadius: 0.33,
    bodyLength: 4.54,
    bodyWidth: 2.02,
    bodyHeight: 1.1,
    weightReduction: 210,
    enginePower: 560,
    gearRatio: 3.75,
    spoilerAngle: 22,
    fuelTank: 38,
    aeroDragCd: 0.27,
    tireGrip: 1.42,
    bodyStyle: 'race',
    rimStyle: 'forged',
    spoilerStyle: 'swan-neck',
  },
  optimal: {
    name: 'GT3 R Lime',
    paintHex: '#d9f900',
    wheelRadius: 0.32,
    bodyLength: 4.52,
    bodyWidth: 2.0,
    bodyHeight: 1.12,
    weightReduction: 290,
    enginePower: 565,
    gearRatio: 3.85,
    spoilerAngle: 24,
    fuelTank: 28,
    aeroDragCd: 0.25,
    tireGrip: 1.46,
    bodyStyle: 'race',
    rimStyle: 'aero',
    spoilerStyle: 'gt-dual',
  },
  supercar: {
    name: 'Apex V10 Evo',
    paintHex: '#2864c9',
    wheelRadius: 0.34,
    bodyLength: 4.58,
    bodyWidth: 2.04,
    bodyHeight: 1.14,
    weightReduction: 240,
    enginePower: 640,
    gearRatio: 3.55,
    spoilerAngle: 14,
    fuelTank: 46,
    aeroDragCd: 0.26,
    tireGrip: 1.38,
    bodyStyle: 'supercar',
    rimStyle: 'star',
    spoilerStyle: 'lip',
  },
  sports: {
    name: 'Carrera GT-S',
    paintHex: '#9aa4b2',
    wheelRadius: 0.33,
    bodyLength: 4.5,
    bodyWidth: 1.92,
    bodyHeight: 1.24,
    weightReduction: 150,
    enginePower: 470,
    gearRatio: 3.65,
    spoilerAngle: 10,
    fuelTank: 54,
    aeroDragCd: 0.29,
    tireGrip: 1.3,
    bodyStyle: 'sports',
    rimStyle: 'star',
    spoilerStyle: 'lip',
  },
  suv: {
    name: 'Titan RS SUV',
    paintHex: '#10141b',
    wheelRadius: 0.39,
    bodyLength: 4.86,
    bodyWidth: 2.08,
    bodyHeight: 1.44,
    weightReduction: 90,
    enginePower: 520,
    gearRatio: 3.25,
    spoilerAngle: 8,
    fuelTank: 78,
    aeroDragCd: 0.36,
    tireGrip: 1.16,
    bodyStyle: 'suv',
    rimStyle: 'forged',
    spoilerStyle: 'lip',
  },
  unoptimized: {
    name: 'Heavy Cruiser',
    paintHex: '#d13438',
    wheelRadius: 0.41,
    bodyLength: 4.82,
    bodyWidth: 2.08,
    bodyHeight: 1.34,
    weightReduction: 20,
    enginePower: 370,
    gearRatio: 2.65,
    spoilerAngle: 42,
    fuelTank: 82,
    aeroDragCd: 0.44,
    tireGrip: 0.98,
    bodyStyle: 'suv',
    rimStyle: 'forged',
    spoilerStyle: 'none',
  },
};

export interface RivalPreset {
  id: string;
  label: string;
  subtitle: string;
  design: CarDesign;
}

export const AI_RIVALS: RivalPreset[] = [
  {
    id: 'unoptimized',
    label: 'Titan RS · Heavy SUV',
    subtitle: 'High center of mass, taller tires, higher drag',
    design: { ...CAR_PRESETS.suv, name: 'Titan RS', paintHex: '#c92a2a' },
  },
  {
    id: 'balanced',
    label: 'Silver 911 · Sports Coupe',
    subtitle: 'Balanced gearing, weight, and downforce',
    design: {
      ...CAR_PRESETS.sports,
      name: 'Silver 911',
      paintHex: '#cbd5e1',
      enginePower: 455,
      weightReduction: 175,
      aeroDragCd: 0.295,
      tireGrip: 1.29,
    },
  },
  {
    id: 'optimal',
    label: 'Apex Blue · Supercar',
    subtitle: 'Tightly optimized math under budget cap',
    design: {
      ...CAR_PRESETS.supercar,
      name: 'Apex Blue',
      paintHex: '#1d4ed8',
      enginePower: 515,
      weightReduction: 275,
      aeroDragCd: 0.255,
      tireGrip: 1.41,
      spoilerAngle: 26,
      fuelTank: 28,
      bodyStyle: 'supercar',
      spoilerStyle: 'gt-dual',
    },
  },
];

export function formatRaceTimer(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function computeSpoilerAero(angleDeg: number): {
  cl: number;
  inducedCd: number;
  stalled: boolean;
} {
  const rad = (Math.max(0, Math.min(45, angleDeg)) * Math.PI) / 180;
  // Thin-airfoil lift rises with sin(2θ) up to stall ~32°, then drops sharply
  const stallAngle = 32;
  const stalled = angleDeg > stallAngle;
  let cl = 1.05 * Math.sin(2 * rad);
  if (stalled) {
    const excess = (angleDeg - stallAngle) / 13;
    cl *= Math.max(0.45, 1 - 0.52 * excess);
  }
  const inducedCd = 0.22 * Math.sin(rad) * Math.sin(rad) + (stalled ? 0.08 * ((angleDeg - stallAngle) / 13) : 0);
  return { cl, inducedCd, stalled };
}

export function getEffectivePowerKw(d: CarDesign): number {
  const exhaustBonus = d.exhaustStyle === 'side' ? 1.04 : d.exhaustStyle === 'quad' ? 1.025 : 1.0;
  return d.enginePower * exhaustBonus;
}

export function computeBudget(d: CarDesign): number {
  const engineCost = d.enginePower * 72; // $12.9k - $51.8k
  const weightCost = Math.pow(d.weightReduction / 100, 1.55) * 6500;
  const aeroCost = Math.pow(Math.max(0, 0.54 - d.aeroDragCd) / 0.32, 1.7) * 24000;
  const tireCost = Math.pow(Math.max(0, d.tireGrip - 0.85) / 0.7, 1.5) * 22000;
  const brakeCost = ((d.brakeLevel ?? 3) - 1) * 1400;
  const exhaustCost = d.exhaustStyle === 'side' ? 2400 : d.exhaustStyle === 'quad' ? 1400 : 0;
  const chassisBase = 16000;
  return Math.round(chassisBase + engineCost + weightCost + aeroCost + tireCost + brakeCost + exhaustCost);
}

/**
 * Returns engine torque (Nm) for a given engine RPM and peak power (kW).
 * Uses a realistic parabolic torque curve peaking around 5400 RPM.
 */
export function getEngineTorqueNm(enginePowerKw: number, rpm: number): number {
  const peakPowerW = enginePowerKw * 1000;
  const peakPowerRpm = 7200;
  const peakPowerOmega = (peakPowerRpm * 2 * Math.PI) / 60;
  const torqueAtPeakPower = peakPowerW / peakPowerOmega;
  const peakTorque = torqueAtPeakPower * 1.18;

  const clampedRpm = Math.max(IDLE_RPM, Math.min(MAX_ENGINE_RPM, rpm));
  const norm = (clampedRpm - 5400) / 3600;
  const shape = Math.max(0.58, 1 - 0.32 * norm * norm);
  return peakTorque * shape;
}

export function computeCarStats(
  d: CarDesign,
  envId: EnvConditionId = 'dry'
): ComputedCarStats {
  const env = ENV_CONDITIONS[envId];
  const rho = env.airDensity;
  const susp = d.suspensionStiffness ?? 1.0;
  const rideOffset = d.rideHeightOffset ?? 0;
  const brakeStage = d.brakeLevel ?? 3;
  const effectivePowerKw = getEffectivePowerKw(d);
  // Stiffer track suspension improves cornering load transfer up to ~4%; lower ride height adds ground-effect grip
  const suspGripMult = 0.96 + Math.min(1.6, Math.max(0.6, susp)) * 0.045 - Math.max(0, rideOffset) * 0.35;
  const effGrip = d.tireGrip * env.gripMultiplier * suspGripMult;

  const wheelCircumference = 2 * Math.PI * d.wheelRadius;
  const frontalArea = Number((0.82 * d.bodyWidth * d.bodyHeight).toFixed(3));
  const bodyVolume = Number((0.68 * d.bodyLength * d.bodyWidth * d.bodyHeight).toFixed(2));
  const surfaceArea = Number(
    (2 * (d.bodyLength * d.bodyWidth * 0.72 + d.bodyLength * d.bodyHeight * 0.65 + d.bodyWidth * d.bodyHeight * 0.7)).toFixed(2)
  );

  // Structural mass scales with body volume, engine power, wheel size, minus weight reduction
  const bodyMass = 560 + bodyVolume * 62;
  const engineMass = 75 + d.enginePower * 0.21;
  const wheelMass = 4 * (14 + Math.pow(d.wheelRadius / 0.3, 2.2) * 8);
  const chassisMass = Math.max(620, Math.round(bodyMass + engineMass + wheelMass - d.weightReduction));
  const fuelMass = Number((d.fuelTank * FUEL_DENSITY).toFixed(1));
  const totalMass = chassisMass + fuelMass;

  const { cl: spoilerLiftCl, inducedCd } = computeSpoilerAero(d.spoilerAngle);
  const rideAeroPenalty = Math.max(-0.012, rideOffset * 0.25);
  const effectiveCd = Number(Math.max(0.18, d.aeroDragCd + inducedCd + rideAeroPenalty).toFixed(3));

  const v200 = 200 / 3.6;
  const q200 = 0.5 * rho * v200 * v200;
  const wingArea = 0.58 * (d.bodyWidth / 1.9);
  const groundEffectFactor = Math.max(0.82, 1 - rideOffset * 1.4);
  const downforceAt200 = Math.round(q200 * (spoilerLiftCl * 1.45 + 0.18) * wingArea * 2.1 * groundEffectFactor);
  const dragForceAt200 = Math.round(q200 * effectiveCd * frontalArea);
  const ldRatio = dragForceAt200 > 0 ? Number((downforceAt200 / dragForceAt200).toFixed(2)) : 0;

  const peakTorqueNm = Math.round(getEngineTorqueNm(effectivePowerKw, 5400));
  const wheelForce1st = Math.round(
    (peakTorqueNm * GEAR_RATIOS[0] * d.gearRatio * DRIVETRAIN_EFF) / d.wheelRadius
  );

  // Gear-limited top speed in 6th gear
  const wheelRpmAtRedline = MAX_ENGINE_RPM / (GEAR_RATIOS[5] * d.gearRatio);
  const gearLimitedTopKmh = Math.round((wheelRpmAtRedline / 60) * wheelCircumference * 3.6);

  // Aerodynamic power-limited top speed: solve P*eff = 0.5*rho*Cd*A*v³ + Cr*m*g*v
  let dragLimitedMs = 40;
  const availW = effectivePowerKw * 1000 * DRIVETRAIN_EFF;
  for (let i = 0; i < 40; i++) {
    const fDrag = 0.5 * rho * effectiveCd * frontalArea * dragLimitedMs * dragLimitedMs;
    const fRoll = ROLLING_RESISTANCE_CR * totalMass * GRAVITY;
    const pReq = (fDrag + fRoll) * dragLimitedMs;
    const err = availW - pReq;
    dragLimitedMs += err / (3 * fDrag + fRoll + 5000);
    if (dragLimitedMs < 10) dragLimitedMs = 10;
  }
  const topSpeedKmh = Math.min(gearLimitedTopKmh, Math.round(dragLimitedMs * 3.6));

  // Cornering speed on a standard 60m radius turn
  // Solve m v² / R = μ (m g + k_d v²)  =>  v² = μ m g / (m/R - μ k_d)
  const kDown = 0.5 * rho * (spoilerLiftCl * 1.45 + 0.18) * wingArea * 2.1 * groundEffectFactor;
  const radius = 60;
  const denom = totalMass / radius - effGrip * kDown;
  const vCornerMs = denom > 0.5 ? Math.sqrt((effGrip * totalMass * GRAVITY) / denom) : 75;
  const cornerSpeedR60Kmh = Math.min(topSpeedKmh, Math.round(vCornerMs * 3.6));

  // Braking distance from 100 km/h (27.78 m/s) scaled by brake caliper stage (0.82 - 1.06)
  const brakeAuthority = 0.78 + brakeStage * 0.056;
  let bv = 100 / 3.6;
  let bDist = 0;
  const dt = 0.02;
  while (bv > 0.1 && bDist < 300) {
    const fDown = kDown * bv * bv;
    const fDrag = 0.5 * rho * effectiveCd * frontalArea * bv * bv;
    const fBrake = effGrip * brakeAuthority * (totalMass * GRAVITY + fDown);
    const decel = (fBrake + fDrag) / totalMass;
    bv = Math.max(0, bv - decel * dt);
    bDist += bv * dt;
  }
  const braking100To0m = Number(bDist.toFixed(1));

  // Simulate 0-100 km/h sprint
  const zeroTo100s = simulateZeroTo100({ ...d, enginePower: effectivePowerKw }, totalMass, effectiveCd, frontalArea, kDown);

  // Fuel range estimate (km) at cruise-race mix (58% avg power, ~0.27 L/kWh)
  const avgKw = effectivePowerKw * 0.48;
  const lPerHour = Math.max(8, avgKw * 0.28);
  const avgSpeedKmh = Math.min(topSpeedKmh * 0.72, 165);
  const rangeKm = Math.round((d.fuelTank / lPerHour) * avgSpeedKmh);

  const budgetUsed = computeBudget(d);
  const powerToWeight = Math.round((effectivePowerKw * 1000) / totalMass);

  // Predict lap time on the 1400m circuit profile
  const estimatedLapTimeS = predictCircuitLapTime({ ...d, enginePower: effectivePowerKw, tireGrip: effGrip }, {
    totalMass,
    effectiveCd,
    frontalArea,
    kDown,
    topSpeedKmh,
    wheelCircumference,
  });

  return {
    wheelCircumference: Number(wheelCircumference.toFixed(3)),
    frontalArea,
    surfaceArea,
    bodyVolume,
    chassisMass,
    fuelMass,
    totalMass,
    powerToWeight,
    effectiveCd,
    spoilerLiftCl: Number(spoilerLiftCl.toFixed(2)),
    downforceAt200,
    dragForceAt200,
    ldRatio,
    peakTorqueNm,
    wheelForce1st,
    topSpeedKmh,
    gearLimitedTopKmh,
    zeroTo100s,
    braking100To0m,
    cornerSpeedR60Kmh,
    rangeKm,
    budgetUsed,
    budgetLimit: BUDGET_LIMIT,
    overBudget: budgetUsed > BUDGET_LIMIT,
    estimatedLapTimeS: Number(estimatedLapTimeS.toFixed(2)),
  };
}

function simulateZeroTo100(
  d: CarDesign,
  mass: number,
  cd: number,
  area: number,
  kDown: number
): number {
  let v = 0;
  let t = 0;
  let gear = 0;
  const dt = 0.02;
  const target = 100 / 3.6;
  const C = 2 * Math.PI * d.wheelRadius;

  while (v < target && t < 18) {
    const wheelRpm = (v / C) * 60;
    let rpm = wheelRpm * GEAR_RATIOS[gear] * d.gearRatio;
    if (rpm > MAX_ENGINE_RPM - 350 && gear < GEAR_RATIOS.length - 1) {
      gear++;
      rpm = wheelRpm * GEAR_RATIOS[gear] * d.gearRatio;
    }
    const torque = getEngineTorqueNm(d.enginePower, Math.max(IDLE_RPM + 1200, rpm));
    const fDriveRaw = (torque * GEAR_RATIOS[gear] * d.gearRatio * DRIVETRAIN_EFF) / d.wheelRadius;
    const fDown = kDown * v * v;
    const fGripMax = d.tireGrip * (mass * GRAVITY + fDown);
    const fDrive = Math.min(fDriveRaw, fGripMax);
    const fDrag = 0.5 * AIR_DENSITY * cd * area * v * v;
    const fRoll = ROLLING_RESISTANCE_CR * mass * GRAVITY;
    const accel = Math.max(0, (fDrive - fDrag - fRoll) / mass);
    v += accel * dt;
    t += dt;
  }
  return Number(t.toFixed(2));
}

export interface CircuitSegment {
  length: number;
  radius: number; // Infinity for straight
}

// 1400m benchmark circuit matching our 3D track shape character
export const BENCHMARK_SEGMENTS: CircuitSegment[] = [
  { length: 240, radius: Infinity },
  { length: 130, radius: 52 },
  { length: 180, radius: Infinity },
  { length: 140, radius: 44 },
  { length: 210, radius: Infinity },
  { length: 150, radius: 58 },
  { length: 170, radius: Infinity },
  { length: 180, radius: 48 },
];

export function predictCircuitLapTime(
  d: CarDesign,
  cache: {
    totalMass: number;
    effectiveCd: number;
    frontalArea: number;
    kDown: number;
    topSpeedKmh: number;
    wheelCircumference: number;
  }
): number {
  let time = 0;
  let v = 0;
  let gear = 0;
  const dt = 0.05;
  const C = cache.wheelCircumference;

  for (const seg of BENCHMARK_SEGMENTS) {
    let segDist = 0;
    const maxCornerV = Number.isFinite(seg.radius)
      ? (() => {
          const denom = cache.totalMass / seg.radius - d.tireGrip * cache.kDown;
          return denom > 0.4
            ? Math.sqrt((d.tireGrip * cache.totalMass * GRAVITY) / denom)
            : cache.topSpeedKmh / 3.6;
        })()
      : cache.topSpeedKmh / 3.6;

    while (segDist < seg.length && time < 120) {
      // Shift gear automatically
      const wheelRpm = (v / C) * 60;
      while (gear < GEAR_RATIOS.length - 1 && wheelRpm * GEAR_RATIOS[gear] * d.gearRatio > MAX_ENGINE_RPM - 300) {
        gear++;
      }
      while (gear > 0 && wheelRpm * GEAR_RATIOS[gear] * d.gearRatio < 3400) {
        gear--;
      }

      if (v > maxCornerV) {
        const fDown = cache.kDown * v * v;
        const decel = (d.tireGrip * (cache.totalMass * GRAVITY + fDown)) / cache.totalMass;
        v = Math.max(maxCornerV, v - decel * dt);
      } else {
        const rpm = Math.max(IDLE_RPM + 1200, wheelRpm * GEAR_RATIOS[gear] * d.gearRatio);
        const torque = getEngineTorqueNm(d.enginePower, rpm);
        const fDriveRaw = (torque * GEAR_RATIOS[gear] * d.gearRatio * DRIVETRAIN_EFF) / d.wheelRadius;
        const fDown = cache.kDown * v * v;
        const fDrive = Math.min(fDriveRaw, d.tireGrip * (cache.totalMass * GRAVITY + fDown));
        const fDrag = 0.5 * AIR_DENSITY * cache.effectiveCd * cache.frontalArea * v * v;
        const fRoll = ROLLING_RESISTANCE_CR * cache.totalMass * GRAVITY;
        const accel = (fDrive - fDrag - fRoll) / cache.totalMass;
        v = Math.min(maxCornerV, Math.max(0, v + accel * dt));
      }
      segDist += Math.max(0.5, v) * dt;
      time += dt;
    }
  }
  return time;
}

/**
 * Steps a single vehicle's longitudinal speed, gear, RPM, and fuel for 1 physics tick.
 */
export interface LiveVehicleState {
  speedMs: number;
  gear: number; // 0..5
  rpm: number;
  fuelL: number;
  wheelAngle: number;
  lateralG: number;
  longitudinalG?: number;
}

export function stepVehicleLongitudinal(
  state: LiveVehicleState,
  design: CarDesign,
  throttle: number, // 0..1
  brake: number, // 0..1
  turnRadius: number, // Infinity if straight
  dt: number,
  envId: EnvConditionId = 'dry'
): { dragN: number; downforceN: number; maxCornerMs: number } {
  const env = ENV_CONDITIONS[envId];
  const rho = env.airDensity;
  const effGrip = design.tireGrip * env.gripMultiplier;

  const { cl, inducedCd } = computeSpoilerAero(design.spoilerAngle);
  const cd = design.aeroDragCd + inducedCd;
  const frontalArea = 0.82 * design.bodyWidth * design.bodyHeight;
  const bodyVolume = 0.68 * design.bodyLength * design.bodyWidth * design.bodyHeight;
  const wingArea = 0.58 * (design.bodyWidth / 1.9);
  const kDown = 0.5 * rho * (cl * 1.45 + 0.18) * wingArea * 2.1;

  const dryMass = Math.max(
    620,
    560 + bodyVolume * 62 + (75 + design.enginePower * 0.21) + 4 * (14 + Math.pow(design.wheelRadius / 0.3, 2.2) * 8) - design.weightReduction
  );
  const mass = dryMass + state.fuelL * FUEL_DENSITY;
  const C = 2 * Math.PI * design.wheelRadius;

  const v = Math.max(0, state.speedMs);
  const wheelRpm = (v / C) * 60;

  // Auto transmission
  let gear = state.gear;
  while (gear < GEAR_RATIOS.length - 1 && wheelRpm * GEAR_RATIOS[gear] * design.gearRatio > MAX_ENGINE_RPM - 320) {
    gear++;
  }
  while (gear > 0 && wheelRpm * GEAR_RATIOS[gear] * design.gearRatio < 3300) {
    gear--;
  }
  state.gear = gear;

  const rpm = Math.min(MAX_ENGINE_RPM, Math.max(IDLE_RPM, wheelRpm * GEAR_RATIOS[gear] * design.gearRatio));
  state.rpm = rpm;

  const dragN = 0.5 * rho * cd * frontalArea * v * v;
  const downforceN = kDown * v * v;
  const normalForce = mass * GRAVITY + downforceN;
  const gripMaxN = effGrip * normalForce;

  const effectiveThrottle = state.fuelL > 0.05 ? throttle : throttle * 0.18; // limp mode if empty
  const effectivePowerKw = getEffectivePowerKw(design);
  const brakeAuthority = 0.78 + (design.brakeLevel ?? 3) * 0.056;
  const torque = getEngineTorqueNm(effectivePowerKw, rpm);
  const driveRawN = ((torque * GEAR_RATIOS[gear] * design.gearRatio * DRIVETRAIN_EFF) / design.wheelRadius) * effectiveThrottle;
  const driveN = Math.min(driveRawN, gripMaxN);
  const brakeN = gripMaxN * brake * brakeAuthority;
  const rollN = v > 0.1 ? ROLLING_RESISTANCE_CR * normalForce : 0;

  // Fuel consumption proportional to throttle & engine power
  if (state.fuelL > 0 && effectiveThrottle > 0) {
    const lPerSec = (design.enginePower * effectiveThrottle * 0.28) / 3600;
    state.fuelL = Math.max(0, state.fuelL - lPerSec * dt);
  }

  // Max cornering speed
  let maxCornerMs = 140;
  if (Number.isFinite(turnRadius) && turnRadius > 5) {
    const denom = mass / turnRadius - effGrip * kDown;
    maxCornerMs = denom > 0.35 ? Math.sqrt((effGrip * mass * GRAVITY) / denom) : 140;
  }

  const netForce = driveN - brakeN - dragN - rollN;
  const accel = netForce / mass;
  const prevV = state.speedMs;
  state.speedMs = Math.max(0, v + accel * dt);

  // Enforce redline top speed in 6th gear
  const redlineMs = ((MAX_ENGINE_RPM / (GEAR_RATIOS[5] * design.gearRatio)) / 60) * C;
  if (state.speedMs > redlineMs) state.speedMs = redlineMs;

  // Tire scrub if overspeeding a corner
  if (state.speedMs > maxCornerMs) {
    state.speedMs = Math.max(maxCornerMs * 0.96, state.speedMs - 9.5 * dt);
  }

  const effectiveAccel = dt > 0 ? (state.speedMs - prevV) / dt : accel;
  state.longitudinalG = Number((effectiveAccel / GRAVITY).toFixed(2));
  state.wheelAngle += (state.speedMs / design.wheelRadius) * dt;
  state.lateralG = Number.isFinite(turnRadius) && turnRadius > 5
    ? (state.speedMs * state.speedMs) / (turnRadius * GRAVITY)
    : 0;

  return { dragN, downforceN, maxCornerMs };
}

export function generateOptimizationInsights(
  d: CarDesign,
  s: ComputedCarStats
): OptimizationInsight[] {
  const insights: OptimizationInsight[] = [];

  // 1. Wheel circumference & torque trade-off
  const wheelOptimal = d.wheelRadius >= 0.29 && d.wheelRadius <= 0.34;
  insights.push({
    id: 'wheel',
    parameter: 'Wheel Radius',
    status: wheelOptimal ? 'optimal' : d.wheelRadius > 0.37 ? 'suboptimal' : 'good',
    metric: `r = ${d.wheelRadius.toFixed(2)} m · C = ${s.wheelCircumference.toFixed(3)} m`,
    formula: `C = 2πr = 2π(${d.wheelRadius.toFixed(2)})`,
    explanation: wheelOptimal
      ? 'Balanced circumference preserves launch torque (F = τ/r) while keeping wheel RPM stable at top speed.'
      : d.wheelRadius > 0.37
      ? 'Oversized wheel radius increases distance per rotation but reduces wheel force F = τ/r, hurting acceleration.'
      : 'Smaller radius boosts torque out of corners but forces higher wheel RPM and lowers gearing-limited top speed.',
  });

  // 2. Spoiler trigonometry & stall
  const { stalled } = computeSpoilerAero(d.spoilerAngle);
  insights.push({
    id: 'spoiler',
    parameter: 'Spoiler Angle',
    status: stalled ? 'suboptimal' : d.spoilerAngle >= 18 && d.spoilerAngle <= 30 ? 'optimal' : 'good',
    metric: `θ = ${d.spoilerAngle}° · L/D = ${s.ldRatio.toFixed(2)}`,
    formula: `C_L ≈ 1.05·sin(2θ)`,
    explanation: stalled
      ? `Past 32° stall threshold, airflow separates—downforce drops while induced drag spikes (Cd = ${s.effectiveCd.toFixed(3)}).`
      : d.spoilerAngle >= 18 && d.spoilerAngle <= 30
      ? 'Wing operates near the trigonometric efficiency peak, maximizing corner grip per unit of drag.'
      : 'Low wing angle reduces straight-line drag but limits normal force N = mg + F_down in fast corners.',
  });

  // 3. Gear ratio balance
  const gearOptimal = d.gearRatio >= 3.45 && d.gearRatio <= 4.1;
  insights.push({
    id: 'gear',
    parameter: 'Final Gear Ratio',
    status: gearOptimal ? 'optimal' : 'suboptimal',
    metric: `G = ${d.gearRatio.toFixed(2)}:1 · Top ${s.gearLimitedTopKmh} km/h`,
    formula: `F_wheel = (τ · G · η) / r`,
    explanation: gearOptimal
      ? 'Ratio aligns peak engine power band with straightaway speeds and rapid corner exits.'
      : d.gearRatio < 3.45
      ? 'Tall gearing pushes theoretical top speed up but starves acceleration out of tight apexes.'
      : 'Short gearing delivers punchy launches but caps 6th-gear speed prematurely on long straights.',
  });

  // 4. Mass & Fuel optimization
  const massGood = s.totalMass < 1180;
  insights.push({
    id: 'mass',
    parameter: 'Total Mass & Fuel',
    status: massGood ? 'optimal' : s.totalMass > 1420 ? 'suboptimal' : 'good',
    metric: `${s.totalMass} kg wet (${s.fuelMass} kg fuel)`,
    formula: `a = (F_drive − F_drag) / m`,
    explanation: massGood
      ? 'Low inertia improves every phase of the lap: acceleration, braking distance, and lateral cornering load.'
      : 'Excess structural or fuel mass penalizes Newton’s 2nd law (F = ma) on both straights and braking zones.',
  });

  // 5. Drag coefficient
  insights.push({
    id: 'aero',
    parameter: 'Aerodynamic Drag',
    status: s.effectiveCd <= 0.31 ? 'optimal' : s.effectiveCd <= 0.38 ? 'good' : 'suboptimal',
    metric: `Cd = ${s.effectiveCd.toFixed(3)} · ${s.dragForceAt200} N @ 200 km/h`,
    formula: `F_drag = ½ρv²·Cd·A`,
    explanation:
      s.effectiveCd <= 0.31
        ? 'Low effective drag keeps quadratic air resistance in check, preserving power at high velocity.'
        : 'Drag grows with v². Reducing frontal area (W·H) or smoothing Cd saves substantial engine power.',
  });

  return insights;
}
