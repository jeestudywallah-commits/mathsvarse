export type AssemblyPartId =
  | 'chassis'
  | 'engine'
  | 'transmission'
  | 'wheels'
  | 'suspension'
  | 'brakes'
  | 'wing'
  | 'diffuser';

export interface AssemblyPartSpec {
  id: AssemblyPartId;
  order: number;
  name: string;
  mathTopic: string;
  equationTitle: string;
  prompt: string;
  formulaHint: string;
  targetCoordLabel: string;
  explodedOffset: [number, number, number];
  answer: number;
  tolerance: number;
  unit: string;
  choices: { label: string; value: number }[];
  rewardCredits: number;
  rewardXp: number;
  joinSummary: string;
}

export const ASSEMBLY_PARTS: AssemblyPartSpec[] = [
  {
    id: 'chassis',
    order: 1,
    name: 'Carbon Monocoque Chassis',
    mathTopic: 'Geometry · Volume & Center of Mass',
    equationTitle: 'Bounding Envelope V = L · W · H',
    prompt:
      'Calculate the aerodynamic chassis envelope volume V = L × W × H for length L = 4.50 m, width W = 2.00 m, and height H = 1.10 m.',
    formulaHint: 'V = 4.50 × 2.00 × 1.10',
    targetCoordLabel: 'Anchor (0.00, 0.38, 0.00) m',
    explodedOffset: [0, 1.35, 0],
    answer: 9.9,
    tolerance: 0.15,
    unit: 'm³',
    choices: [
      { label: '7.60 m³', value: 7.6 },
      { label: '9.90 m³', value: 9.9 },
      { label: '11.40 m³', value: 11.4 },
      { label: '8.25 m³', value: 8.25 },
    ],
    rewardCredits: 350,
    rewardXp: 120,
    joinSummary: 'Anchored main structural spine along X-Z symmetry plane.',
  },
  {
    id: 'engine',
    order: 2,
    name: 'Twin-Turbo V8 Engine Block',
    mathTopic: 'Algebra · Torque-to-Power',
    equationTitle: 'P(kW) = (τ · RPM) / 9549',
    prompt:
      'An engine produces τ = 620 Nm of torque at 7,700 RPM. Compute peak shaft power P = (620 × 7700) / 9549 (nearest kW).',
    formulaHint: 'P = 4,774,000 / 9549',
    targetCoordLabel: 'Mount Bay (0.00, 0.62, 0.85) m',
    explodedOffset: [0, 1.9, 1.1],
    answer: 500,
    tolerance: 4,
    unit: 'kW',
    choices: [
      { label: '412 kW', value: 412 },
      { label: '500 kW', value: 500 },
      { label: '585 kW', value: 585 },
      { label: '640 kW', value: 640 },
    ],
    rewardCredits: 450,
    rewardXp: 150,
    joinSummary: 'Bolted twin-turbo V8 longitudinally into rear-mid engine bay.',
  },
  {
    id: 'transmission',
    order: 3,
    name: '6-Speed Sequential Gearbox',
    mathTopic: 'Ratios · Gear Multiplication',
    equationTitle: 'G_total = G_gear × G_final',
    prompt:
      'Second gear has ratio 2.40:1 and final differential ratio is 3.75:1. Compute the total driveline multiplication G_total.',
    formulaHint: 'G_total = 2.40 × 3.75',
    targetCoordLabel: 'Bellhousing (0.00, 0.42, 1.48) m',
    explodedOffset: [0, 0.9, 2.4],
    answer: 9.0,
    tolerance: 0.1,
    unit: ':1',
    choices: [
      { label: '6.15 :1', value: 6.15 },
      { label: '7.50 :1', value: 7.5 },
      { label: '9.00 :1', value: 9.0 },
      { label: '10.80 :1', value: 10.8 },
    ],
    rewardCredits: 400,
    rewardXp: 130,
    joinSummary: 'Coupled sequential gearbox spline directly to rear half-shafts.',
  },
  {
    id: 'wheels',
    order: 4,
    name: '4× Forged Wheels & Slick Tyres',
    mathTopic: 'Circle Geometry · Circumference',
    equationTitle: 'C = 2 · π · r',
    prompt:
      'With wheel radius r = 0.35 m, compute the exact distance rolled per single revolution C = 2πr (use π ≈ 3.1416, 2 decimals).',
    formulaHint: 'C = 2 × 3.1416 × 0.35',
    targetCoordLabel: 'Hubs (±0.92, 0.35, ±1.42) m',
    explodedOffset: [1.55, 0, 0],
    answer: 2.2,
    tolerance: 0.05,
    unit: 'm',
    choices: [
      { label: '1.85 m', value: 1.85 },
      { label: '2.20 m', value: 2.2 },
      { label: '2.64 m', value: 2.64 },
      { label: '3.14 m', value: 3.14 },
    ],
    rewardCredits: 450,
    rewardXp: 140,
    joinSummary: 'Torqued all 4 center-lock wheels onto front & rear spindle hubs.',
  },
  {
    id: 'suspension',
    order: 5,
    name: 'Pushrod Coilover Suspension',
    mathTopic: 'Physics · Hooke’s Law',
    equationTitle: 'F = k · Δx',
    prompt:
      'Each corner carries F = 3,600 N aerodynamic + chassis load with max travel Δx = 0.04 m. Find required spring stiffness k = F / Δx (in kN/m).',
    formulaHint: 'k = 3600 / 0.04 = 90,000 N/m',
    targetCoordLabel: 'Strut Towers (±0.74, 0.56, ±1.42) m',
    explodedOffset: [0, 1.4, -1.6],
    answer: 90,
    tolerance: 2,
    unit: 'kN/m',
    choices: [
      { label: '45 kN/m', value: 45 },
      { label: '72 kN/m', value: 72 },
      { label: '90 kN/m', value: 90 },
      { label: '120 kN/m', value: 120 },
    ],
    rewardCredits: 500,
    rewardXp: 160,
    joinSummary: 'Joined double-wishbone pushrod dampers to upright knuckles.',
  },
  {
    id: 'brakes',
    order: 6,
    name: 'Carbon-Ceramic Brakes',
    mathTopic: 'Calculus & Kinematics · Stopping Distance',
    equationTitle: 'd = v² / (2 · μ · g)',
    prompt:
      'At v = 30 m/s (108 km/h), grip μ = 1.25 and g = 10 m/s². Calculate minimum stopping distance d = 30² / (2 × 1.25 × 10).',
    formulaHint: 'd = 900 / 25',
    targetCoordLabel: 'Knuckles (±0.86, 0.35, ±1.42) m',
    explodedOffset: [-1.5, 0.4, 0],
    answer: 36,
    tolerance: 1.0,
    unit: 'm',
    choices: [
      { label: '24.0 m', value: 24 },
      { label: '36.0 m', value: 36 },
      { label: '45.0 m', value: 45 },
      { label: '52.5 m', value: 52.5 },
    ],
    rewardCredits: 500,
    rewardXp: 170,
    joinSummary: 'Seated 6-piston monoblock calipers around carbon-ceramic rotors.',
  },
  {
    id: 'wing',
    order: 7,
    name: 'Swan-Neck Carbon Rear Wing',
    mathTopic: 'Trigonometry · Lift & Downforce',
    equationTitle: 'C_L = 1.18 · sin(2α)',
    prompt:
      'What wing angle α produces maximum sin(2α) = 1.0 in standard subsonic wing theory (before stall)? Solve 2α = 90°.',
    formulaHint: '2α = 90° ⇒ α = 90° / 2',
    targetCoordLabel: 'Rear Deck (0.00, 1.16, 2.02) m',
    explodedOffset: [0, 1.55, 1.4],
    answer: 45,
    tolerance: 1,
    unit: '°',
    choices: [
      { label: '15°', value: 15 },
      { label: '30°', value: 30 },
      { label: '45°', value: 45 },
      { label: '60°', value: 60 },
    ],
    rewardCredits: 550,
    rewardXp: 190,
    joinSummary: 'Locked carbon airfoil pylons onto rear decklid mounting points.',
  },
  {
    id: 'diffuser',
    order: 8,
    name: 'Venturi Diffuser & Quad Exhaust',
    mathTopic: 'Vectors & Flow Continuity',
    equationTitle: 'A₁ · v₁ = A₂ · v₂',
    prompt:
      'Underbody air enters at v₁ = 50 m/s with throat area A₁ = 0.30 m² and expands to exit A₂ = 0.50 m². Compute exit speed v₂ = (A₁·v₁)/A₂.',
    formulaHint: 'v₂ = (0.30 × 50) / 0.50',
    targetCoordLabel: 'Rear Apron (0.00, 0.24, 2.18) m',
    explodedOffset: [0, 0.2, 1.9],
    answer: 30,
    tolerance: 0.8,
    unit: 'm/s',
    choices: [
      { label: '20 m/s', value: 20 },
      { label: '30 m/s', value: 30 },
      { label: '42 m/s', value: 42 },
      { label: '65 m/s', value: 65 },
    ],
    rewardCredits: 600,
    rewardXp: 210,
    joinSummary: 'Sealed ground-effect Venturi channels & titanium quad exhaust tips.',
  },
];

export function gradeAssemblyPartAnswer(part: AssemblyPartSpec, rawInput: string | number): boolean {
  const num =
    typeof rawInput === 'number'
      ? rawInput
      : Number(String(rawInput).replace(/[^\d.+-]/g, '').trim());
  if (!Number.isFinite(num)) return false;
  return Math.abs(num - part.answer) <= part.tolerance;
}

export function computeAssemblyCompletionPct(joinedIds: AssemblyPartId[]): number {
  const unique = new Set(joinedIds);
  return Math.round((unique.size / ASSEMBLY_PARTS.length) * 100);
}
