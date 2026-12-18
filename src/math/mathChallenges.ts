export type MathBranchId =
  | 'algebra'
  | 'geometry'
  | 'trigonometry'
  | 'calculus'
  | 'integration'
  | 'probability'
  | 'vectors'
  | 'matrices'
  | 'differential'
  | 'physics';

export interface MathBranchMeta {
  id: MathBranchId;
  name: string;
  tagline: string;
  accent: 'blue' | 'purple' | 'orange';
}

export const MATH_BRANCHES: MathBranchMeta[] = [
  { id: 'algebra', name: 'Algebra & Equations', tagline: 'Gear ratios, torque curves & fuel balance', accent: 'blue' },
  { id: 'geometry', name: 'Coordinate Geometry', tagline: 'Checkpoint vectors, apex paths & clearance', accent: 'blue' },
  { id: 'trigonometry', name: 'Trigonometry', tagline: 'Wing angle sin(2θ), banked turns & Ackermann steering', accent: 'purple' },
  { id: 'calculus', name: 'Differentiation', tagline: 'Instantaneous acceleration dv/dt & power peaks', accent: 'purple' },
  { id: 'integration', name: 'Integration', tagline: 'Distance ∫v(t)dt & work done by braking', accent: 'orange' },
  { id: 'probability', name: 'Probability & Stats', tagline: 'Lap consistency, tire wear & pit odds', accent: 'blue' },
  { id: 'vectors', name: 'Vectors', tagline: 'Drift velocity slip angle & force decomposition', accent: 'purple' },
  { id: 'matrices', name: 'Matrices', tagline: '2D vehicle yaw rotation & chassis transforms', accent: 'blue' },
  { id: 'differential', name: 'Differential Eqns', tagline: 'Suspension damping & aero speed decay', accent: 'orange' },
  { id: 'physics', name: 'Automotive Physics', tagline: 'Braking distance v²/2μg & cornering √(μgR)', accent: 'orange' },
];

export interface MathChallenge {
  id: string;
  branch: MathBranchId;
  title: string;
  difficulty: 'Rookie' | 'Pro' | 'Engineer';
  prompt: string;
  formulaHint: string;
  contextInGame: string;
  choices: { label: string; value: number }[];
  correctValue: number;
  tolerance: number;
  unit: string;
  explanation: string;
  rewardCredits: number;
  rewardXp: number;
  unlockPartId?: string;
  unlockPartLabel?: string;
}

export const MATH_CHALLENGES: MathChallenge[] = [
  {
    id: 'alg-gear-force',
    branch: 'algebra',
    title: 'First-Gear Wheel Force',
    difficulty: 'Rookie',
    prompt: 'An engine delivers 540 Nm through a 3.00:1 first gear and 4.00:1 final drive (efficiency η = 0.88) to wheels of radius r = 0.32 m. Solve F = (τ · G₁ · G · η) / r (in kN, 2 decimals).',
    formulaHint: 'F = (540 × 3.00 × 4.00 × 0.88) / 0.32',
    contextInGame: 'Sets launch traction inside the Car Construction Workshop.',
    choices: [
      { label: '14.20 kN', value: 14.2 },
      { label: '17.82 kN', value: 17.82 },
      { label: '21.40 kN', value: 21.4 },
      { label: '11.88 kN', value: 11.88 },
    ],
    correctValue: 17.82,
    tolerance: 0.15,
    unit: 'kN',
    explanation: 'Numerator = 540 × 12 × 0.88 = 5,702.4 Nm. Dividing by 0.32 m yields 17,820 N = 17.82 kN.',
    rewardCredits: 900,
    rewardXp: 250,
    unlockPartId: 'exhaust-quad',
    unlockPartLabel: 'Quad Titanium Exhaust',
  },
  {
    id: 'alg-linear-fuel',
    branch: 'algebra',
    title: 'Endurance Fuel Strategy',
    difficulty: 'Pro',
    prompt: 'A race car burns 2.4 L per lap plus 1.2 L on the warm-up lap. With 20.4 L in the tank, how many full race laps can it complete?',
    formulaHint: '2.4n + 1.2 = 20.4',
    contextInGame: 'Prevents limp-mode starvation in Race Arena endurance stints.',
    choices: [
      { label: '7 laps', value: 7 },
      { label: '8 laps', value: 8 },
      { label: '9 laps', value: 9 },
      { label: '10 laps', value: 10 },
    ],
    correctValue: 8,
    tolerance: 0.05,
    unit: 'laps',
    explanation: 'Subtract 1.2 L warm-up fuel: 19.2 L remaining. 19.2 / 2.4 = 8 full race laps.',
    rewardCredits: 850,
    rewardXp: 240,
  },
  {
    id: 'geo-checkpoint-dist',
    branch: 'geometry',
    title: 'GPS Checkpoint Euclidean Distance',
    difficulty: 'Rookie',
    prompt: 'Your car is at open-world coordinates (-60, 40) m and the next Highway Checkpoint is at (180, -30) m. What is the straight-line GPS distance?',
    formulaHint: 'd = √((x₂ − x₁)² + (z₂ − z₁)²)',
    contextInGame: 'Powers the Open-World GPS waypoint vector.',
    choices: [
      { label: '250 m', value: 250 },
      { label: '210 m', value: 210 },
      { label: '268 m', value: 268 },
      { label: '310 m', value: 310 },
    ],
    correctValue: 250,
    tolerance: 1,
    unit: 'm',
    explanation: 'Δx = 240 m, Δz = -70 m. A 7-24-25 right triangle gives √(240² + 70²) = 250 m.',
    rewardCredits: 800,
    rewardXp: 220,
    unlockPartId: 'lights-laser',
    unlockPartLabel: 'Laser-Blue Matrix Headlights',
  },
  {
    id: 'geo-circle-apex',
    branch: 'geometry',
    title: 'Sweeping Corner Radius',
    difficulty: 'Pro',
    prompt: 'A coastal highway bend arcs smoothly through points (0, 0), (60, 0), and (30, 15) on a flat survey grid. Wait—approximate curvature radius via R = c²/(8h) + h/2 where chord c = 60 m, sagitta h = 15 m.',
    formulaHint: 'R = c² / (8h) + h / 2',
    contextInGame: 'Determines safe entry speed before entering the Coastal Highway.',
    choices: [
      { label: '37.5 m', value: 37.5 },
      { label: '45.0 m', value: 45 },
      { label: '30.0 m', value: 30 },
      { label: '52.5 m', value: 52.5 },
    ],
    correctValue: 37.5,
    tolerance: 0.5,
    unit: 'm',
    explanation: 'c² / (8h) = 3600 / 120 = 30. Adding h/2 = 7.5 gives R = 37.5 m.',
    rewardCredits: 1100,
    rewardXp: 300,
  },
  {
    id: 'trig-turn-angle',
    branch: 'trigonometry',
    title: 'Corner Heading Turn Angle',
    difficulty: 'Rookie',
    prompt: 'Heading east along (+1, 0), a mountain hairpin checkpoint lies 120 m East and 120 m North from your bumper. What steering heading angle θ must you turn toward?',
    formulaHint: 'θ = arctan(Δz / Δx)',
    contextInGame: 'Calculates turning angles for Mountain Switchbacks.',
    choices: [
      { label: '30°', value: 30 },
      { label: '45°', value: 45 },
      { label: '60°', value: 60 },
      { label: '53.1°', value: 53.1 },
    ],
    correctValue: 45,
    tolerance: 0.5,
    unit: '°',
    explanation: 'tan(θ) = 120 / 120 = 1, so θ = arctan(1) = 45°.',
    rewardCredits: 900,
    rewardXp: 250,
    unlockPartId: 'spoiler-gt-dual',
    unlockPartLabel: 'GT Dual-Plane Carbon Wing',
  },
  {
    id: 'trig-wing-cl',
    branch: 'trigonometry',
    title: 'Rear Spoiler Lift Peak',
    difficulty: 'Pro',
    prompt: 'Before stall, thin-airfoil spoiler lift follows C_L(θ) = 1.05 · sin(2θ). Calculate C_L when θ = 15°.',
    formulaHint: 'sin(30°) = 0.50',
    contextInGame: 'Tunes high-speed rear downforce without stalling.',
    choices: [
      { label: '0.525', value: 0.525 },
      { label: '0.910', value: 0.91 },
      { label: '0.272', value: 0.272 },
      { label: '0.742', value: 0.742 },
    ],
    correctValue: 0.525,
    tolerance: 0.015,
    unit: 'C_L',
    explanation: '2θ = 30°, and sin(30°) = 0.5, so 1.05 × 0.5 = 0.525.',
    rewardCredits: 1000,
    rewardXp: 280,
  },
  {
    id: 'calc-accel-deriv',
    branch: 'calculus',
    title: 'Instantaneous Acceleration dv/dt',
    difficulty: 'Pro',
    prompt: 'A supercar launch speed follows v(t) = 2.5t² + 4t (m/s). What is the instantaneous acceleration a(t) = dv/dt at t = 3 s?',
    formulaHint: 'a(t) = d/dt (2.5t² + 4t)',
    contextInGame: 'Models launch G-force spike on the Dyno Telemetry chart.',
    choices: [
      { label: '15.0 m/s²', value: 15 },
      { label: '19.0 m/s²', value: 19 },
      { label: '11.5 m/s²', value: 11.5 },
      { label: '34.5 m/s²', value: 34.5 },
    ],
    correctValue: 19,
    tolerance: 0.2,
    unit: 'm/s²',
    explanation: 'dv/dt = 5t + 4. Substituting t = 3 s gives 5(3) + 4 = 19.0 m/s² (~1.94 G).',
    rewardCredits: 1200,
    rewardXp: 320,
    unlockPartId: 'brakes-ceramic',
    unlockPartLabel: 'Stage-5 Carbon-Ceramic Brakes',
  },
  {
    id: 'int-distance',
    branch: 'integration',
    title: 'Launch Distance via Integration',
    difficulty: 'Pro',
    prompt: 'During a straight drag run, velocity follows v(t) = 6t (m/s) from t = 0 to t = 5 s. Compute distance covered s = ∫₀⁵ 6t dt.',
    formulaHint: '∫₀⁵ 6t dt = [3t²]₀⁵',
    contextInGame: 'Computes quarter-mile & desert strip distance.',
    choices: [
      { label: '30 m', value: 30 },
      { label: '75 m', value: 75 },
      { label: '150 m', value: 150 },
      { label: '60 m', value: 60 },
    ],
    correctValue: 75,
    tolerance: 0.5,
    unit: 'm',
    explanation: 'Antiderivative of 6t is 3t². Evaluating 3(5)² − 0 = 75 m.',
    rewardCredits: 1200,
    rewardXp: 330,
  },
  {
    id: 'prob-pit-strategy',
    branch: 'probability',
    title: 'Rain Tire Probability',
    difficulty: 'Rookie',
    prompt: 'Telemetry predicts 40% chance of rain in Sector 1 and an independent 50% chance in Sector 2. What is the probability that at least one sector is wet?',
    formulaHint: 'P(A ∪ B) = 1 − (1 − P(A))(1 − P(B))',
    contextInGame: 'Guides dry vs. wet compound tire choices.',
    choices: [
      { label: '0.20 (20%)', value: 0.2 },
      { label: '0.70 (70%)', value: 0.7 },
      { label: '0.90 (90%)', value: 0.9 },
      { label: '0.50 (50%)', value: 0.5 },
    ],
    correctValue: 0.7,
    tolerance: 0.02,
    unit: 'P',
    explanation: 'Both dry = 0.60 × 0.50 = 0.30. Thus at least one wet = 1 − 0.30 = 0.70 (70%).',
    rewardCredits: 900,
    rewardXp: 250,
  },
  {
    id: 'vec-drift-resultant',
    branch: 'vectors',
    title: 'Drift Velocity Magnitude',
    difficulty: 'Pro',
    prompt: 'During a handbrake drift, forward velocity is 24 m/s and lateral slide velocity is 7 m/s (perpendicular). Find resultant ground speed |v|.',
    formulaHint: '|v| = √(v_x² + v_y²)',
    contextInGame: 'Drives drift scoring and lateral tyre slip in City & Mountain roads.',
    choices: [
      { label: '25 m/s', value: 25 },
      { label: '31 m/s', value: 31 },
      { label: '17 m/s', value: 17 },
      { label: '28 m/s', value: 28 },
    ],
    correctValue: 25,
    tolerance: 0.2,
    unit: 'm/s',
    explanation: '7-24-25 Pythagorean triple: √(24² + 7²) = √(576 + 49) = √625 = 25 m/s.',
    rewardCredits: 1100,
    rewardXp: 300,
    unlockPartId: 'trim-cobalt',
    unlockPartLabel: 'Cobalt Alcantara Cockpit Trim',
  },
  {
    id: 'mat-yaw-transform',
    branch: 'matrices',
    title: '2D Chassis Yaw Rotation Matrix',
    difficulty: 'Engineer',
    prompt: 'A front splitter point in local car coordinates is (x, z) = (0, 2) m. After rotating the chassis by 90° counter-clockwise via R(90°) = [[0, -1], [1, 0]], what is the new world x-coordinate?',
    formulaHint: "x' = x·cos(90°) − z·sin(90°)",
    contextInGame: 'Maps local vehicle sensors & headlights into 3D world space.',
    choices: [
      { label: '-2 m', value: -2 },
      { label: '0 m', value: 0 },
      { label: '2 m', value: 2 },
      { label: '-1 m', value: -1 },
    ],
    correctValue: -2,
    tolerance: 0.05,
    unit: 'm',
    explanation: "x' = 0·cos(90°) − 2·sin(90°) = 0 − 2(1) = -2 m.",
    rewardCredits: 1350,
    rewardXp: 380,
  },
  {
    id: 'deq-suspension-freq',
    branch: 'differential',
    title: 'Suspension Natural Frequency',
    difficulty: 'Engineer',
    prompt: 'For m·ẍ + c·ẋ + k·x = 0, a corner quarter-car mass m = 300 kg sits on spring stiffness k = 27,000 N/m. Compute undamped natural angular frequency ω₀ = √(k/m).',
    formulaHint: 'ω₀ = √(27000 / 300)',
    contextInGame: 'Calibrates suspension stiffness & chassis heave in 3D driving.',
    choices: [
      { label: '9.49 rad/s', value: 9.49 },
      { label: '90.0 rad/s', value: 90 },
      { label: '30.0 rad/s', value: 30 },
      { label: '6.28 rad/s', value: 6.28 },
    ],
    correctValue: 9.49,
    tolerance: 0.15,
    unit: 'rad/s',
    explanation: 'k/m = 27000 / 300 = 90. √90 ≈ 9.487 rad/s (~1.51 Hz ride frequency).',
    rewardCredits: 1400,
    rewardXp: 400,
    unlockPartId: 'exhaust-side',
    unlockPartLabel: 'Side-Exit GT Race Exhaust',
  },
  {
    id: 'phy-braking-dist',
    branch: 'physics',
    title: 'Emergency Braking Distance',
    difficulty: 'Rookie',
    prompt: 'A car approaches a sharp hairpin at v = 30 m/s (108 km/h) with tire grip μ = 1.50 (assume g = 10 m/s², flat ground, ignore aero). Compute minimum stopping distance d = v² / (2μg).',
    formulaHint: 'd = 30² / (2 × 1.50 × 10)',
    contextInGame: 'Tells you the exact braking marker before every corner.',
    choices: [
      { label: '20 m', value: 20 },
      { label: '30 m', value: 30 },
      { label: '45 m', value: 45 },
      { label: '60 m', value: 60 },
    ],
    correctValue: 30,
    tolerance: 0.5,
    unit: 'm',
    explanation: 'v² = 900. Denominator 2μg = 2 × 1.5 × 10 = 30. Stopping distance = 900 / 30 = 30 m.',
    rewardCredits: 950,
    rewardXp: 260,
  },
  {
    id: 'phy-corner-speed',
    branch: 'physics',
    title: 'Critical Cornering Speed Limit',
    difficulty: 'Pro',
    prompt: 'On a dry R = 90 m curve with tire friction μ = 1.0 (g = 10 m/s²), find maximum corner speed v_max = √(μgR) in m/s.',
    formulaHint: 'v_max = √(1.0 × 10 × 90)',
    contextInGame: 'Determines grip threshold before understeer/oversteer on circuits.',
    choices: [
      { label: '20 m/s', value: 20 },
      { label: '30 m/s', value: 30 },
      { label: '45 m/s', value: 45 },
      { label: '90 m/s', value: 90 },
    ],
    correctValue: 30,
    tolerance: 0.5,
    unit: 'm/s',
    explanation: 'μgR = 1.0 × 10 × 90 = 900. √900 = 30 m/s (108 km/h).',
    rewardCredits: 1050,
    rewardXp: 290,
  },
];

export interface GradeResult {
  correct: boolean;
  numericInput: number | null;
  delta: number | null;
}

export function gradeMathAnswer(challenge: MathChallenge, rawAnswer: string | number): GradeResult {
  const num = typeof rawAnswer === 'number' ? rawAnswer : parseFloat(String(rawAnswer).trim());
  if (!Number.isFinite(num)) {
    return { correct: false, numericInput: null, delta: null };
  }
  const delta = Math.abs(num - challenge.correctValue);
  return {
    correct: delta <= challenge.tolerance,
    numericInput: num,
    delta: Number(delta.toFixed(4)),
  };
}
