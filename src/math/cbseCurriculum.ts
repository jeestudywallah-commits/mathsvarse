export type CbseClassId = 'class9' | 'class10' | 'class11' | 'class12';
export type WorldId = 'city' | 'automotive' | 'engineering' | 'business' | 'space';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface CbseClassMeta {
  id: CbseClassId;
  label: string;
  tagline: string;
  expectedChapters: number;
}

export const CBSE_CLASSES: CbseClassMeta[] = [
  { id: 'class9', label: 'Class 9', tagline: 'Explore and Discover', expectedChapters: 12 },
  { id: 'class10', label: 'Class 10', tagline: 'Design and Construct', expectedChapters: 14 },
  { id: 'class11', label: 'Class 11', tagline: 'Engineer and Experiment', expectedChapters: 14 },
  { id: 'class12', label: 'Class 12', tagline: 'Master and Innovate', expectedChapters: 13 },
];

export interface WorldMeta {
  id: WorldId;
  name: string;
  subtitle: string;
  accentHex: string;
}

export const GAME_WORLDS: WorldMeta[] = [
  { id: 'city', name: 'Smart City', subtitle: 'Roads, bridges, towers & rail', accentHex: '#38bdf8' },
  { id: 'automotive', name: 'Automotive World', subtitle: 'Cars, wheels, brakes & tracks', accentHex: '#f97316' },
  { id: 'engineering', name: 'Engineering World', subtitle: 'Robotics, gears & machines', accentHex: '#a855f7' },
  { id: 'business', name: 'Business World', subtitle: 'Malls, banks, finance & logistics', accentHex: '#10b981' },
  { id: 'space', name: 'Space World', subtitle: 'Satellites, orbits & rockets', accentHex: '#facc15' },
];

export type SimVisualKind =
  | 'bridge'
  | 'tower'
  | 'wheel'
  | 'robotArm'
  | 'financeBars'
  | 'orbital'
  | 'parabola'
  | 'tank'
  | 'wave';

export interface SliderSpec {
  key: 'a' | 'b';
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface MissionVariant {
  prompt: string;
  answer: number;
  tolerance: number;
  unit: string;
  choices: { label: string; value: number }[];
  stepByStep: string[];
}

export interface CbseChapterSpec {
  id: string;
  classId: CbseClassId;
  chapterNo: number;
  title: string;
  world: WorldId;
  visualKind: SimVisualKind;
  learningObjective: string;
  realWorldApp: string;
  formulaLabel: string;
  plotExpr: string;
  plotXRange: [number, number];
  sliderA: SliderSpec;
  sliderB: SliderSpec;
  liveMetricLabel: string;
  computeLiveMetric: (a: number, b: number) => string;
  missions: Record<DifficultyLevel, MissionVariant>;
}

interface ChapterSeed {
  id: string;
  classId: CbseClassId;
  chapterNo: number;
  title: string;
  world: WorldId;
  visualKind: SimVisualKind;
  learningObjective: string;
  realWorldApp: string;
  formulaLabel: string;
  plotExpr: string;
  plotXRange?: [number, number];
  sliderA: SliderSpec;
  sliderB: SliderSpec;
  liveMetricLabel: string;
  computeLiveMetric: (a: number, b: number) => string;
  beginner: MissionVariant;
  intermediate: MissionVariant;
  advanced: MissionVariant;
}

function defChapter(seed: ChapterSeed): CbseChapterSpec {
  return {
    id: seed.id,
    classId: seed.classId,
    chapterNo: seed.chapterNo,
    title: seed.title,
    world: seed.world,
    visualKind: seed.visualKind,
    learningObjective: seed.learningObjective,
    realWorldApp: seed.realWorldApp,
    formulaLabel: seed.formulaLabel,
    plotExpr: seed.plotExpr,
    plotXRange: seed.plotXRange ?? [-5, 5],
    sliderA: seed.sliderA,
    sliderB: seed.sliderB,
    liveMetricLabel: seed.liveMetricLabel,
    computeLiveMetric: seed.computeLiveMetric,
    missions: {
      beginner: seed.beginner,
      intermediate: seed.intermediate,
      advanced: seed.advanced,
    },
  };
}

function makeScaledVariants(
  basePrompt: (k: number) => string,
  computeAns: (k: number) => number,
  unit: string,
  stepsFn: (k: number, ans: number) => string[],
  scales: [number, number, number],
  tolerance = 0.08
): Record<'beginner' | 'intermediate' | 'advanced', MissionVariant> {
  const build = (k: number): MissionVariant => {
    const ans = Number(computeAns(k).toFixed(2));
    const spread = Math.max(1, Math.abs(ans) * 0.22);
    const rawOpts = [
      ans,
      Number((ans - spread * 0.8).toFixed(2)),
      Number((ans + spread * 0.9).toFixed(2)),
      Number((ans + spread * 1.65).toFixed(2)),
    ];
    const choices = rawOpts
      .map((v, idx) => ({ v, sort: ((idx * 7 + Math.round(Math.abs(ans) * 3)) % 11) }))
      .sort((x, y) => x.sort - y.sort)
      .map((o) => ({ label: `${o.v} ${unit}`.trim(), value: o.v }));
    return {
      prompt: basePrompt(k),
      answer: ans,
      tolerance,
      unit,
      choices,
      stepByStep: stepsFn(k, ans),
    };
  };
  return {
    beginner: build(scales[0]),
    intermediate: build(scales[1]),
    advanced: build(scales[2]),
  };
}

export const CBSE_CHAPTERS: CbseChapterSpec[] = [
  // ==================== CLASS 9 (12 Chapters) ====================
  defChapter({
    id: 'c9-1',
    classId: 'class9',
    chapterNo: 1,
    title: 'Number Systems',
    world: 'city',
    visualKind: 'bridge',
    learningObjective: 'Apply rational and irrational square-root lengths on real city truss diagonals.',
    realWorldApp: 'Calculating exact steel diagonal brace length d = √(a² + b²) across bridge bays.',
    formulaLabel: 'd = √(a² + b²)',
    plotExpr: 'sqrt(x^2 + a^2)',
    plotXRange: [0, 8],
    sliderA: { key: 'a', label: 'Bay Width (a)', unit: 'm', min: 2, max: 12, step: 1, defaultValue: 3 },
    sliderB: { key: 'b', label: 'Truss Height (b)', unit: 'm', min: 2, max: 12, step: 1, defaultValue: 4 },
    liveMetricLabel: 'Diagonal Brace (d)',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} m`,
    ...makeScaledVariants(
      (k) => `A Smart City bridge bay is a = ${3 * k} m wide and b = ${4 * k} m tall. Find the brace length d = √(a² + b²).`,
      (k) => 5 * k,
      'm',
      (k, ans) => [
        `Square the horizontal and vertical lengths: (${3 * k})² + (${4 * k})² = ${(3 * k) ** 2 + (4 * k) ** 2}.`,
        `Take the principal square root: d = √${(3 * k) ** 2 + (4 * k) ** 2} = ${ans} m.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c9-2',
    classId: 'class9',
    chapterNo: 2,
    title: 'Polynomials',
    world: 'engineering',
    visualKind: 'parabola',
    learningObjective: 'Evaluate algebraic polynomials P(x) = ax² + bx + c for structural load analysis.',
    realWorldApp: 'Measuring bending stress P(x) along an engineering cantilever arm.',
    formulaLabel: 'P(x) = x² - (a + b)x + ab',
    plotExpr: 'x^2 - a*x + b',
    sliderA: { key: 'a', label: 'Linear Term (a)', unit: '', min: 1, max: 8, step: 1, defaultValue: 5 },
    sliderB: { key: 'b', label: 'Constant (b)', unit: '', min: 1, max: 10, step: 1, defaultValue: 6 },
    liveMetricLabel: 'Load P(4)',
    computeLiveMetric: (a, b) => `${(16 - a * 4 + b).toFixed(1)} kN`,
    ...makeScaledVariants(
      (k) => `An engineering load polynomial is P(x) = x² - ${3 * k}x + ${2 * k * k}. Evaluate P(${4 * k}).`,
      (k) => 6 * k * k,
      'kN',
      (k, ans) => [
        `Substitute x = ${4 * k}: (${4 * k})² - ${3 * k}(${4 * k}) + ${2 * k * k}.`,
        `Simplify: ${16 * k * k} - ${12 * k * k} + ${2 * k * k} = ${ans} kN.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c9-3',
    classId: 'class9',
    chapterNo: 3,
    title: 'Coordinate Geometry',
    world: 'city',
    visualKind: 'tower',
    learningObjective: 'Locate points on the Cartesian plane (x, y) across urban districts.',
    realWorldApp: 'City drone dispatch routing from origin (0, 0) to tower sector (x, y).',
    formulaLabel: 'd = √(x² + y²)',
    plotExpr: 'a*x/4 + b/2',
    sliderA: { key: 'a', label: 'East Block (x)', unit: 'km', min: 1, max: 12, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'North Block (y)', unit: 'km', min: 1, max: 12, step: 1, defaultValue: 8 },
    liveMetricLabel: 'Origin Distance',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} km`,
    ...makeScaledVariants(
      (k) => `A dispatch drone flies from (0, 0) to tower T(${6 * k}, ${8 * k}) km. Find its straight-line Cartesian distance.`,
      (k) => 10 * k,
      'km',
      (k, ans) => [
        `Apply origin distance: d = √(x² + y²) = √((${6 * k})² + (${8 * k})²).`,
        `d = √(${(6 * k) ** 2 + (8 * k) ** 2}) = ${ans} km.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c9-4',
    classId: 'class9',
    chapterNo: 4,
    title: 'Linear Equations in Two Variables',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Solve ax + by = c to balance two business resources.',
    realWorldApp: 'Allocating mall courier vans (x) and cargo bikes (y) within a fixed budget.',
    formulaLabel: 'ax + by = c',
    plotExpr: '(b*4 - a*x)/2',
    sliderA: { key: 'a', label: 'Vans (x)', unit: '', min: 1, max: 10, step: 1, defaultValue: 4 },
    sliderB: { key: 'b', label: 'Bikes (y)', unit: '', min: 1, max: 10, step: 1, defaultValue: 5 },
    liveMetricLabel: 'Total Fleet Cost',
    computeLiveMetric: (a, b) => `$${(a * 25 + b * 10).toFixed(0)}k`,
    ...makeScaledVariants(
      (k) => `Logistics cost follows 20x + 10y = ${100 * k}. If x = ${2 * k} vans are scheduled, how many bikes y fit the budget?`,
      (k) => 6 * k,
      'bikes',
      (k, ans) => [
        `Substitute x = ${2 * k}: 20(${2 * k}) + 10y = ${100 * k}.`,
        `10y = ${100 * k} - ${40 * k} = ${60 * k} -> y = ${ans} bikes.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c9-5',
    classId: 'class9',
    chapterNo: 5,
    title: "Introduction to Euclid's Geometry",
    world: 'city',
    visualKind: 'bridge',
    learningObjective: 'Use Euclidean axioms of equal wholes and collinear segments in road layout.',
    realWorldApp: 'Aligning consecutive expressway highway segments AC = AB + BC.',
    formulaLabel: 'If AB = DE & BC = EF, AC = DF',
    plotExpr: 'a + b',
    sliderA: { key: 'a', label: 'Segment AB', unit: 'm', min: 5, max: 40, step: 1, defaultValue: 18 },
    sliderB: { key: 'b', label: 'Segment BC', unit: 'm', min: 5, max: 40, step: 1, defaultValue: 12 },
    liveMetricLabel: 'Total Span AC',
    computeLiveMetric: (a, b) => `${(a + b).toFixed(0)} m`,
    ...makeScaledVariants(
      (k) => `On a collinear highway, point B lies between A and C with AB = ${12 * k} m and Total AC = ${30 * k} m. Find segment BC.`,
      (k) => 18 * k,
      'm',
      (k, ans) => [
        `By Euclid's whole-equals-sum-of-parts axiom, AC = AB + BC.`,
        `BC = ${30 * k} - ${12 * k} = ${ans} m.`,
      ],
      [1, 3, 5]
    ),
  }),
  defChapter({
    id: 'c9-6',
    classId: 'class9',
    chapterNo: 6,
    title: 'Lines and Angles',
    world: 'city',
    visualKind: 'tower',
    learningObjective: 'Compute linear-pair and parallel-transversal angles for highway overpasses.',
    realWorldApp: 'Setting overpass cross-ramp angles along parallel city boulevards.',
    formulaLabel: '∠1 + ∠2 = 180° (Linear Pair)',
    plotExpr: 'x * tan(a * pi / 180)',
    sliderA: { key: 'a', label: 'Ramp Angle (θ)', unit: '°', min: 15, max: 75, step: 1, defaultValue: 55 },
    sliderB: { key: 'b', label: 'Road Width', unit: 'm', min: 6, max: 24, step: 1, defaultValue: 12 },
    liveMetricLabel: 'Supplementary Angle',
    computeLiveMetric: (a) => `${(180 - a).toFixed(0)}°`,
    ...makeScaledVariants(
      (k) => `A boulevard transversal cuts parallel lanes creating an interior angle of ${40 + 10 * k}°. Find the co-interior supplementary angle.`,
      (k) => 180 - (40 + 10 * k),
      '°',
      (k, ans) => [
        `Co-interior angles on parallel lines sum to 180°.`,
        `θ = 180° - ${40 + 10 * k}° = ${ans}°.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c9-7',
    classId: 'class9',
    chapterNo: 7,
    title: 'Triangles',
    world: 'engineering',
    visualKind: 'bridge',
    learningObjective: 'Apply congruence (SSS/SAS/ASA) and angle-sum properties to rigid trusses.',
    realWorldApp: 'Fabricating identical triangular steel frames for automated cranes.',
    formulaLabel: '∠A + ∠B + ∠C = 180°',
    plotExpr: 'a - abs(x)',
    sliderA: { key: 'a', label: 'Apex Angle', unit: '°', min: 30, max: 110, step: 2, defaultValue: 70 },
    sliderB: { key: 'b', label: 'Base Span', unit: 'm', min: 4, max: 16, step: 1, defaultValue: 10 },
    liveMetricLabel: 'Isosceles Base Angle',
    computeLiveMetric: (a) => `${((180 - a) / 2).toFixed(1)}°`,
    ...makeScaledVariants(
      (k) => `An isosceles steel truss has equal sides meeting at an apex angle of ${30 + 10 * k}°. Calculate each base angle.`,
      (k) => (180 - (30 + 10 * k)) / 2,
      '°',
      (k, ans) => [
        `Triangle angle sum is 180°, and base angles are equal: 2θ + ${30 + 10 * k}° = 180°.`,
        `θ = (180° - ${30 + 10 * k}°) / 2 = ${ans}°.`,
      ],
      [1, 3, 5]
    ),
  }),
  defChapter({
    id: 'c9-8',
    classId: 'class9',
    chapterNo: 8,
    title: 'Quadrilaterals',
    world: 'city',
    visualKind: 'bridge',
    learningObjective: 'Use the Midpoint Theorem and parallelogram angle properties in urban parks.',
    realWorldApp: 'Designing diagonal midpoint walkways across triangular city plazas.',
    formulaLabel: 'Mid-segment = ½ · Base',
    plotExpr: 'a / 2',
    sliderA: { key: 'a', label: 'Plaza Base', unit: 'm', min: 10, max: 80, step: 2, defaultValue: 40 },
    sliderB: { key: 'b', label: 'Plaza Height', unit: 'm', min: 10, max: 50, step: 2, defaultValue: 24 },
    liveMetricLabel: 'Midpoint Bridge Length',
    computeLiveMetric: (a) => `${(a / 2).toFixed(1)} m`,
    ...makeScaledVariants(
      (k) => `A triangular city park has base ${24 * k} m. A pedestrian bridge joins the midpoints of the other two sides. Find its length.`,
      (k) => 12 * k,
      'm',
      (k, ans) => [
        `By the Midpoint Theorem, the segment joining midpoints of two sides equals half the third side.`,
        `Length = ½ × ${24 * k} = ${ans} m.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c9-9',
    classId: 'class9',
    chapterNo: 9,
    title: 'Circles',
    world: 'automotive',
    visualKind: 'wheel',
    learningObjective: 'Compute chord distance from wheel center and central vs circumference angles.',
    realWorldApp: 'Engineering alloy wheel spoke geometry and rotor sensor ring arcs.',
    formulaLabel: 'd = √(r² - (L/2)²)',
    plotExpr: 'sqrt(max(0, a^2 - x^2))',
    plotXRange: [-4, 4],
    sliderA: { key: 'a', label: 'Wheel Radius (r)', unit: 'cm', min: 15, max: 40, step: 1, defaultValue: 25 },
    sliderB: { key: 'b', label: 'Half Chord (L/2)', unit: 'cm', min: 5, max: 20, step: 1, defaultValue: 15 },
    liveMetricLabel: 'Center-to-Chord (d)',
    computeLiveMetric: (a, b) => `${Math.sqrt(Math.max(0, a * a - b * b)).toFixed(1)} cm`,
    ...makeScaledVariants(
      (k) => `A racing wheel has radius r = ${5 * k} cm and a reinforcement chord of length ${8 * k} cm. Find the perpendicular distance from the center.`,
      (k) => 3 * k,
      'cm',
      (k, ans) => [
        `Perpendicular from center bisects the chord: half-chord = ${4 * k} cm.`,
        `d = √((${5 * k})² - (${4 * k})²) = ${ans} cm.`,
      ],
      [3, 4, 5]
    ),
  }),
  defChapter({
    id: 'c9-10',
    classId: 'class9',
    chapterNo: 10,
    title: "Heron's Formula",
    world: 'city',
    visualKind: 'tower',
    learningObjective: 'Compute area of irregular triangular land plots from side lengths.',
    realWorldApp: 'Calculating turf area for triangular Smart City green islands.',
    formulaLabel: 'Area = √(s(s-a)(s-b)(s-c))',
    plotExpr: 'b * (1 - abs(x)/4)',
    sliderA: { key: 'a', label: 'Scale Factor', unit: '×', min: 1, max: 6, step: 1, defaultValue: 2 },
    sliderB: { key: 'b', label: 'Altitude Index', unit: 'm', min: 4, max: 20, step: 1, defaultValue: 12 },
    liveMetricLabel: 'Triangular Plot Area',
    computeLiveMetric: (a) => `${(6 * a * a).toFixed(1)} m²`,
    ...makeScaledVariants(
      (k) => `A triangular park has sides ${3 * k} m, ${4 * k} m, and ${5 * k} m. Compute its exact area using Heron's formula.`,
      (k) => 6 * k * k,
      'm²',
      (k, ans) => [
        `Semi-perimeter s = (${3 * k} + ${4 * k} + ${5 * k}) / 2 = ${6 * k} m.`,
        `Area = √(${6 * k} × ${3 * k} × ${2 * k} × ${k}) = ${ans} m².`,
      ],
      [2, 3, 5]
    ),
  }),
  defChapter({
    id: 'c9-11',
    classId: 'class9',
    chapterNo: 11,
    title: 'Surface Areas and Volumes',
    world: 'space',
    visualKind: 'tank',
    learningObjective: 'Calculate cone slant height and sphere volume for rocket fairings and tanks.',
    realWorldApp: 'Sizing conical aerodynamic nosecones and spherical cryogenic fuel spheres.',
    formulaLabel: 'V_cone = (1/3)πr²h',
    plotExpr: 'a * (1 - abs(x)/3)',
    sliderA: { key: 'a', label: 'Nose Radius (r)', unit: 'm', min: 1, max: 5, step: 0.5, defaultValue: 3 },
    sliderB: { key: 'b', label: 'Nose Height (h)', unit: 'm', min: 2, max: 10, step: 0.5, defaultValue: 4 },
    liveMetricLabel: 'Cone Slant Height (l)',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} m`,
    ...makeScaledVariants(
      (k) => `A rocket nosecone has base radius r = ${3 * k} m and height h = ${4 * k} m. Compute its curved surface area π·r·l (use π = 3.14).`,
      (k) => 3.14 * (3 * k) * (5 * k),
      'm²',
      (k, ans) => [
        `Slant height l = √((${3 * k})² + (${4 * k})²) = ${5 * k} m.`,
        `CSA = π × r × l = 3.14 × ${3 * k} × ${5 * k} = ${ans} m².`,
      ],
      [1, 2, 3],
      0.5
    ),
  }),
  defChapter({
    id: 'c9-12',
    classId: 'class9',
    chapterNo: 12,
    title: 'Statistics',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Interpret grouped frequencies and average throughput in retail malls.',
    realWorldApp: 'Balancing mall parking bay capacities from hourly visitor distributions.',
    formulaLabel: 'Mean x̄ = Σx / n',
    plotExpr: 'a + 0.5*b',
    sliderA: { key: 'a', label: 'Morning Traffic', unit: 'k', min: 10, max: 80, step: 5, defaultValue: 35 },
    sliderB: { key: 'b', label: 'Evening Peak', unit: 'k', min: 20, max: 100, step: 5, defaultValue: 65 },
    liveMetricLabel: 'Daily Average',
    computeLiveMetric: (a, b) => `${((a + b) / 2).toFixed(1)}k`,
    ...makeScaledVariants(
      (k) => `A mall logs hourly shoppers (in hundreds): ${2 * k}, ${4 * k}, ${6 * k}, ${8 * k}. Find the arithmetic mean.`,
      (k) => 5 * k,
      'hundred',
      (k, ans) => [
        `Sum of observations = ${2 * k} + ${4 * k} + ${6 * k} + ${8 * k} = ${20 * k}.`,
        `Mean = ${20 * k} / 4 = ${ans} hundred.`,
      ],
      [2, 5, 9]
    ),
  }),

  // ==================== CLASS 10 (14 Chapters) ====================
  defChapter({
    id: 'c10-1',
    classId: 'class10',
    chapterNo: 1,
    title: 'Real Numbers',
    world: 'engineering',
    visualKind: 'robotArm',
    learningObjective: 'Use HCF × LCM = a × b to synchronize industrial gear mesh cycles.',
    realWorldApp: 'Finding when two CNC drive gears realign to zero phase.',
    formulaLabel: 'HCF(a,b) × LCM(a,b) = a × b',
    plotExpr: 'sin(x * a / 3)',
    sliderA: { key: 'a', label: 'Gear A Teeth', unit: 'T', min: 12, max: 48, step: 2, defaultValue: 18 },
    sliderB: { key: 'b', label: 'Gear B Teeth', unit: 'T', min: 12, max: 48, step: 2, defaultValue: 24 },
    liveMetricLabel: 'Sync Period (LCM)',
    computeLiveMetric: (a, b) => {
      const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
      return `${Math.round((a * b) / gcd(a, b))} teeth`;
    },
    ...makeScaledVariants(
      (k) => `Two CNC gears have ${6 * k} and ${9 * k} teeth. Their HCF is ${3 * k}. Find their LCM alignment interval.`,
      (k) => 18 * k,
      'teeth',
      (k, ans) => [
        `Use HCF × LCM = a × b -> ${3 * k} × LCM = (${6 * k}) × (${9 * k}).`,
        `LCM = ${(6 * k) * (9 * k)} / ${3 * k} = ${ans} teeth.`,
      ],
      [2, 4, 7]
    ),
  }),
  defChapter({
    id: 'c10-2',
    classId: 'class10',
    chapterNo: 2,
    title: 'Polynomials',
    world: 'automotive',
    visualKind: 'parabola',
    learningObjective: 'Connect quadratic polynomial zeros α, β to suspension travel curves.',
    realWorldApp: 'Tuning damper quadratic response zeros where deflection returns to equilibrium.',
    formulaLabel: 'α + β = -b/a,  αβ = c/a',
    plotExpr: 'x^2 - (a+b)*x + a*b',
    plotXRange: [-1, 10],
    sliderA: { key: 'a', label: 'Zero α', unit: 'm', min: 1, max: 6, step: 1, defaultValue: 2 },
    sliderB: { key: 'b', label: 'Zero β', unit: 'm', min: 2, max: 8, step: 1, defaultValue: 5 },
    liveMetricLabel: 'Sum (α+β) & Product',
    computeLiveMetric: (a, b) => `S=${a + b}, P=${a * b}`,
    ...makeScaledVariants(
      (k) => `A suspension curve has quadratic polynomial P(x) = x² - ${5 * k}x + ${6 * k * k}. Find the sum of its zeros (α + β).`,
      (k) => 5 * k,
      '',
      (k, ans) => [
        `Compare with ax² + bx + c: a = 1, b = -${5 * k}.`,
        `Sum of zeros α + β = -b / a = ${ans}.`,
      ],
      [1, 3, 5]
    ),
  }),
  defChapter({
    id: 'c10-3',
    classId: 'class10',
    chapterNo: 3,
    title: 'Pair of Linear Equations in Two Variables',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Solve simultaneous linear supply-demand intersection systems.',
    realWorldApp: 'Finding equilibrium quantity and price in a logistics hub.',
    formulaLabel: 'a₁x + b₁y = c₁, a₂x + b₂y = c₂',
    plotExpr: 'a - x',
    sliderA: { key: 'a', label: 'Demand Cap', unit: '', min: 10, max: 50, step: 2, defaultValue: 24 },
    sliderB: { key: 'b', label: 'Gap Delta', unit: '', min: 2, max: 20, step: 2, defaultValue: 6 },
    liveMetricLabel: 'Equilibrium (x, y)',
    computeLiveMetric: (a, b) => `x=${((a + b) / 2).toFixed(1)}, y=${((a - b) / 2).toFixed(1)}`,
    ...makeScaledVariants(
      (k) => `Two delivery fleets satisfy x + y = ${20 * k} and x - y = ${6 * k}. Find the large fleet size x.`,
      (k) => 13 * k,
      'trucks',
      (k, ans) => [
        `Add the two equations: (x + y) + (x - y) = ${20 * k} + ${6 * k}.`,
        `2x = ${26 * k} -> x = ${ans} trucks.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c10-4',
    classId: 'class10',
    chapterNo: 4,
    title: 'Quadratic Equations',
    world: 'space',
    visualKind: 'parabola',
    learningObjective: 'Solve projectile height quadratic equations using discriminant and roots.',
    realWorldApp: 'Predicting rocket booster burn-arc splashdown time t.',
    formulaLabel: 'x = (-b ± √(b² - 4ac)) / 2a',
    plotExpr: '-0.5*x^2 + a*x + b',
    plotXRange: [0, 12],
    sliderA: { key: 'a', label: 'Launch Speed', unit: 'm/s', min: 2, max: 10, step: 0.5, defaultValue: 5 },
    sliderB: { key: 'b', label: 'Pad Height', unit: 'm', min: 0, max: 10, step: 1, defaultValue: 2 },
    liveMetricLabel: 'Peak Altitude',
    computeLiveMetric: (a, b) => `${((a * a) / 2 + b).toFixed(1)} m`,
    ...makeScaledVariants(
      (k) => `Booster altitude follows h(t) = -t² + ${5 * k}t = 0 (excluding t = 0). Find the splashdown time t.`,
      (k) => 5 * k,
      's',
      (k, ans) => [
        `Factor the quadratic: t(-t + ${5 * k}) = 0.`,
        `Since t > 0, t = ${ans} s.`,
      ],
      [2, 4, 7]
    ),
  }),
  defChapter({
    id: 'c10-5',
    classId: 'class10',
    chapterNo: 5,
    title: 'Arithmetic Progressions',
    world: 'engineering',
    visualKind: 'robotArm',
    learningObjective: 'Calculate nth term aₙ and sum Sₙ on stepped manufacturing lines.',
    realWorldApp: 'Forecasting weekly EV battery pack output scaling by constant d.',
    formulaLabel: 'aₙ = a + (n - 1)d',
    plotExpr: 'a + x * b',
    plotXRange: [0, 10],
    sliderA: { key: 'a', label: 'Initial Batch (a)', unit: 'units', min: 10, max: 100, step: 5, defaultValue: 20 },
    sliderB: { key: 'b', label: 'Step Gain (d)', unit: 'units', min: 2, max: 20, step: 1, defaultValue: 5 },
    liveMetricLabel: '10th Station Output',
    computeLiveMetric: (a, b) => `${a + 9 * b} units`,
    ...makeScaledVariants(
      (k) => `A robotics plant builds a = ${10 * k} motors on Day 1 and increases by d = ${4 * k} motors daily. Find Day 6 output a₆.`,
      (k) => 30 * k,
      'motors',
      (k, ans) => [
        `Use aₙ = a + (n - 1)d with n = 6.`,
        `a₆ = ${10 * k} + (6 - 1) × ${4 * k} = ${10 * k} + ${20 * k} = ${ans} motors.`,
      ],
      [1, 3, 5]
    ),
  }),
  defChapter({
    id: 'c10-6',
    classId: 'class10',
    chapterNo: 6,
    title: 'Triangles',
    world: 'city',
    visualKind: 'tower',
    learningObjective: 'Use triangle similarity and BPT (Thales Theorem) to scale tall towers.',
    realWorldApp: 'Estimating skyscraper height from pole shadow proportionality.',
    formulaLabel: 'H₁ / S₁ = H₂ / S₂',
    plotExpr: '(a / max(1, b)) * x',
    sliderA: { key: 'a', label: 'Pole Height', unit: 'm', min: 2, max: 12, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Pole Shadow', unit: 'm', min: 2, max: 12, step: 1, defaultValue: 4 },
    liveMetricLabel: 'Tower Height (S=20m)',
    computeLiveMetric: (a, b) => `${((a / b) * 20).toFixed(1)} m`,
    ...makeScaledVariants(
      (k) => `A 6 m street pole casts a 4 m shadow when an adjacent Smart City tower casts a ${20 * k} m shadow. Find the tower height.`,
      (k) => 30 * k,
      'm',
      (k, ans) => [
        `Similar triangles give H_tower / ${20 * k} = 6 / 4 = 1.5.`,
        `H_tower = 1.5 × ${20 * k} = ${ans} m.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c10-7',
    classId: 'class10',
    chapterNo: 7,
    title: 'Coordinate Geometry',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Apply Distance and Section Formulas to locate relay stations.',
    realWorldApp: 'Placing an orbital relay between base A(x₁, y₁) and beacon B(x₂, y₂).',
    formulaLabel: 'd = √((x₂-x₁)² + (y₂-y₁)²)',
    plotExpr: 'a * 0.5 + (b/10)*x',
    sliderA: { key: 'a', label: 'Δx Separation', unit: 'km', min: 3, max: 24, step: 1, defaultValue: 9 },
    sliderB: { key: 'b', label: 'Δy Separation', unit: 'km', min: 4, max: 24, step: 1, defaultValue: 12 },
    liveMetricLabel: 'Relay Link Distance',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} km`,
    ...makeScaledVariants(
      (k) => `Ground beacon A(2, 3) links to relay B(${2 + 3 * k}, ${3 + 4 * k}). Find exact distance AB.`,
      (k) => 5 * k,
      'km',
      (k, ans) => [
        `Δx = ${3 * k}, Δy = ${4 * k}.`,
        `AB = √((${3 * k})² + (${4 * k})²) = ${ans} km.`,
      ],
      [2, 5, 8]
    ),
  }),
  defChapter({
    id: 'c10-8',
    classId: 'class10',
    chapterNo: 8,
    title: 'Introduction to Trigonometry',
    world: 'city',
    visualKind: 'bridge',
    learningObjective: 'Relate sin θ, cos θ, tan θ ratios to right-triangle ramps.',
    realWorldApp: 'Designing bridge approach gradients with safe incline sin θ = h / L.',
    formulaLabel: 'sin θ = Opposite / Hypotenuse',
    plotExpr: 'a * sin(x)',
    sliderA: { key: 'a', label: 'Ramp Length', unit: 'm', min: 10, max: 60, step: 2, defaultValue: 30 },
    sliderB: { key: 'b', label: 'Slope Angle θ', unit: '°', min: 15, max: 60, step: 5, defaultValue: 30 },
    liveMetricLabel: 'Vertical Rise (h)',
    computeLiveMetric: (a, b) => `${(a * Math.sin((b * Math.PI) / 180)).toFixed(2)} m`,
    ...makeScaledVariants(
      (k) => `A Smart City bridge ramp is L = ${20 * k} m long inclined at θ = 30° (sin 30° = 0.5). Calculate vertical height h.`,
      (k) => 10 * k,
      'm',
      (k, ans) => [
        `Vertical rise h = L × sin 30°.`,
        `h = ${20 * k} × 0.5 = ${ans} m.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c10-9',
    classId: 'class10',
    chapterNo: 9,
    title: 'Some Applications of Trigonometry',
    world: 'city',
    visualKind: 'tower',
    learningObjective: 'Solve Heights & Distances using tan θ and angles of elevation.',
    realWorldApp: 'Measuring Smart City radio mast altitude from street-level surveyor angle.',
    formulaLabel: 'h = d · tan θ',
    plotExpr: 'tan(b * pi / 180) * abs(x)',
    sliderA: { key: 'a', label: 'Ground Distance (d)', unit: 'm', min: 10, max: 100, step: 5, defaultValue: 50 },
    sliderB: { key: 'b', label: 'Elevation (θ)', unit: '°', min: 15, max: 60, step: 5, defaultValue: 45 },
    liveMetricLabel: 'Tower Height (h)',
    computeLiveMetric: (a, b) => `${(a * Math.tan((b * Math.PI) / 180)).toFixed(1)} m`,
    ...makeScaledVariants(
      (k) => `From d = ${30 * k} m away, a radio mast top has angle of elevation 45° (tan 45° = 1). Find mast height h.`,
      (k) => 30 * k,
      'm',
      (k, ans) => [
        `Using tan θ = Opposite / Adjacent: h = d × tan 45°.`,
        `h = ${30 * k} × 1 = ${ans} m.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c10-10',
    classId: 'class10',
    chapterNo: 10,
    title: 'Circles',
    world: 'automotive',
    visualKind: 'wheel',
    learningObjective: 'Use tangent-radius perpendicularity to compute wheel tangent contact spans.',
    realWorldApp: 'Measuring belt drive tangent length between axle hub and tension pulley.',
    formulaLabel: 't = √(d² - r²)',
    plotExpr: 'sqrt(max(0, a^2 - x^2))',
    sliderA: { key: 'a', label: 'Wheel Radius (r)', unit: 'cm', min: 5, max: 25, step: 1, defaultValue: 5 },
    sliderB: { key: 'b', label: 'Center Dist (d)', unit: 'cm', min: 10, max: 40, step: 1, defaultValue: 13 },
    liveMetricLabel: 'Tangent Length (t)',
    computeLiveMetric: (a, b) => `${Math.sqrt(Math.max(0, b * b - a * a)).toFixed(2)} cm`,
    ...makeScaledVariants(
      (k) => `A wheel of radius r = ${5 * k} cm has an external pulley center d = ${13 * k} cm away. Find the belt tangent length.`,
      (k) => 12 * k,
      'cm',
      (k, ans) => [
        `Radius is perpendicular to the tangent, forming a right triangle.`,
        `t = √((${13 * k})² - (${5 * k})²) = ${ans} cm.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c10-11',
    classId: 'class10',
    chapterNo: 11,
    title: 'Areas Related to Circles',
    world: 'automotive',
    visualKind: 'wheel',
    learningObjective: 'Compute sector area (θ/360)πr² and arc sweep for wipers & rotors.',
    realWorldApp: 'Calculating swept windshield wiper area and brake caliper cooling zone.',
    formulaLabel: 'A_sector = (θ / 360) · πr²',
    plotExpr: 'a * cos(x)',
    sliderA: { key: 'a', label: 'Blade Radius (r)', unit: 'cm', min: 10, max: 50, step: 2, defaultValue: 20 },
    sliderB: { key: 'b', label: 'Sweep Angle (θ)', unit: '°', min: 30, max: 150, step: 10, defaultValue: 90 },
    liveMetricLabel: 'Swept Sector Area',
    computeLiveMetric: (a, b) => `${(((b / 360) * Math.PI * a * a)).toFixed(1)} cm²`,
    ...makeScaledVariants(
      (k) => `A windshield wiper blade of radius r = ${7 * k} cm sweeps θ = 90° (use π = 22/7). Find swept sector area.`,
      (k) => (90 / 360) * (22 / 7) * (7 * k) * (7 * k),
      'cm²',
      (k, ans) => [
        `Sector fraction = 90 / 360 = 1/4.`,
        `Area = ¼ × (22/7) × (${7 * k})² = ${ans} cm².`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c10-12',
    classId: 'class10',
    chapterNo: 12,
    title: 'Surface Areas and Volumes',
    world: 'engineering',
    visualKind: 'tank',
    learningObjective: 'Combine cylinder and hemisphere volumes in industrial pressure vessels.',
    realWorldApp: 'Designing compressed-air storage capsules in automated factories.',
    formulaLabel: 'V = πr²h + (4/3)πr³',
    plotExpr: 'a * (1 + 0.1*sin(x))',
    sliderA: { key: 'a', label: 'Tank Radius (r)', unit: 'm', min: 1, max: 5, step: 0.5, defaultValue: 2 },
    sliderB: { key: 'b', label: 'Cylinder Length (h)', unit: 'm', min: 2, max: 12, step: 0.5, defaultValue: 6 },
    liveMetricLabel: 'Capsule Volume',
    computeLiveMetric: (a, b) => `${(Math.PI * a * a * b + (4 / 3) * Math.PI * a ** 3).toFixed(1)} m³`,
    ...makeScaledVariants(
      (k) => `A cylindrical storage tank has radius r = ${k} m and height h = 10 m (use π = 3.14). Compute cylinder volume V = πr²h.`,
      (k) => 3.14 * k * k * 10,
      'm³',
      (k, ans) => [
        `Base area = πr² = 3.14 × (${k})² = ${(3.14 * k * k).toFixed(2)} m².`,
        `Volume = Base area × 10 = ${ans} m³.`,
      ],
      [1, 2, 3],
      0.5
    ),
  }),
  defChapter({
    id: 'c10-13',
    classId: 'class10',
    chapterNo: 13,
    title: 'Statistics',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Calculate grouped mean, median, and modal class for production SLAs.',
    realWorldApp: 'Evaluating courier delivery times using weighted class marks.',
    formulaLabel: 'x̄ = Σ(fᵢxᵢ) / Σfᵢ',
    plotExpr: 'a * 0.1 + x',
    sliderA: { key: 'a', label: 'Batch Size', unit: 'orders', min: 10, max: 100, step: 10, defaultValue: 40 },
    sliderB: { key: 'b', label: 'Target SLA', unit: 'min', min: 15, max: 60, step: 5, defaultValue: 30 },
    liveMetricLabel: 'Throughput / Hr',
    computeLiveMetric: (a, b) => `${((a * 60) / b).toFixed(0)} / hr`,
    ...makeScaledVariants(
      (k) => `Courier class marks are 10 min (${2 * k} orders) and 30 min (${2 * k} orders). Find the weighted mean delivery time.`,
      () => 20,
      'min',
      (k, ans) => [
        `Total time = 10(${2 * k}) + 30(${2 * k}) = ${80 * k} min across ${4 * k} orders.`,
        `Mean = ${80 * k} / ${4 * k} = ${ans} min.`,
      ],
      [1, 3, 6]
    ),
  }),
  defChapter({
    id: 'c10-14',
    classId: 'class10',
    chapterNo: 14,
    title: 'Probability',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Compute empirical and theoretical event probabilities P(E) = n(E)/n(S).',
    realWorldApp: 'Estimating defect-free lot pick probability in retail fulfillment.',
    formulaLabel: 'P(E) = n(E) / n(S)',
    plotExpr: '1 - x/10',
    sliderA: { key: 'a', label: 'Good Items', unit: '', min: 5, max: 50, step: 1, defaultValue: 42 },
    sliderB: { key: 'b', label: 'Defects', unit: '', min: 1, max: 20, step: 1, defaultValue: 8 },
    liveMetricLabel: 'Good Pick P(G)',
    computeLiveMetric: (a, b) => `${((a / (a + b)) * 100).toFixed(1)}%`,
    ...makeScaledVariants(
      (k) => `A warehouse bin holds ${16 * k} tested chips and ${4 * k} faulty chips. Find the probability P(good) in decimal.`,
      () => 0.8,
      '',
      (k, ans) => [
        `Total chips n(S) = ${16 * k} + ${4 * k} = ${20 * k}.`,
        `P(good) = ${16 * k} / ${20 * k} = ${ans}.`,
      ],
      [1, 3, 5],
      0.02
    ),
  }),

  // ==================== CLASS 11 (14 Chapters) ====================
  defChapter({
    id: 'c11-1',
    classId: 'class11',
    chapterNo: 1,
    title: 'Sets',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Apply Set Cardinality n(A ∪ B) = n(A) + n(B) - n(A ∩ B) to warehouse SKUs.',
    realWorldApp: 'Deduplicating overlapping supplier inventories across two distribution centers.',
    formulaLabel: 'n(A∪B) = n(A) + n(B) - n(A∩B)',
    plotExpr: 'a + b - abs(x)',
    sliderA: { key: 'a', label: 'Hub A SKUs', unit: '', min: 20, max: 120, step: 5, defaultValue: 60 },
    sliderB: { key: 'b', label: 'Hub B SKUs', unit: '', min: 20, max: 120, step: 5, defaultValue: 50 },
    liveMetricLabel: 'Combined (Overlap 15)',
    computeLiveMetric: (a, b) => `${a + b - 15} SKUs`,
    ...makeScaledVariants(
      (k) => `Hub A stocks n(A) = ${40 * k} items, Hub B stocks n(B) = ${30 * k} items, and overlap n(A∩B) = ${10 * k}. Find total unique items n(A∪B).`,
      (k) => 60 * k,
      'items',
      (k, ans) => [
        `Use inclusion-exclusion: n(A∪B) = n(A) + n(B) - n(A∩B).`,
        `${40 * k} + ${30 * k} - ${10 * k} = ${ans} items.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c11-2',
    classId: 'class11',
    chapterNo: 2,
    title: 'Relations and Functions',
    world: 'engineering',
    visualKind: 'robotArm',
    learningObjective: 'Map sensor input domains to valid mechanical actuator output ranges.',
    realWorldApp: 'Calibrating voltage-to-torque function T(v) within safe actuator limits.',
    formulaLabel: 'f(x) = ax + b',
    plotExpr: 'a*x + b',
    sliderA: { key: 'a', label: 'Gain (a)', unit: 'Nm/V', min: 1, max: 10, step: 0.5, defaultValue: 4 },
    sliderB: { key: 'b', label: 'Offset (b)', unit: 'Nm', min: 0, max: 20, step: 1, defaultValue: 5 },
    liveMetricLabel: 'Output f(6V)',
    computeLiveMetric: (a, b) => `${(a * 6 + b).toFixed(1)} Nm`,
    ...makeScaledVariants(
      (k) => `A servo torque function is T(v) = ${3 * k}v + ${5 * k} Nm for input voltage v. Evaluate T(4).`,
      (k) => 17 * k,
      'Nm',
      (k, ans) => [
        `Substitute v = 4 into T(v): ${3 * k}(4) + ${5 * k}.`,
        `= ${12 * k} + ${5 * k} = ${ans} Nm.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c11-3',
    classId: 'class11',
    chapterNo: 3,
    title: 'Trigonometric Functions',
    world: 'automotive',
    visualKind: 'wave',
    learningObjective: 'Model sinusoidal engine piston displacement y = A sin(ωt) in radians.',
    realWorldApp: 'Simulating 4-cylinder crank harmonic motion and resonance damping.',
    formulaLabel: 'y(t) = A · sin(ωt)',
    plotExpr: 'a * sin(b * x)',
    plotXRange: [-6, 6],
    sliderA: { key: 'a', label: 'Stroke Amp (A)', unit: 'cm', min: 2, max: 12, step: 0.5, defaultValue: 5 },
    sliderB: { key: 'b', label: 'Frequency (ω)', unit: 'rad/s', min: 1, max: 5, step: 0.5, defaultValue: 2 },
    liveMetricLabel: 'Peak Velocity (Aω)',
    computeLiveMetric: (a, b) => `${(a * b).toFixed(1)} cm/s`,
    ...makeScaledVariants(
      (k) => `A piston oscillates with y = ${4 * k} sin(t) cm. Find displacement y when ωt = π/6 rad (sin π/6 = 0.5).`,
      (k) => 2 * k,
      'cm',
      (k, ans) => [
        `Evaluate sin(π/6) = 0.5.`,
        `y = ${4 * k} × 0.5 = ${ans} cm.`,
      ],
      [2, 4, 6]
    ),
  }),
  defChapter({
    id: 'c11-4',
    classId: 'class11',
    chapterNo: 4,
    title: 'Complex Numbers and Quadratic Equations',
    world: 'engineering',
    visualKind: 'wave',
    learningObjective: 'Compute AC circuit complex impedance modulus |z| = √(R² + X²).',
    realWorldApp: 'Sizing EV inverter AC impedance z = R + Xi on the Argand plane.',
    formulaLabel: '|z| = √(a² + b²)',
    plotExpr: 'sqrt(a^2 + b^2)',
    sliderA: { key: 'a', label: 'Resistance (R)', unit: 'Ω', min: 3, max: 24, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Reactance (X)', unit: 'Ω', min: 4, max: 24, step: 1, defaultValue: 8 },
    liveMetricLabel: 'Impedance |z|',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} Ω`,
    ...makeScaledVariants(
      (k) => `An EV inverter has complex impedance z = ${3 * k} + ${4 * k}i Ω. Calculate the modulus |z|.`,
      (k) => 5 * k,
      'Ω',
      (k, ans) => [
        `Use Argand modulus |a + bi| = √(a² + b²).`,
        `|z| = √((${3 * k})² + (${4 * k})²) = ${ans} Ω.`,
      ],
      [2, 4, 6]
    ),
  }),
  defChapter({
    id: 'c11-5',
    classId: 'class11',
    chapterNo: 5,
    title: 'Linear Inequalities',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Determine feasible budget & cargo weight bounds from inequalities.',
    realWorldApp: 'Loading maximum cargo crates without exceeding freight axle limit.',
    formulaLabel: 'ax + b ≤ C',
    plotExpr: 'a - 0.5*x',
    sliderA: { key: 'a', label: 'Max Capacity', unit: 'kg', min: 100, max: 1000, step: 50, defaultValue: 500 },
    sliderB: { key: 'b', label: 'Pallet Mass', unit: 'kg', min: 10, max: 50, step: 5, defaultValue: 25 },
    liveMetricLabel: 'Max Safe Pallets',
    computeLiveMetric: (a, b) => `${Math.floor(a / b)} pallets`,
    ...makeScaledVariants(
      (k) => `A cargo van holds ≤ ${100 * k} kg. Each fixed rack weighs ${20 * k} kg and each box weighs 10 kg. Find maximum integer boxes x.`,
      (k) => 8 * k,
      'boxes',
      (k, ans) => [
        `Write the inequality: 10x + ${20 * k} ≤ ${100 * k}.`,
        `10x ≤ ${80 * k} -> x ≤ ${ans} boxes.`,
      ],
      [1, 3, 5]
    ),
  }),
  defChapter({
    id: 'c11-6',
    classId: 'class11',
    chapterNo: 6,
    title: 'Permutations and Combinations',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Count crew team selections ⁿCᵣ and telemetry sequence codes ⁿPᵣ.',
    realWorldApp: 'Selecting astronaut EVA sub-teams from mission specialists.',
    formulaLabel: 'ⁿCᵣ = n! / (r!(n-r)!)',
    plotExpr: 'a * 2',
    sliderA: { key: 'a', label: 'Pool Size (n)', unit: '', min: 4, max: 10, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Team Size (r)', unit: '', min: 1, max: 4, step: 1, defaultValue: 2 },
    liveMetricLabel: 'Combinations ⁿCᵣ',
    computeLiveMetric: (a, b) => {
      const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
      const r = Math.min(a, b);
      return `${Math.round(fact(a) / (fact(r) * fact(a - r)))}`;
    },
    ...makeScaledVariants(
      (k) => `In how many ways can a ${k === 1 ? 2 : 3}-astronaut EVA crew be chosen from 5 trained astronauts (⁵C_${k === 1 ? 2 : 3})?`,
      () => 10,
      'ways',
      () => [
        `Apply ⁿCᵣ = n! / (r!(n-r)!). Note ⁵C₂ = ⁵C₃.`,
        `(5 × 4) / (2 × 1) = 10 ways.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c11-7',
    classId: 'class11',
    chapterNo: 7,
    title: 'Binomial Theorem',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Expand (1 + r)ⁿ terms to approximate compound growth quickly.',
    realWorldApp: 'Estimating multi-year bank & equipment growth without full iteration.',
    formulaLabel: '(1 + x)ⁿ = Σ ⁿCᵣ xʳ',
    plotExpr: '(1 + x*0.1)^a',
    plotXRange: [0, 5],
    sliderA: { key: 'a', label: 'Power (n)', unit: 'yr', min: 2, max: 8, step: 1, defaultValue: 3 },
    sliderB: { key: 'b', label: 'Rate (x%)', unit: '%', min: 2, max: 15, step: 1, defaultValue: 10 },
    liveMetricLabel: 'Expanded Value',
    computeLiveMetric: (a, b) => `${Math.pow(1 + b / 100, a).toFixed(3)}×`,
    ...makeScaledVariants(
      (k) => `Using the Binomial Theorem, compute the exact middle/constant expansion of (1 + 0.1)³ · ${1000 * k}.`,
      (k) => 1331 * k,
      '',
      (k, ans) => [
        `(1 + 0.1)³ = 1 + 3(0.1) + 3(0.01) + 0.001 = 1.331.`,
        `Multiply by ${1000 * k} -> ${ans}.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c11-8',
    classId: 'class11',
    chapterNo: 8,
    title: 'Sequences and Series',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Analyze Geometric Progressions (a·rⁿ⁻¹) in compounding revenue.',
    realWorldApp: 'Projecting franchise store revenue doubling per expansion phase.',
    formulaLabel: 'aₙ = a · rⁿ⁻¹',
    plotExpr: 'a * (1.4)^x',
    plotXRange: [0, 6],
    sliderA: { key: 'a', label: 'Base Revenue (a)', unit: '$k', min: 5, max: 40, step: 5, defaultValue: 10 },
    sliderB: { key: 'b', label: 'Ratio (r)', unit: '×', min: 1.5, max: 3, step: 0.5, defaultValue: 2 },
    liveMetricLabel: 'Phase 4 Revenue',
    computeLiveMetric: (a, b) => `$${(a * Math.pow(b, 3)).toFixed(0)}k`,
    ...makeScaledVariants(
      (k) => `A tech startup starts at $${5 * k}k revenue and doubles (r = 2) each quarter. Find Quarter 4 revenue (a₄ = a·r³).`,
      (k) => 40 * k,
      '$k',
      (k, ans) => [
        `Apply GP nth term: a₄ = a · r⁴⁻¹ = ${5 * k} × 2³.`,
        `= ${5 * k} × 8 = ${ans} $k.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c11-9',
    classId: 'class11',
    chapterNo: 9,
    title: 'Straight Lines',
    world: 'city',
    visualKind: 'bridge',
    learningObjective: 'Use slopes m₁·m₂ = -1 for perpendicular railway & overpass spurs.',
    realWorldApp: 'Designing orthogonal rapid-transit feeder rails in Smart City.',
    formulaLabel: 'm₁ · m₂ = -1 (Perpendicular)',
    plotExpr: 'a * x + b',
    sliderA: { key: 'a', label: 'Main Slope (m₁)', unit: '', min: -4, max: 4, step: 0.5, defaultValue: 2 },
    sliderB: { key: 'b', label: 'Intercept (c)', unit: 'km', min: -4, max: 4, step: 1, defaultValue: 1 },
    liveMetricLabel: 'Perp Slope (m₂)',
    computeLiveMetric: (a) => (Math.abs(a) < 0.05 ? '∞' : `${(-1 / a).toFixed(2)}`),
    ...makeScaledVariants(
      (k) => `A main railway line has slope m₁ = ${2 * k}. What slope m₂ must a perpendicular spur line have?`,
      (k) => Number((-1 / (2 * k)).toFixed(2)),
      '',
      (k, ans) => [
        `For perpendicular lines, m₁ × m₂ = -1.`,
        `m₂ = -1 / (${2 * k}) = ${ans}.`,
      ],
      [1, 2, 5],
      0.03
    ),
  }),
  defChapter({
    id: 'c11-10',
    classId: 'class11',
    chapterNo: 10,
    title: 'Conic Sections',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Measure ellipse semi-axes, focal distance c = √(a² - b²), and eccentricity.',
    realWorldApp: 'Computing Keplerian satellite orbit focal offset around Earth.',
    formulaLabel: 'c = √(a² - b²),  e = c/a',
    plotExpr: 'sqrt(max(0, 1 - (x/5)^2)) * b',
    plotXRange: [-5, 5],
    sliderA: { key: 'a', label: 'Semi-Major (a)', unit: 'Mm', min: 5, max: 15, step: 1, defaultValue: 10 },
    sliderB: { key: 'b', label: 'Semi-Minor (b)', unit: 'Mm', min: 3, max: 12, step: 1, defaultValue: 6 },
    liveMetricLabel: 'Eccentricity (e)',
    computeLiveMetric: (a, b) => {
      const maj = Math.max(a, b);
      const min = Math.min(a, b);
      return `${(Math.sqrt(maj * maj - min * min) / maj).toFixed(3)}`;
    },
    ...makeScaledVariants(
      (k) => `An elliptical satellite orbit has semi-major axis a = ${5 * k} Mm and semi-minor axis b = ${4 * k} Mm. Find focal distance c.`,
      (k) => 3 * k,
      'Mm',
      (k, ans) => [
        `Focal offset c = √(a² - b²).`,
        `c = √((${5 * k})² - (${4 * k})²) = ${ans} Mm.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c11-11',
    classId: 'class11',
    chapterNo: 11,
    title: 'Introduction to Three Dimensional Geometry',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Calculate 3D spatial distance √(Δx² + Δy² + Δz²) in octants.',
    realWorldApp: 'Measuring 3D separation between docking spacecraft in deep space.',
    formulaLabel: 'd = √(Δx² + Δy² + Δz²)',
    plotExpr: 'sqrt(x^2 + a^2)',
    sliderA: { key: 'a', label: 'Z-Altitude', unit: 'km', min: 1, max: 20, step: 1, defaultValue: 12 },
    sliderB: { key: 'b', label: 'XY Offset', unit: 'km', min: 1, max: 15, step: 1, defaultValue: 5 },
    liveMetricLabel: '3D Separation',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} km`,
    ...makeScaledVariants(
      (k) => `Spacecraft A is at (0,0,0) and B is at (${3 * k}, ${4 * k}, ${12 * k}) km. Find 3D separation d.`,
      (k) => 13 * k,
      'km',
      (k, ans) => [
        `Apply 3D Euclidean norm: d = √(x² + y² + z²).`,
        `d = √((${3 * k})² + (${4 * k})² + (${12 * k})²) = ${ans} km.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c11-12',
    classId: 'class11',
    chapterNo: 12,
    title: 'Limits and Derivatives',
    world: 'automotive',
    visualKind: 'parabola',
    learningObjective: 'Differentiate displacement s(t) to obtain instantaneous velocity v = ds/dt.',
    realWorldApp: 'Computing exact supercar speed from telemetry displacement curve.',
    formulaLabel: 'v(t) = ds/dt = d/dt(at² + bt)',
    plotExpr: 'a * x^2',
    plotXRange: [0, 6],
    sliderA: { key: 'a', label: 'Accel Coeff (a)', unit: 'm/s²', min: 1, max: 6, step: 0.5, defaultValue: 3 },
    sliderB: { key: 'b', label: 'Eval Time (t)', unit: 's', min: 1, max: 8, step: 0.5, defaultValue: 4 },
    liveMetricLabel: 'Instant Velocity v(t)',
    computeLiveMetric: (a, b) => `${(2 * a * b).toFixed(1)} m/s`,
    ...makeScaledVariants(
      (k) => `A drag racer moves along s(t) = ${2 * k}t² + ${3 * k}t meters. Find instantaneous velocity ds/dt at t = 4 s.`,
      (k) => 19 * k,
      'm/s',
      (k, ans) => [
        `Differentiate term-by-term: v(t) = ${4 * k}t + ${3 * k}.`,
        `At t = 4: v(4) = ${16 * k} + ${3 * k} = ${ans} m/s.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c11-13',
    classId: 'class11',
    chapterNo: 13,
    title: 'Statistics',
    world: 'engineering',
    visualKind: 'wave',
    learningObjective: 'Measure variance σ² and standard deviation σ of precision sensors.',
    realWorldApp: 'Checking robotic CNC tolerance spread around target zero.',
    formulaLabel: 'σ = √(Σ(xᵢ - x̄)² / n)',
    plotExpr: 'exp(-0.5 * (x / max(0.5, a))^2)',
    sliderA: { key: 'a', label: 'Spread (σ)', unit: 'mm', min: 0.5, max: 3, step: 0.25, defaultValue: 1 },
    sliderB: { key: 'b', label: 'Nominal', unit: 'mm', min: 10, max: 50, step: 5, defaultValue: 25 },
    liveMetricLabel: 'Variance (σ²)',
    computeLiveMetric: (a) => `${(a * a).toFixed(2)} mm²`,
    ...makeScaledVariants(
      (k) => `Four sensor readings are ${-2 * k}, 0, 0, ${2 * k} mm (mean = 0). Compute their variance σ².`,
      (k) => 2 * k * k,
      'mm²',
      (k, ans) => [
        `Squared deviations from 0: (${-2 * k})² + 0 + 0 + (${2 * k})² = ${8 * k * k}.`,
        `Divide by n = 4: σ² = ${8 * k * k} / 4 = ${ans} mm².`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c11-14',
    classId: 'class11',
    chapterNo: 14,
    title: 'Probability',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Apply Addition Rule P(A∪B) for redundant spacecraft subsystems.',
    realWorldApp: 'Computing probability that at least one dual-redundant thruster fires.',
    formulaLabel: 'P(A∪B) = P(A) + P(B) - P(A∩B)',
    plotExpr: '1 - (1 - a/100)*(1 - b/100)',
    sliderA: { key: 'a', label: 'Thruster A (%)', unit: '%', min: 50, max: 99, step: 1, defaultValue: 90 },
    sliderB: { key: 'b', label: 'Thruster B (%)', unit: '%', min: 50, max: 99, step: 1, defaultValue: 80 },
    liveMetricLabel: 'Either Fires P(A∪B)',
    computeLiveMetric: (a, b) => {
      const p = a / 100 + b / 100 - (a * b) / 10000;
      return `${(p * 100).toFixed(2)}%`;
    },
    ...makeScaledVariants(
      (k) => `Thruster A fires with P(A) = 0.8 and Thruster B with P(B) = 0.5 independently (P(A∩B) = ${k === 1 ? '0.4' : '0.4'}). Find P(A∪B).`,
      () => 0.9,
      '',
      (_k, ans) => [
        `P(A∪B) = P(A) + P(B) - P(A∩B).`,
        `= 0.8 + 0.5 - 0.4 = ${ans}.`,
      ],
      [1, 2, 3],
      0.02
    ),
  }),

  // ==================== CLASS 12 (13 Chapters) ====================
  defChapter({
    id: 'c12-1',
    classId: 'class12',
    chapterNo: 1,
    title: 'Relations and Functions',
    world: 'engineering',
    visualKind: 'robotArm',
    learningObjective: 'Verify invertible one-one & onto bijections for reverse gear encoders.',
    realWorldApp: 'Ensuring every gearbox command uniquely decodes back via f⁻¹(y).',
    formulaLabel: 'f(x) = ax + b -> f⁻¹(y) = (y-b)/a',
    plotExpr: 'a*x + b',
    sliderA: { key: 'a', label: 'Ratio (a)', unit: '', min: 1, max: 8, step: 1, defaultValue: 3 },
    sliderB: { key: 'b', label: 'Offset (b)', unit: '', min: 0, max: 12, step: 1, defaultValue: 4 },
    liveMetricLabel: 'Inverse f⁻¹(25)',
    computeLiveMetric: (a, b) => `${((25 - b) / a).toFixed(2)}`,
    ...makeScaledVariants(
      (k) => `An encoder bijection is f(x) = ${2 * k}x + ${4 * k}. Evaluate the inverse input x = f⁻¹(${14 * k}).`,
      () => 5,
      '',
      (k, ans) => [
        `Set ${2 * k}x + ${4 * k} = ${14 * k}.`,
        `${2 * k}x = ${10 * k} -> x = ${ans}.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c12-2',
    classId: 'class12',
    chapterNo: 2,
    title: 'Inverse Trigonometric Functions',
    world: 'engineering',
    visualKind: 'robotArm',
    learningObjective: 'Solve inverse kinematics θ = arctan(y/x) for robotic arms.',
    realWorldApp: 'Aiming a 2-joint manufacturing arm toward target coordinates (x, y).',
    formulaLabel: 'θ = tan⁻¹(y / x)',
    plotExpr: 'atan(x) * 180 / pi',
    plotXRange: [-4, 4],
    sliderA: { key: 'a', label: 'Reach X', unit: 'm', min: 1, max: 10, step: 0.5, defaultValue: 4 },
    sliderB: { key: 'b', label: 'Target Y', unit: 'm', min: 1, max: 10, step: 0.5, defaultValue: 4 },
    liveMetricLabel: 'Joint Angle θ',
    computeLiveMetric: (a, b) => `${((Math.atan2(b, a) * 180) / Math.PI).toFixed(1)}°`,
    ...makeScaledVariants(
      (k) => `A robotic arm picks an item at equal coordinates x = ${k} m and y = ${k} m. Calculate principal angle θ = tan⁻¹(y/x) in degrees.`,
      () => 45,
      '°',
      (_k, ans) => [
        `Compute ratio y / x = 1.`,
        `Principal value tan⁻¹(1) = ${ans}°.`,
      ],
      [2, 5, 9]
    ),
  }),
  defChapter({
    id: 'c12-3',
    classId: 'class12',
    chapterNo: 3,
    title: 'Matrices',
    world: 'engineering',
    visualKind: 'robotArm',
    learningObjective: 'Compute 2×2 matrix transformations and supply cost products.',
    realWorldApp: 'Rotating CAD toolpaths and multiplying BOM quantity × unit-cost matrices.',
    formulaLabel: '[A][B] = Σ Aᵢₖ Bₖⱼ',
    plotExpr: 'a*cos(x) - b*sin(x)',
    sliderA: { key: 'a', label: 'Scale X', unit: '×', min: 1, max: 6, step: 1, defaultValue: 3 },
    sliderB: { key: 'b', label: 'Scale Y', unit: '×', min: 1, max: 6, step: 1, defaultValue: 2 },
    liveMetricLabel: 'Transformed Point (1,1)',
    computeLiveMetric: (a, b) => `(${a}, ${b})`,
    ...makeScaledVariants(
      (k) => `Multiply row cost [${2 * k}, ${3 * k}] by unit quantity column [4, 5]ᵀ.`,
      (k) => 23 * k,
      '$',
      (k, ans) => [
        `Dot product of row & column: (${2 * k} × 4) + (${3 * k} × 5).`,
        `= ${8 * k} + ${15 * k} = $${ans}.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c12-4',
    classId: 'class12',
    chapterNo: 4,
    title: 'Determinants',
    world: 'city',
    visualKind: 'tower',
    learningObjective: 'Compute polygon survey area ½|det| from GPS coordinates.',
    realWorldApp: 'Surveying triangular Smart City development zones via 3×3 determinants.',
    formulaLabel: 'Area = ½ |x₁(y₂-y₃) + ...|',
    plotExpr: 'a * abs(x) / 4',
    sliderA: { key: 'a', label: 'Base Coord (b)', unit: 'km', min: 2, max: 12, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Apex Coord (h)', unit: 'km', min: 2, max: 12, step: 1, defaultValue: 8 },
    liveMetricLabel: 'Determinant Area',
    computeLiveMetric: (a, b) => `${(0.5 * a * b).toFixed(1)} km²`,
    ...makeScaledVariants(
      (k) => `A triangular city district has vertices (0,0), (${4 * k}, 0), and (2, ${6 * k}) km. Find its area via ½|det|.`,
      (k) => 12 * k * k,
      'km²',
      (k, ans) => [
        `Determinant det = ${4 * k} × ${6 * k} = ${24 * k * k}.`,
        `Area = ½ × ${24 * k * k} = ${ans} km².`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c12-5',
    classId: 'class12',
    chapterNo: 5,
    title: 'Continuity and Differentiability',
    world: 'automotive',
    visualKind: 'parabola',
    learningObjective: 'Match slopes dy/dx at highway curve joins to avoid sudden lateral jerk.',
    realWorldApp: 'Ensuring smooth C¹ velocity & curvature transitions on circuit apexes.',
    formulaLabel: "f'(x⁻) = f'(x⁺)",
    plotExpr: 'a * x^2 * 0.5',
    sliderA: { key: 'a', label: 'Curve Stiffness', unit: '', min: 1, max: 6, step: 0.5, defaultValue: 2 },
    sliderB: { key: 'b', label: 'Join Point (x₀)', unit: 'm', min: 1, max: 6, step: 0.5, defaultValue: 3 },
    liveMetricLabel: "Tangent Slope f'(x₀)",
    computeLiveMetric: (a, b) => `${(a * b).toFixed(2)}`,
    ...makeScaledVariants(
      (k) => `A track entry follows y = ${k}x² and joins a straight ramp y = mx - c smoothly at x = 3 m. Find the required slope m = dy/dx at x = 3.`,
      (k) => 6 * k,
      '',
      (k, ans) => [
        `Differentiate entry curve: dy/dx = ${2 * k}x.`,
        `Match at x = 3: m = ${2 * k}(3) = ${ans}.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c12-6',
    classId: 'class12',
    chapterNo: 6,
    title: 'Application of Derivatives',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: "Set marginal profit P'(x) = 0 to maximize factory net earnings.",
    realWorldApp: 'Finding optimal production batch x for peak business profit.',
    formulaLabel: "P'(x) = 0,  P''(x) < 0",
    plotExpr: 'a*x - x^2',
    plotXRange: [0, 12],
    sliderA: { key: 'a', label: 'Price Param (a)', unit: '$k', min: 6, max: 20, step: 2, defaultValue: 12 },
    sliderB: { key: 'b', label: 'Batch Size (x)', unit: 'units', min: 1, max: 12, step: 1, defaultValue: 6 },
    liveMetricLabel: 'Profit P(x)',
    computeLiveMetric: (a, b) => `$${(a * b - b * b).toFixed(0)}k`,
    ...makeScaledVariants(
      (k) => `Factory profit is P(x) = ${40 * k}x - 2x² ($). Find optimal batch size x where P'(x) = 0.`,
      (k) => 10 * k,
      'units',
      (k, ans) => [
        `Differentiate: P'(x) = ${40 * k} - 4x.`,
        `Set P'(x) = 0 -> 4x = ${40 * k} -> x = ${ans} units.`,
      ],
      [1, 2, 5]
    ),
  }),
  defChapter({
    id: 'c12-7',
    classId: 'class12',
    chapterNo: 7,
    title: 'Integrals',
    world: 'automotive',
    visualKind: 'parabola',
    learningObjective: 'Integrate acceleration/velocity curves ∫v(t)dt to recover total distance.',
    realWorldApp: 'Computing quarter-mile car travel distance from velocity logs.',
    formulaLabel: 's = ∫₀ᵀ v(t) dt',
    plotExpr: 'a * x',
    plotXRange: [0, 8],
    sliderA: { key: 'a', label: 'Accel Slope', unit: 'm/s²', min: 2, max: 12, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Run Time (T)', unit: 's', min: 2, max: 10, step: 1, defaultValue: 5 },
    liveMetricLabel: 'Distance ∫₀ᵀ at dt',
    computeLiveMetric: (a, b) => `${(0.5 * a * b * b).toFixed(1)} m`,
    ...makeScaledVariants(
      (k) => `A car accelerates linearly at v(t) = ${4 * k}t m/s from t = 0 to t = 5 s. Compute distance s = ∫₀⁵ (${4 * k}t) dt.`,
      (k) => 50 * k,
      'm',
      (k, ans) => [
        `Antiderivative of ${4 * k}t is ${2 * k}t².`,
        `Evaluate [ ${2 * k}t² ] from 0 to 5 = ${2 * k}(25) = ${ans} m.`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c12-8',
    classId: 'class12',
    chapterNo: 8,
    title: 'Application of Integrals',
    world: 'city',
    visualKind: 'bridge',
    learningObjective: 'Compute bounded cross-sectional area under parabolic arch bridges.',
    realWorldApp: 'Calculating concrete facade paneling beneath a parabolic Smart City arch.',
    formulaLabel: 'Area = ∫₋ₐᵃ (H - kx²) dx',
    plotExpr: 'max(0, a - 0.5*x^2)',
    plotXRange: [-5, 5],
    sliderA: { key: 'a', label: 'Arch Height (H)', unit: 'm', min: 4, max: 16, step: 1, defaultValue: 8 },
    sliderB: { key: 'b', label: 'Half-Span', unit: 'm', min: 2, max: 8, step: 1, defaultValue: 4 },
    liveMetricLabel: 'Arch Opening Area',
    computeLiveMetric: (a, b) => `${((4 / 3) * a * b).toFixed(1)} m²`,
    ...makeScaledVariants(
      (k) => `A parabolic bridge arch has equation y = ${k}(9 - x²) bounded by y = 0 from x = -3 to 3. Find the area (⅔ · Base · Height).`,
      (k) => 36 * k,
      'm²',
      (k, ans) => [
        `Integrate ∫₋₃³ ${k}(9 - x²) dx = 2${k} [9x - x³/3]₀³.`,
        `= 2${k}(27 - 9) = ${ans} m².`,
      ],
      [1, 2, 3]
    ),
  }),
  defChapter({
    id: 'c12-9',
    classId: 'class12',
    chapterNo: 9,
    title: 'Differential Equations',
    world: 'space',
    visualKind: 'tank',
    learningObjective: 'Solve separable decay/growth differential equations dy/dt = ky.',
    realWorldApp: 'Modeling spacecraft thruster pressure decay over time.',
    formulaLabel: 'y(t) = y₀ · e^(kt)',
    plotExpr: 'a * exp(-0.3 * max(0, x))',
    plotXRange: [0, 8],
    sliderA: { key: 'a', label: 'Initial Pressure', unit: 'bar', min: 50, max: 300, step: 10, defaultValue: 160 },
    sliderB: { key: 'b', label: 'Half-Lives (n)', unit: '', min: 1, max: 4, step: 1, defaultValue: 2 },
    liveMetricLabel: 'Remaining Pressure',
    computeLiveMetric: (a, b) => `${(a / Math.pow(2, b)).toFixed(1)} bar`,
    ...makeScaledVariants(
      (k) => `Thruster tank pressure decays via dP/dt = -kP, halving every 10 s. Starting at P₀ = ${80 * k} bar, find P after 20 s.`,
      (k) => 20 * k,
      'bar',
      (k, ans) => [
        `20 seconds equals 2 half-lives.`,
        `P(20) = ${80 * k} × (½)² = ${ans} bar.`,
      ],
      [1, 3, 5]
    ),
  }),
  defChapter({
    id: 'c12-10',
    classId: 'class12',
    chapterNo: 10,
    title: 'Vector Algebra',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Calculate 3D resultant vector magnitude, dot product work, and cross torque.',
    realWorldApp: 'Combining dual spacecraft vernier thrusters in 3D deep-space navigation.',
    formulaLabel: 'F·d = Fₓdₓ + Fᵧdᵧ + F_zd_z',
    plotExpr: 'a * cos(x)',
    sliderA: { key: 'a', label: 'Force Fₓ', unit: 'N', min: 2, max: 20, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Force Fᵧ', unit: 'N', min: 2, max: 20, step: 1, defaultValue: 8 },
    liveMetricLabel: 'Resultant |F|',
    computeLiveMetric: (a, b) => `${Math.hypot(a, b).toFixed(2)} N`,
    ...makeScaledVariants(
      (k) => `A spacecraft thruster applies F = ${3 * k}i + ${4 * k}j + 0k N over displacement d = 2i + 5j + 0k m. Compute dot-product work W = F·d.`,
      (k) => 26 * k,
      'J',
      (k, ans) => [
        `Dot product W = (${3 * k} × 2) + (${4 * k} × 5) + 0.`,
        `W = ${6 * k} + ${20 * k} = ${ans} J.`,
      ],
      [1, 2, 4]
    ),
  }),
  defChapter({
    id: 'c12-11',
    classId: 'class12',
    chapterNo: 11,
    title: 'Three Dimensional Geometry',
    world: 'space',
    visualKind: 'orbital',
    learningObjective: 'Use direction cosines (l, m, n) and shortest line distances in 3D space.',
    realWorldApp: 'Verifying laser communications alignment l² + m² + n² = 1.',
    formulaLabel: 'l² + m² + n² = 1',
    plotExpr: 'sqrt(max(0, 1 - (x/2)^2))',
    sliderA: { key: 'a', label: 'Vector X', unit: '', min: 1, max: 12, step: 1, defaultValue: 2 },
    sliderB: { key: 'b', label: 'Vector Y', unit: '', min: 1, max: 12, step: 1, defaultValue: 3 },
    liveMetricLabel: 'Dir Cosine l (z=6)',
    computeLiveMetric: (a, b) => `${(a / Math.sqrt(a * a + b * b + 36)).toFixed(3)}`,
    ...makeScaledVariants(
      (k) => `A satellite dish points along direction ratios ⟨${2 * k}, ${3 * k}, ${6 * k}⟩. Compute the z direction cosine n = c / √(a²+b²+c²).`,
      () => Number((6 / 7).toFixed(2)),
      '',
      (k, ans) => [
        `Magnitude = √((${2 * k})² + (${3 * k})² + (${6 * k})²) = ${7 * k}.`,
        `n = ${6 * k} / ${7 * k} = 6/7 ≈ ${ans}.`,
      ],
      [1, 2, 3],
      0.02
    ),
  }),
  defChapter({
    id: 'c12-12',
    classId: 'class12',
    chapterNo: 12,
    title: 'Linear Programming',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: 'Maximize Z = ax + by at corner points of feasible constraint polygons.',
    realWorldApp: 'Scheduling two mall factory product lines for maximum daily profit.',
    formulaLabel: 'Max Z = c₁x + c₂y at corners',
    plotExpr: 'max(0, a - x)',
    plotXRange: [0, 10],
    sliderA: { key: 'a', label: 'Units A (x)', unit: '', min: 0, max: 10, step: 1, defaultValue: 4 },
    sliderB: { key: 'b', label: 'Units B (y)', unit: '', min: 0, max: 10, step: 1, defaultValue: 5 },
    liveMetricLabel: 'Objective Z = 50x+80y',
    computeLiveMetric: (a, b) => `$${50 * a + 80 * b}`,
    ...makeScaledVariants(
      (k) => `Corner points of a factory feasible region are (0,0), (${4 * k}, 0), and (${2 * k}, ${3 * k}). Maximize objective Z = 50x + 80y.`,
      (k) => 340 * k,
      '$',
      (k, ans) => [
        `Test (${4 * k}, 0): Z = ${200 * k}. Test (${2 * k}, ${3 * k}): Z = 50(${2 * k}) + 80(${3 * k}) = ${ans}.`,
        `Maximum Z = $${ans} at (${2 * k}, ${3 * k}).`,
      ],
      [1, 2, 5]
    ),
  }),
  defChapter({
    id: 'c12-13',
    classId: 'class12',
    chapterNo: 13,
    title: 'Probability',
    world: 'business',
    visualKind: 'financeBars',
    learningObjective: "Compute conditional probability and Bayes' Theorem posterior odds.",
    realWorldApp: 'Tracing defective microchips back to Plant A vs Plant B.',
    formulaLabel: 'P(A|E) = P(A)P(E|A) / P(E)',
    plotExpr: 'a / (a + b)',
    sliderA: { key: 'a', label: 'Plant A Defects', unit: '', min: 1, max: 20, step: 1, defaultValue: 6 },
    sliderB: { key: 'b', label: 'Plant B Defects', unit: '', min: 1, max: 20, step: 1, defaultValue: 4 },
    liveMetricLabel: "Bayes P(A|Defect)",
    computeLiveMetric: (a, b) => `${((a / (a + b)) * 100).toFixed(1)}%`,
    ...makeScaledVariants(
      (k) => `Plant A produces ${6 * k} defective units and Plant B produces ${4 * k} defective units in an equally weighted test batch. Find P(Plant A | Defective).`,
      () => 0.6,
      '',
      (k, ans) => [
        `Total defective pool = ${6 * k} + ${4 * k} = ${10 * k}.`,
        `P(Plant A | Defective) = ${6 * k} / ${10 * k} = ${ans}.`,
      ],
      [1, 2, 4],
      0.02
    ),
  }),
];

export function getChaptersByClass(classId: CbseClassId): CbseChapterSpec[] {
  return CBSE_CHAPTERS.filter((c) => c.classId === classId);
}

export function gradeChapterMission(
  variant: MissionVariant,
  rawInput: string | number
): boolean {
  const num = typeof rawInput === 'number' ? rawInput : Number(String(rawInput).trim());
  if (!Number.isFinite(num)) return false;
  return Math.abs(num - variant.answer) <= variant.tolerance;
}
