export type NoseConeId = 'rounded' | 'conical' | 'ogive';
export type BodyMaterialId = 'aluminum' | 'carbon' | 'titanium';
export type TankSizeId = 'compact' | 'standard' | 'extended';
export type EngineId = 'solid' | 'cryo' | 'hypergolic';
export type FinStyleId = 'none' | 'standard' | 'delta';
export type GravityBodyId = 'earth' | 'mars' | 'moon';

export interface RocketDesign {
  name: string;
  noseCone: NoseConeId;
  bodyMaterial: BodyMaterialId;
  tankSize: TankSizeId;
  engine: EngineId;
  fins: FinStyleId;
  paintHex: string;
  launchAngle: number; // degrees from horizontal (20..88)
  gravityBody: GravityBodyId;
}

export interface ComputedRocketStats {
  dryMassKg: number;
  fuelMassKg: number;
  totalMassKg: number;
  thrustN: number;
  ispS: number;
  dragCd: number;
  burnTimeS: number;
  twr: number;
  deltaV: number;
  stabilityPct: number;
  estimatedApogeeM: number;
  estimatedRangeM: number;
  flightTimeS: number;
  canLiftoff: boolean;
  heightMeters: number;
}

export const NOSE_CONES: Record<NoseConeId, { label: string; massKg: number; cd: number; desc: string }> = {
  rounded: { label: 'Rounded Dome', massKg: 140, cd: 0.48, desc: 'Blunt heat-shield profile, higher drag' },
  conical: { label: 'Conical Spike', massKg: 115, cd: 0.31, desc: 'Balanced supersonic entry shape' },
  ogive: { label: 'Ogive Aero', massKg: 95, cd: 0.21, desc: 'Lowest aerodynamic drag profile' },
};

export const BODY_MATERIALS: Record<BodyMaterialId, { label: string; massKg: number; strengthLabel: string }> = {
  aluminum: { label: 'Aluminum Alloy', massKg: 680, strengthLabel: 'Standard' },
  carbon: { label: 'Carbon Fiber', massKg: 430, strengthLabel: 'Ultralight' },
  titanium: { label: 'Titanium Shell', massKg: 760, strengthLabel: 'High-G' },
};

export const TANK_SIZES: Record<TankSizeId, { label: string; dryMassKg: number; fuelMassKg: number; heightM: number }> = {
  compact: { label: 'Compact Tank', dryMassKg: 180, fuelMassKg: 1600, heightM: 12 },
  standard: { label: 'Standard Tank', dryMassKg: 290, fuelMassKg: 3100, heightM: 18 },
  extended: { label: 'Extended Tank', dryMassKg: 440, fuelMassKg: 5200, heightM: 25 },
};

export const ROCKET_ENGINES: Record<EngineId, { label: string; massKg: number; thrustKN: number; ispS: number; desc: string }> = {
  solid: { label: 'Solid Booster', massKg: 320, thrustKN: 95, ispS: 265, desc: 'High punch, lower efficiency' },
  cryo: { label: 'Cryo Raptor', massKg: 410, thrustKN: 135, ispS: 345, desc: 'Balanced thrust & high Isp' },
  hypergolic: { label: 'Orbital Heavy', massKg: 560, thrustKN: 195, ispS: 360, desc: 'Massive liftoff thrust' },
};

export const FIN_STYLES: Record<FinStyleId, { label: string; massKg: number; cdAdd: number; stabilityAdd: number }> = {
  none: { label: 'Finless', massKg: 0, cdAdd: 0, stabilityAdd: -28 },
  standard: { label: '3-Fin Standard', massKg: 65, cdAdd: 0.04, stabilityAdd: 12 },
  delta: { label: '4-Fin Delta', massKg: 110, cdAdd: 0.07, stabilityAdd: 24 },
};

export const GRAVITY_ENVS: Record<GravityBodyId, { label: string; g: number; airDensity: number }> = {
  earth: { label: 'Earth', g: 9.81, airDensity: 1.225 },
  mars: { label: 'Mars', g: 3.72, airDensity: 0.02 },
  moon: { label: 'Moon', g: 1.62, airDensity: 0 },
};

export const ROCKET_PRESETS: Record<string, RocketDesign> = {
  balanced: {
    name: 'Apex MK-II',
    noseCone: 'ogive',
    bodyMaterial: 'carbon',
    tankSize: 'standard',
    engine: 'cryo',
    fins: 'delta',
    paintHex: '#38bdf8',
    launchAngle: 68,
    gravityBody: 'earth',
  },
  heavy: {
    name: 'Titan Cargo',
    noseCone: 'conical',
    bodyMaterial: 'titanium',
    tankSize: 'extended',
    engine: 'hypergolic',
    fins: 'standard',
    paintHex: '#f59e0b',
    launchAngle: 72,
    gravityBody: 'earth',
  },
  starter: {
    name: 'Echo Probe',
    noseCone: 'rounded',
    bodyMaterial: 'aluminum',
    tankSize: 'compact',
    engine: 'solid',
    fins: 'standard',
    paintHex: '#e2e8f0',
    launchAngle: 62,
    gravityBody: 'earth',
  },
};

export interface TrajectoryPoint {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuelPct: number;
  burning: boolean;
}

export function computeRocketStats(design: RocketDesign): ComputedRocketStats {
  const nose = NOSE_CONES[design.noseCone];
  const body = BODY_MATERIALS[design.bodyMaterial];
  const tank = TANK_SIZES[design.tankSize];
  const eng = ROCKET_ENGINES[design.engine];
  const fin = FIN_STYLES[design.fins];
  const env = GRAVITY_ENVS[design.gravityBody];

  const dryMassKg = nose.massKg + body.massKg + tank.dryMassKg + eng.massKg + fin.massKg;
  const fuelMassKg = tank.fuelMassKg;
  const totalMassKg = dryMassKg + fuelMassKg;
  const thrustN = eng.thrustKN * 1000;
  const ispS = eng.ispS;
  const dragCd = Number((nose.cd + fin.cdAdd).toFixed(2));
  const g0 = 9.81;

  // Tsiolkovsky rocket equation: Δv = Isp * g0 * ln(m0 / mf)
  const deltaV = Math.round(ispS * g0 * Math.log(totalMassKg / Math.max(1, dryMassKg)));
  const twr = Number((thrustN / (totalMassKg * env.g)).toFixed(2));
  const burnTimeS = Number(((fuelMassKg * ispS * g0) / thrustN).toFixed(1));
  const stabilityPct = Math.max(25, Math.min(99, 74 + fin.stabilityAdd - (design.noseCone === 'rounded' ? 8 : 0)));
  const canLiftoff = twr > 1.05;

  const traj = simulateRocketTrajectory(design, 0.25);
  let maxY = 0;
  let endX = 0;
  let endT = 0;
  for (const pt of traj) {
    if (pt.y > maxY) maxY = pt.y;
    endX = pt.x;
    endT = pt.t;
  }

  return {
    dryMassKg,
    fuelMassKg,
    totalMassKg,
    thrustN,
    ispS,
    dragCd,
    burnTimeS,
    twr,
    deltaV,
    stabilityPct,
    estimatedApogeeM: Math.round(maxY),
    estimatedRangeM: Math.round(endX),
    flightTimeS: Number(endT.toFixed(1)),
    canLiftoff,
    heightMeters: tank.heightM,
  };
}

/**
 * Numerical integration (Euler-Cromer) of rocket flight with real thrust,
 * changing mass as fuel burns, aerodynamic drag, and local gravity.
 */
export function simulateRocketTrajectory(design: RocketDesign, dt = 0.15): TrajectoryPoint[] {
  const nose = NOSE_CONES[design.noseCone];
  const body = BODY_MATERIALS[design.bodyMaterial];
  const tank = TANK_SIZES[design.tankSize];
  const eng = ROCKET_ENGINES[design.engine];
  const fin = FIN_STYLES[design.fins];
  const env = GRAVITY_ENVS[design.gravityBody];

  const dryMass = nose.massKg + body.massKg + tank.dryMassKg + eng.massKg + fin.massKg;
  let fuel = tank.fuelMassKg;
  const maxFuel = tank.fuelMassKg;
  const thrustN = eng.thrustKN * 1000;
  const ispS = eng.ispS;
  const massFlow = thrustN / (ispS * 9.81); // kg/s
  const cd = nose.cd + fin.cdAdd;
  const area = 2.6; // m^2 frontal area

  const launchRad = (design.launchAngle * Math.PI) / 180;
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let t = 0;

  const points: TrajectoryPoint[] = [{ t: 0, x: 0, y: 0, vx: 0, vy: 0, fuelPct: 100, burning: true }];

  // Guard against non-liftoff rockets
  if (thrustN <= (dryMass + fuel) * env.g * 1.02) {
    return points;
  }

  for (let i = 0; i < 1600; i++) {
    const burning = fuel > 0;
    const mass = dryMass + Math.max(0, fuel);
    const speed = Math.hypot(vx, vy);
    const dirX = speed > 1 ? vx / speed : Math.cos(launchRad);
    const dirY = speed > 1 ? vy / speed : Math.sin(launchRad);

    // Slight gravity turn blended with initial launch angle during burn
    const thrustAngleX = t < 2.2 ? Math.cos(launchRad) : dirX * 0.72 + Math.cos(launchRad) * 0.28;
    const thrustAngleY = t < 2.2 ? Math.sin(launchRad) : dirY * 0.72 + Math.sin(launchRad) * 0.28;
    const mag = Math.hypot(thrustAngleX, thrustAngleY) || 1;

    const fxThrust = burning ? (thrustN * thrustAngleX) / mag : 0;
    const fyThrust = burning ? (thrustN * thrustAngleY) / mag : 0;

    // Altitude-decaying atmospheric drag
    const rho = env.airDensity * Math.exp(-Math.max(0, y) / 8500);
    const dragMag = 0.5 * rho * speed * speed * cd * area;
    const fxDrag = speed > 0.1 ? -dragMag * (vx / speed) : 0;
    const fyDrag = speed > 0.1 ? -dragMag * (vy / speed) : 0;

    const ax = (fxThrust + fxDrag) / mass;
    const ay = (fyThrust + fyDrag) / mass - env.g;

    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;
    t += dt;

    if (burning) {
      fuel = Math.max(0, fuel - massFlow * dt);
    }

    if (y <= 0 && t > 1) {
      points.push({ t, x, y: 0, vx, vy: 0, fuelPct: Math.round((fuel / maxFuel) * 100), burning: false });
      break;
    }

    if (i % 2 === 0) {
      points.push({
        t,
        x,
        y: Math.max(0, y),
        vx,
        vy,
        fuelPct: Math.round((fuel / maxFuel) * 100),
        burning,
      });
    }
  }

  return points;
}
