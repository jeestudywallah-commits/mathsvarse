import { CarDesign, RimStyle, SpoilerStyle, VehicleBodyStyle } from './carPhysics';

export type PaintFinish = 'metallic' | 'matte' | 'gloss';
export type OpenWorldCarId = 'sports_coupe' | 'muscle_car' | 'jdm_drift' | 'hypercar';

export interface UpgradeLevels {
  engine: number; // 1..5
  turbo: number; // 1..5
  tires: number; // 1..5
  brakes: number; // 1..5
  nitro: number; // 1..5
}

export interface CarCustomization {
  paintHex: string;
  paintFinish: PaintFinish;
  rimStyle: RimStyle;
  spoilerStyle: SpoilerStyle;
  underglowHex: string | null;
  windowTint: number; // 0.25..0.95
  upgrades: UpgradeLevels;
}

export interface OpenWorldCarSpec {
  id: OpenWorldCarId;
  name: string;
  classLabel: string;
  price: number;
  bodyStyle: VehicleBodyStyle;
  baseDesign: CarDesign;
  baseStats: {
    topSpeed: number; // 0..100 normalized for stat bars
    acceleration: number;
    handling: number;
    drift: number;
  };
  physics: {
    maxSpeedKmh: number;
    accelForce: number;
    brakeForce: number;
    turnRate: number;
    driftGrip: number;
    normalGrip: number;
  };
}

export interface OpenWorldSaveState {
  cash: number;
  selectedCarId: OpenWorldCarId;
  unlockedCars: OpenWorldCarId[];
  customizations: Record<OpenWorldCarId, CarCustomization>;
  bestTimeTrialS: number | null;
  bestDriftScore: number;
  checkpointsCleared: number;
}

export const PAINT_FINISHES: { id: PaintFinish; label: string }[] = [
  { id: 'metallic', label: 'Metallic' },
  { id: 'matte', label: 'Matte' },
  { id: 'gloss', label: 'Gloss' },
];

export const UNDERGLOW_OPTIONS: { hex: string | null; label: string }[] = [
  { hex: null, label: 'Off' },
  { hex: '#00e5ff', label: 'Cyan' },
  { hex: '#ff2e93', label: 'Neon Pink' },
  { hex: '#84cc16', label: 'Acid Lime' },
  { hex: '#3b82f6', label: 'Electric Blue' },
  { hex: '#f59e0b', label: 'Amber' },
  { hex: '#ef4444', label: 'Red' },
];

export const UPGRADE_COST_PER_LEVEL = [0, 3500, 7500, 14000, 24000];

export const OPEN_WORLD_CARS: OpenWorldCarSpec[] = [
  {
    id: 'sports_coupe',
    name: 'Carrera GT-S',
    classLabel: 'Sports Coupe',
    price: 0,
    bodyStyle: 'sports',
    baseDesign: {
      name: 'Carrera GT-S',
      paintHex: '#9aa4b2',
      wheelRadius: 0.33,
      bodyLength: 4.5,
      bodyWidth: 1.94,
      bodyHeight: 1.24,
      weightReduction: 150,
      enginePower: 460,
      gearRatio: 3.65,
      spoilerAngle: 12,
      fuelTank: 54,
      aeroDragCd: 0.29,
      tireGrip: 1.32,
      bodyStyle: 'sports',
      rimStyle: 'star',
      spoilerStyle: 'lip',
    },
    baseStats: { topSpeed: 74, acceleration: 72, handling: 82, drift: 68 },
    physics: {
      maxSpeedKmh: 285,
      accelForce: 26,
      brakeForce: 40,
      turnRate: 2.35,
      driftGrip: 2.2,
      normalGrip: 7.4,
    },
  },
  {
    id: 'jdm_drift',
    name: 'APEX RX-GT3',
    classLabel: 'JDM Drift Car',
    price: 0,
    bodyStyle: 'race',
    baseDesign: {
      name: 'APEX RX-GT3',
      paintHex: '#8b131a',
      wheelRadius: 0.33,
      bodyLength: 4.54,
      bodyWidth: 2.02,
      bodyHeight: 1.12,
      weightReduction: 220,
      enginePower: 520,
      gearRatio: 3.85,
      spoilerAngle: 22,
      fuelTank: 42,
      aeroDragCd: 0.27,
      tireGrip: 1.38,
      bodyStyle: 'race',
      rimStyle: 'forged',
      spoilerStyle: 'swan-neck',
    },
    baseStats: { topSpeed: 76, acceleration: 78, handling: 76, drift: 94 },
    physics: {
      maxSpeedKmh: 295,
      accelForce: 29,
      brakeForce: 42,
      turnRate: 2.65,
      driftGrip: 1.65,
      normalGrip: 6.4,
    },
  },
  {
    id: 'muscle_car',
    name: 'V8 Interceptor',
    classLabel: 'Muscle Car',
    price: 18000,
    bodyStyle: 'suv',
    baseDesign: {
      name: 'V8 Interceptor',
      paintHex: '#e58a12',
      wheelRadius: 0.37,
      bodyLength: 4.82,
      bodyWidth: 2.06,
      bodyHeight: 1.34,
      weightReduction: 80,
      enginePower: 580,
      gearRatio: 3.35,
      spoilerAngle: 10,
      fuelTank: 72,
      aeroDragCd: 0.34,
      tireGrip: 1.18,
      bodyStyle: 'suv',
      rimStyle: 'star',
      spoilerStyle: 'lip',
    },
    baseStats: { topSpeed: 82, acceleration: 86, handling: 64, drift: 82 },
    physics: {
      maxSpeedKmh: 305,
      accelForce: 32,
      brakeForce: 36,
      turnRate: 2.15,
      driftGrip: 1.8,
      normalGrip: 5.9,
    },
  },
  {
    id: 'hypercar',
    name: 'Valkyrie V10',
    classLabel: 'Hypercar',
    price: 0,
    bodyStyle: 'supercar',
    baseDesign: {
      name: 'Valkyrie V10',
      paintHex: '#2864c9',
      wheelRadius: 0.34,
      bodyLength: 4.58,
      bodyWidth: 2.04,
      bodyHeight: 1.12,
      weightReduction: 290,
      enginePower: 690,
      gearRatio: 3.6,
      spoilerAngle: 20,
      fuelTank: 46,
      aeroDragCd: 0.24,
      tireGrip: 1.48,
      bodyStyle: 'supercar',
      rimStyle: 'aero',
      spoilerStyle: 'gt-dual',
    },
    baseStats: { topSpeed: 96, acceleration: 94, handling: 92, drift: 76 },
    physics: {
      maxSpeedKmh: 345,
      accelForce: 36,
      brakeForce: 48,
      turnRate: 2.7,
      driftGrip: 2.05,
      normalGrip: 8.6,
    },
  },
];

const STORAGE_KEY = 'mathverse_open_world_save_v1';

function defaultCustomization(spec: OpenWorldCarSpec): CarCustomization {
  return {
    paintHex: spec.baseDesign.paintHex,
    paintFinish: 'metallic',
    rimStyle: spec.baseDesign.rimStyle ?? 'forged',
    spoilerStyle: spec.baseDesign.spoilerStyle ?? 'swan-neck',
    underglowHex: spec.id === 'jdm_drift' ? '#00e5ff' : null,
    windowTint: 0.82,
    upgrades: { engine: 1, turbo: 1, tires: 1, brakes: 1, nitro: 1 },
  };
}

export function createDefaultOpenWorldState(): OpenWorldSaveState {
  const customizations = {} as Record<OpenWorldCarId, CarCustomization>;
  OPEN_WORLD_CARS.forEach((c) => {
    customizations[c.id] = defaultCustomization(c);
  });
  return {
    cash: 50000,
    selectedCarId: 'jdm_drift',
    unlockedCars: ['sports_coupe', 'jdm_drift', 'hypercar'],
    customizations,
    bestTimeTrialS: null,
    bestDriftScore: 0,
    checkpointsCleared: 0,
  };
}

export function loadOpenWorldState(): OpenWorldSaveState {
  const fallback = createDefaultOpenWorldState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OpenWorldSaveState>;
    const mergedCustom = { ...fallback.customizations };
    if (parsed.customizations) {
      OPEN_WORLD_CARS.forEach((c) => {
        const entry = parsed.customizations?.[c.id];
        if (entry) {
          mergedCustom[c.id] = {
            ...defaultCustomization(c),
            ...entry,
            upgrades: {
              ...defaultCustomization(c).upgrades,
              ...(entry.upgrades ?? {}),
            },
          };
        }
      });
    }
    return {
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? Math.max(0, parsed.cash) : fallback.cash,
      selectedCarId:
        parsed.selectedCarId && OPEN_WORLD_CARS.some((c) => c.id === parsed.selectedCarId)
          ? parsed.selectedCarId
          : fallback.selectedCarId,
      unlockedCars: (() => {
        const list =
          Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
            ? (parsed.unlockedCars.filter((id) =>
                OPEN_WORLD_CARS.some((c) => c.id === id)
              ) as OpenWorldCarId[])
            : [...fallback.unlockedCars];
        return list.includes('hypercar') ? list : [...list, 'hypercar'];
      })(),
      customizations: mergedCustom,
      bestTimeTrialS: typeof parsed.bestTimeTrialS === 'number' ? parsed.bestTimeTrialS : null,
      bestDriftScore: typeof parsed.bestDriftScore === 'number' ? parsed.bestDriftScore : 0,
      checkpointsCleared: typeof parsed.checkpointsCleared === 'number' ? parsed.checkpointsCleared : 0,
    };
  } catch {
    return fallback;
  }
}

export function saveOpenWorldState(state: OpenWorldSaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCarSpec(id: OpenWorldCarId): OpenWorldCarSpec {
  return OPEN_WORLD_CARS.find((c) => c.id === id) ?? OPEN_WORLD_CARS[0];
}

export function computeEffectiveCarStats(spec: OpenWorldCarSpec, custom: CarCustomization) {
  const u = custom.upgrades;
  const topSpeed = Math.min(100, Math.round(spec.baseStats.topSpeed + (u.engine - 1) * 4.5 + (u.turbo - 1) * 3.5));
  const acceleration = Math.min(100, Math.round(spec.baseStats.acceleration + (u.turbo - 1) * 5 + (u.engine - 1) * 3));
  const handling = Math.min(100, Math.round(spec.baseStats.handling + (u.tires - 1) * 4.5 + (u.brakes - 1) * 2.5));
  const drift = Math.min(100, Math.round(spec.baseStats.drift + (u.tires - 1) * 2.5 + (u.nitro - 1) * 2));

  return {
    bars: { topSpeed, acceleration, handling, drift },
    maxSpeedMs: (spec.physics.maxSpeedKmh + (u.engine - 1) * 14 + (u.turbo - 1) * 10) / 3.6,
    accelForce: spec.physics.accelForce + (u.engine - 1) * 2.8 + (u.turbo - 1) * 3.6,
    brakeForce: spec.physics.brakeForce + (u.brakes - 1) * 6.5,
    turnRate: spec.physics.turnRate + (u.tires - 1) * 0.14,
    normalGrip: spec.physics.normalGrip + (u.tires - 1) * 0.65,
    driftGrip: Math.max(1.25, spec.physics.driftGrip - (u.tires - 1) * 0.05),
    nitroBoostAccel: 22 + (u.nitro - 1) * 5.5,
    nitroDrainPerS: Math.max(18, 30 - (u.nitro - 1) * 2.5),
    nitroRegenPerS: 10 + (u.nitro - 1) * 2.2,
  };
}

export function buildCarDesignFromCustomization(
  spec: OpenWorldCarSpec,
  custom: CarCustomization
): CarDesign {
  return {
    ...spec.baseDesign,
    paintHex: custom.paintHex,
    rimStyle: custom.rimStyle,
    spoilerStyle: custom.spoilerStyle,
    enginePower: spec.baseDesign.enginePower + (custom.upgrades.engine - 1) * 40 + (custom.upgrades.turbo - 1) * 30,
  };
}
