import { CBSE_CHAPTERS, CbseClassId } from './cbseCurriculum';

export type LandmarkCategory =
  | 'Residential Building'
  | 'Skyscraper'
  | 'Shopping Mall'
  | 'School / University'
  | 'Hospital'
  | 'Road & Highway'
  | 'Bridge & Flyover'
  | 'Roundabout'
  | 'Tunnel'
  | 'Railway Crossing'
  | 'Park & Stadium'
  | 'Airport'
  | 'Factory & Industry'
  | 'Parking Area'
  | 'Construction Site'
  | 'Water Structure';

export type GeometryOverlayKind =
  | 'circle'
  | 'truss'
  | 'cuboid'
  | 'cylinder'
  | 'lines'
  | 'curve'
  | 'axes';

export type LandmarkSimKind =
  | 'roundabout'
  | 'heightTrig'
  | 'roadSlope'
  | 'trussTriangle'
  | 'curveRadius'
  | 'cuboidVolume'
  | 'twoPointDist';

export interface CbseChapterMapping {
  chapterId: string;
  classId: CbseClassId;
  chapterNo: number;
  chapterTitle: string;
}

export interface CityMathLandmark {
  id: string;
  name: string;
  category: LandmarkCategory;
  overlayKind: GeometryOverlayKind;
  x: number;
  y: number;
  z: number;
  discoverRadiusM: number;
  colorHex: string;
  /** Exact 3D model dimensions in meters matching worldMapBuilder geometry */
  dimensions: {
    widthM?: number;
    heightM?: number;
    depthM?: number;
    radiusM?: number;
    innerRadiusM?: number;
    lengthM?: number;
    spanM?: number;
  };
  dimensionSummary: string;
  geometryShapes: string[];
  cbseRefs: CbseChapterMapping[];
  conceptTitle: string;
  simpleSummary: string;
  formulaTitle: string;
  formulaExpression: string;
  stepByStepExample: string[];
  practicalUses: string[];
  simKind: LandmarkSimKind;
  simParamALabel: string;
  simParamAUnit: string;
  simParamAMin: number;
  simParamAMax: number;
  simParamAStep: number;
  simParamADefault: number;
  simParamBLabel: string;
  simParamBUnit: string;
  simParamBMin: number;
  simParamBMax: number;
  simParamBStep: number;
  simParamBDefault: number;
  challengePrompt: string;
  challengeChoices: { label: string; value: number }[];
  challengeAnswer: number;
  challengeTolerance: number;
  rewardXp: number;
  badgeName: string;
}

export interface CityDiscoveryMission {
  id: string;
  title: string;
  simpleGoal: string;
  rewardXp: number;
  badgeName: string;
  targetCount: number;
  matcher: (discoveredIds: string[], solvedIds: string[]) => number;
}

function mapChapter(chapterId: string): CbseChapterMapping {
  const ch = CBSE_CHAPTERS.find((item) => item.id === chapterId);
  if (!ch) {
    throw new Error(`Invalid CBSE chapter reference: ${chapterId}`);
  }
  return {
    chapterId: ch.id,
    classId: ch.classId,
    chapterNo: ch.chapterNo,
    chapterTitle: ch.title,
  };
}

export const CITY_MATH_LANDMARKS: CityMathLandmark[] = [
  {
    id: 'lm-roundabout',
    name: 'Central Circle Roundabout',
    category: 'Roundabout',
    overlayKind: 'circle',
    x: 0,
    y: 0,
    z: -56,
    discoverRadiusM: 28,
    colorHex: '#38bdf8',
    dimensions: { radiusM: 18, innerRadiusM: 9, widthM: 36, depthM: 36 },
    dimensionSummary: 'Outer radius 18 m, inner garden radius 9 m, ring width 9 m',
    geometryShapes: ['Concentric Circles', 'Ring Annulus', 'Tangent Lines', 'Circular Arc'],
    cbseRefs: [mapChapter('c9-9'), mapChapter('c10-10'), mapChapter('c10-11')],
    conceptTitle: 'Circles, Ring Area & Tangent Path',
    simpleSummary:
      'Cars turn smoothly around a circle. The size of the circle sets how far you drive in one loop and how much road space is paved.',
    formulaTitle: 'Circumference & Ring Area',
    formulaExpression: 'C = 2πr  |  Ring Area = π(R² − r²)',
    stepByStepExample: [
      'Take outer radius R = 18 m and inner island radius r = 9 m.',
      'Outer loop distance: C = 2 × 3.14 × 18 = 113.04 m.',
      'Paved ring area: π(18² − 9²) = 3.14 × 243 = 763.02 m².',
    ],
    practicalUses: [
      'Sizing roundabouts so buses and trucks turn safely without stopping.',
      'Computing asphalt needed to pave a circular traffic ring.',
    ],
    simKind: 'roundabout',
    simParamALabel: 'Outer Radius (R)',
    simParamAUnit: 'm',
    simParamAMin: 10,
    simParamAMax: 40,
    simParamAStep: 1,
    simParamADefault: 18,
    simParamBLabel: 'Inner Island (r)',
    simParamBUnit: 'm',
    simParamBMin: 4,
    simParamBMax: 24,
    simParamBStep: 1,
    simParamBDefault: 9,
    challengePrompt: 'A roundabout has radius R = 14 m (use π = 22/7). What is one full lap distance C = 2πR?',
    challengeChoices: [
      { label: '44 m', value: 44 },
      { label: '88 m', value: 88 },
      { label: '154 m', value: 154 },
      { label: '616 m', value: 616 },
    ],
    challengeAnswer: 88,
    challengeTolerance: 0.5,
    rewardXp: 120,
    badgeName: 'Circle Navigator',
  },
  {
    id: 'lm-truss-bridge',
    name: 'East Metro Truss Bridge',
    category: 'Bridge & Flyover',
    overlayKind: 'truss',
    x: 62,
    y: 0,
    z: 0,
    discoverRadiusM: 28,
    colorHex: '#f97316',
    dimensions: { spanM: 36, widthM: 18, heightM: 9 },
    dimensionSummary: 'Bridge span 36 m, road deck width 18 m, steel truss height 9 m',
    geometryShapes: ['Congruent Triangles', 'Right-Angle Truss', 'Parallelogram Bays'],
    cbseRefs: [mapChapter('c9-7'), mapChapter('c10-6'), mapChapter('c10-8')],
    conceptTitle: 'Triangles & Truss Strength',
    simpleSummary:
      'Triangles do not bend out of shape when weight pushes down. Engineers lock steel beams into triangles so bridges stay strong.',
    formulaTitle: 'Diagonal Beam & Slope Angle',
    formulaExpression: 'd = √(b² + h²)  |  tan θ = h / b',
    stepByStepExample: [
      'Each half-bay is b = 9 m wide and h = 9 m tall.',
      'Diagonal steel strut: d = √(9² + 9²) = √162 ≈ 12.73 m.',
      'Slope angle: tan θ = 9 / 9 = 1 -> θ = 45°.',
    ],
    practicalUses: [
      'Cutting exact steel beam lengths before bridge assembly.',
      'Sharing heavy truck loads evenly across triangular piers.',
    ],
    simKind: 'trussTriangle',
    simParamALabel: 'Bay Width (b)',
    simParamAUnit: 'm',
    simParamAMin: 4,
    simParamAMax: 20,
    simParamAStep: 1,
    simParamADefault: 9,
    simParamBLabel: 'Truss Height (h)',
    simParamBUnit: 'm',
    simParamBMin: 4,
    simParamBMax: 18,
    simParamBDefault: 9,
    simParamBStep: 1,
    challengePrompt: 'A bridge triangle bay is 12 m wide and 5 m tall. Find the diagonal beam length √(12² + 5²).',
    challengeChoices: [
      { label: '13 m', value: 13 },
      { label: '15 m', value: 15 },
      { label: '17 m', value: 17 },
      { label: '60 m', value: 60 },
    ],
    challengeAnswer: 13,
    challengeTolerance: 0.2,
    rewardXp: 140,
    badgeName: 'Bridge Architect',
  },
  {
    id: 'lm-skyscraper',
    name: 'Skyline Prism Tower',
    category: 'Skyscraper',
    overlayKind: 'cuboid',
    x: -68,
    y: 0,
    z: -68,
    discoverRadiusM: 30,
    colorHex: '#a855f7',
    dimensions: { widthM: 22, heightM: 64, depthM: 22 },
    dimensionSummary: '22 m wide × 64 m tall × 22 m deep cuboid skyscraper',
    geometryShapes: ['Square Prism (Cuboid)', 'Height & Elevation Triangle'],
    cbseRefs: [mapChapter('c10-9'), mapChapter('c10-12'), mapChapter('c12-4')],
    conceptTitle: 'Tower Volume & Height by Trigonometry',
    simpleSummary:
      'You can measure a tall tower from the street without climbing it: measure how far back you stand and the look-up angle.',
    formulaTitle: 'Elevation Height & Volume',
    formulaExpression: 'h = d · tan θ  |  V = w × d × h',
    stepByStepExample: [
      'Tower base is 22 m × 22 m and height is 64 m.',
      'Standing d = 64 m away gives look-up angle θ = 45° because 64 · tan 45° = 64 m.',
      'Building volume V = 22 × 22 × 64 = 30,976 m³.',
    ],
    practicalUses: [
      'Checking crane reach and elevator shaft volume before building.',
      'Measuring tall towers safely from ground level.',
    ],
    simKind: 'heightTrig',
    simParamALabel: 'Street Distance (d)',
    simParamAUnit: 'm',
    simParamAMin: 15,
    simParamAMax: 120,
    simParamAStep: 5,
    simParamADefault: 64,
    simParamBLabel: 'Look-Up Angle (θ)',
    simParamBUnit: '°',
    simParamBMin: 15,
    simParamBMax: 70,
    simParamBStep: 5,
    simParamBDefault: 45,
    challengePrompt: 'You park d = 50 m from a tower and look up at 45° (tan 45° = 1) to see the top. How tall is the tower?',
    challengeChoices: [
      { label: '25 m', value: 25 },
      { label: '50 m', value: 50 },
      { label: '75 m', value: 75 },
      { label: '100 m', value: 100 },
    ],
    challengeAnswer: 50,
    challengeTolerance: 0.5,
    rewardXp: 130,
    badgeName: 'Skyline Surveyor',
  },
  {
    id: 'lm-tunnel',
    name: 'North Mountain Tunnel',
    category: 'Tunnel',
    overlayKind: 'cylinder',
    x: -180,
    y: 0,
    z: -250,
    discoverRadiusM: 34,
    colorHex: '#38bdf8',
    dimensions: { lengthM: 58, widthM: 22, heightM: 9.2 },
    dimensionSummary: 'Tunnel length 58 m, clear interior width 18 m, ceiling height 9.2 m',
    geometryShapes: ['Box Culvert Prism', 'Half-Cylinder Vault'],
    cbseRefs: [mapChapter('c9-11'), mapChapter('c10-12'), mapChapter('c12-8')],
    conceptTitle: 'Tunnel Wall Area & Air Volume',
    simpleSummary:
      'Tunnels act like giant hollow tubes. Engineers calculate the inside wall area for lights and tiles, and the air space inside for fans.',
    formulaTitle: 'Tunnel Surface & Volume',
    formulaExpression: 'Wall Area = 2(h + w/2)·L  |  V = w × h × L',
    stepByStepExample: [
      'Tunnel length L = 58 m, width w = 18 m, height h = 9 m.',
      'Cross-section area A = 18 × 9 = 162 m².',
      'Total air volume V = 162 × 58 = 9,396 m³.',
    ],
    practicalUses: [
      'Counting concrete panels and LED strips along tunnel walls.',
      'Sizing fresh-air fans so smoke clears quickly.',
    ],
    simKind: 'cuboidVolume',
    simParamALabel: 'Width (w)',
    simParamAUnit: 'm',
    simParamAMin: 8,
    simParamAMax: 30,
    simParamAStep: 1,
    simParamADefault: 18,
    simParamBLabel: 'Length (L)',
    simParamBUnit: 'm',
    simParamBMin: 20,
    simParamBMax: 120,
    simParamBStep: 2,
    simParamBDefault: 58,
    challengePrompt: 'A tunnel section is 10 m wide, 6 m tall, and 40 m long. Find its air volume V = w × h × L.',
    challengeChoices: [
      { label: '240 m³', value: 240 },
      { label: '1200 m³', value: 1200 },
      { label: '2400 m³', value: 2400 },
      { label: '4800 m³', value: 4800 },
    ],
    challengeAnswer: 2400,
    challengeTolerance: 1,
    rewardXp: 130,
    badgeName: 'Tunnel Engineer',
  },
  {
    id: 'lm-crossroad-origin',
    name: 'Central Avenue Crossroads',
    category: 'Road & Highway',
    overlayKind: 'axes',
    x: 0,
    y: 0,
    z: 0,
    discoverRadiusM: 24,
    colorHex: '#22d3ee',
    dimensions: { widthM: 22, depthM: 22 },
    dimensionSummary: '22 m wide perpendicular N-S and E-W main highways at (0, 0)',
    geometryShapes: ['Perpendicular 90° Axes', 'Cartesian Origin (0,0)'],
    cbseRefs: [mapChapter('c9-3'), mapChapter('c9-6'), mapChapter('c11-9')],
    conceptTitle: 'Coordinate Map Origin & 90° Roads',
    simpleSummary:
      'Every spot in the city has an (x, z) address from this center crossroad. East-West and North-South highways meet at a right angle (90°).',
    formulaTitle: 'Origin Distance & Right Angle',
    formulaExpression: 'm₁ · m₂ = −1  |  d = √(x² + z²)',
    stepByStepExample: [
      'East-West road runs along z = 0; North-South road runs along x = 0.',
      'They meet at origin O(0, 0) making four 90° corners.',
      'A spot at (30, 40) is √(30² + 40²) = 50 m straight from center.',
    ],
    practicalUses: [
      'GPS navigation and city block street addressing.',
      'Setting safe 90° traffic light corners and sightlines.',
    ],
    simKind: 'twoPointDist',
    simParamALabel: 'East Offset (Δx)',
    simParamAUnit: 'm',
    simParamAMin: 10,
    simParamAMax: 150,
    simParamAStep: 5,
    simParamADefault: 30,
    simParamBLabel: 'North Offset (Δz)',
    simParamBUnit: 'm',
    simParamBMin: 10,
    simParamBMax: 150,
    simParamBStep: 5,
    simParamBDefault: 40,
    challengePrompt: 'A car drives 60 m East and 80 m North from origin (0,0). Find its straight-line distance from center.',
    challengeChoices: [
      { label: '70 m', value: 70 },
      { label: '100 m', value: 100 },
      { label: '140 m', value: 140 },
      { label: '480 m', value: 480 },
    ],
    challengeAnswer: 100,
    challengeTolerance: 0.5,
    rewardXp: 110,
    badgeName: 'Grid Pathfinder',
  },
  {
    id: 'lm-railway',
    name: 'North Express Railway Crossing',
    category: 'Railway Crossing',
    overlayKind: 'lines',
    x: 0,
    y: 0,
    z: -110,
    discoverRadiusM: 28,
    colorHex: '#f59e0b',
    dimensions: { widthM: 14, lengthM: 160 },
    dimensionSummary: 'Two parallel steel rails 2.4 m apart crossed by 14 m wide North Avenue',
    geometryShapes: ['Parallel Lines', 'Transversal Cross-Road', '90° Rail Crossing'],
    cbseRefs: [mapChapter('c9-5'), mapChapter('c9-6'), mapChapter('c11-9')],
    conceptTitle: 'Parallel Rails & Transversal Angles',
    simpleSummary:
      'Train rails must stay the exact same distance apart forever so wheels never slip off. Crossing a road forms matching angles.',
    formulaTitle: 'Parallel Lines & Co-Interior Sum',
    formulaExpression: 'Track Gauge = constant  |  ∠1 + ∠2 = 180°',
    stepByStepExample: [
      'Rail 1 and Rail 2 never meet (parallel lines, distance = 2.4 m).',
      'North Avenue crosses both rails making corresponding 90° angles.',
      'If a diagonal ramp cuts rails at 60°, the inside partner angle is 180° − 60° = 120°.',
    ],
    practicalUses: [
      'Keeping train wheels centered on parallel tracks.',
      'Timing crossing gates safely using road width and speed.',
    ],
    simKind: 'roadSlope',
    simParamALabel: 'Ramp Rise',
    simParamAUnit: 'm',
    simParamAMin: 1,
    simParamAMax: 15,
    simParamAStep: 1,
    simParamADefault: 4,
    simParamBLabel: 'Approach Run',
    simParamBUnit: 'm',
    simParamBMin: 10,
    simParamBMax: 80,
    simParamBStep: 5,
    simParamBDefault: 40,
    challengePrompt: 'A road crosses parallel train tracks making one interior angle of 65°. What is the matching co-interior angle (180° − 65°)?',
    challengeChoices: [
      { label: '25°', value: 25 },
      { label: '65°', value: 65 },
      { label: '115°', value: 115 },
      { label: '130°', value: 130 },
    ],
    challengeAnswer: 115,
    challengeTolerance: 0.5,
    rewardXp: 120,
    badgeName: 'Rail Geometrician',
  },
  {
    id: 'lm-stadium',
    name: 'Metro Sports Stadium',
    category: 'Park & Stadium',
    overlayKind: 'circle',
    x: -156,
    y: 0,
    z: 154,
    discoverRadiusM: 38,
    colorHex: '#22c55e',
    dimensions: { radiusM: 34, innerRadiusM: 22, heightM: 12 },
    dimensionSummary: 'Outer stand radius 34 m, grass pitch radius 22 m, bowl height 12 m',
    geometryShapes: ['Circular Track Ring', 'Sectors & Arcs', 'Concentric Bowl'],
    cbseRefs: [mapChapter('c9-9'), mapChapter('c10-11'), mapChapter('c9-12')],
    conceptTitle: 'Circle Sectors & Running Track',
    simpleSummary:
      'A stadium is a giant circle divided into fan-shaped seating slices (sectors). Bigger radius seats hold more fans.',
    formulaTitle: 'Sector Area & Track Length',
    formulaExpression: 'Sector = (θ/360)πr²  |  Lap = 2πr',
    stepByStepExample: [
      'Pitch radius r = 22 m -> field area = 3.14 × 22² = 1,519.8 m².',
      'A 90° corner seating fan is 90/360 = 1/4 of the whole ring.',
      'Outer ring lap at R = 34 m is 2 × 3.14 × 34 = 213.5 m.',
    ],
    practicalUses: [
      'Counting seats per fan-shaped stadium section.',
      'Marking fair lane lines around running tracks.',
    ],
    simKind: 'roundabout',
    simParamALabel: 'Outer Ring (R)',
    simParamAUnit: 'm',
    simParamAMin: 20,
    simParamAMax: 60,
    simParamAStep: 2,
    simParamADefault: 34,
    simParamBLabel: 'Inner Field (r)',
    simParamBUnit: 'm',
    simParamBMin: 10,
    simParamBMax: 40,
    simParamBDefault: 22,
    simParamBStep: 2,
    challengePrompt: 'A stadium seating section covers 90° of a circle of radius 20 m (use π = 3.14). Find sector area = (90/360) × π × 20².',
    challengeChoices: [
      { label: '157 m²', value: 157 },
      { label: '314 m²', value: 314 },
      { label: '628 m²', value: 628 },
      { label: '1256 m²', value: 1256 },
    ],
    challengeAnswer: 314,
    challengeTolerance: 1,
    rewardXp: 140,
    badgeName: 'Arena Measurer',
  },
  {
    id: 'lm-circuit-curve',
    name: 'East Circuit Banking Curve',
    category: 'Road & Highway',
    overlayKind: 'curve',
    x: 165,
    y: 0,
    z: 0,
    discoverRadiusM: 42,
    colorHex: '#f97316',
    dimensions: { radiusM: 65, innerRadiusM: 56, widthM: 18 },
    dimensionSummary: 'Mean racing curve radius 65 m, track width 18 m, full 360° loop',
    geometryShapes: ['Curvature Circle', 'Tangent Velocity Vector', 'Smooth C¹ Arc'],
    cbseRefs: [mapChapter('c11-12'), mapChapter('c12-5'), mapChapter('c12-10')],
    conceptTitle: 'Curved Path, Tangents & Safe Turn Speed',
    simpleSummary:
      'On a curved road, wider turns (larger radius R) let your car go faster safely because sideways push drops as R grows.',
    formulaTitle: 'Arc Length & Curvature',
    formulaExpression: 'κ = 1 / R  |  a_turn = v² / R',
    stepByStepExample: [
      'Track curve center radius R = 65 m, so curvature κ = 1/65 ≈ 0.0154 m⁻¹.',
      'Half-lap arc (180° = π rad) has length s = R·θ = 65 × 3.14 ≈ 204.1 m.',
      'At v = 26 m/s (94 km/h), sideways push is 26² / 65 = 10.4 m/s².',
    ],
    practicalUses: [
      'Setting highway curve speed limit signs.',
      'Joining straight roads into curves without sudden steering jerks.',
    ],
    simKind: 'curveRadius',
    simParamALabel: 'Curve Radius (R)',
    simParamAUnit: 'm',
    simParamAMin: 20,
    simParamAMax: 120,
    simParamAStep: 5,
    simParamADefault: 65,
    simParamBLabel: 'Car Speed (v)',
    simParamBUnit: 'km/h',
    simParamBMin: 30,
    simParamBMax: 220,
    simParamBStep: 10,
    simParamBDefault: 90,
    challengePrompt: 'A curved road has radius R = 50 m. At speed v = 20 m/s, what is the sideways turn acceleration a = v² / R?',
    challengeChoices: [
      { label: '4 m/s²', value: 4 },
      { label: '8 m/s²', value: 8 },
      { label: '12 m/s²', value: 12 },
      { label: '20 m/s²', value: 20 },
    ],
    challengeAnswer: 8,
    challengeTolerance: 0.2,
    rewardXp: 150,
    badgeName: 'Apex Master',
  },
  {
    id: 'lm-mall',
    name: 'Metro Shopping Mall',
    category: 'Shopping Mall',
    overlayKind: 'cuboid',
    x: 68,
    y: 0,
    z: -68,
    discoverRadiusM: 32,
    colorHex: '#10b981',
    dimensions: { widthM: 30, heightM: 18, depthM: 24 },
    dimensionSummary: '30 m wide × 18 m tall × 24 m deep 3-floor mall block',
    geometryShapes: ['Rectangular Prism', 'Floor Area Grid', 'Cylindrical Atrium'],
    cbseRefs: [mapChapter('c10-12'), mapChapter('c10-13'), mapChapter('c12-6')],
    conceptTitle: 'Mall Floor Space, Volume & Crowd Mean',
    simpleSummary:
      'Malls use box geometry to fit shops, walkways, and air conditioning, plus simple averages to plan parking for shoppers.',
    formulaTitle: 'Floor Area & Volume',
    formulaExpression: 'A_floor = w × d  |  V = w × d × h',
    stepByStepExample: [
      'Ground footprint: 30 m × 24 m = 720 m² per floor.',
      'Across 3 floors: 3 × 720 = 2,160 m² total shop & walkway area.',
      'Total indoor volume: 720 × 18 = 12,960 m³.',
    ],
    practicalUses: [
      'Dividing floor area fairly between stores and walking paths.',
      'Planning mall parking lots from hourly visitor averages.',
    ],
    simKind: 'cuboidVolume',
    simParamALabel: 'Mall Width (w)',
    simParamAUnit: 'm',
    simParamAMin: 14,
    simParamAMax: 50,
    simParamAStep: 2,
    simParamADefault: 30,
    simParamBLabel: 'Mall Depth (d)',
    simParamBUnit: 'm',
    simParamBMin: 14,
    simParamBMax: 45,
    simParamBDefault: 24,
    simParamBStep: 2,
    challengePrompt: 'A shopping mall floor is 30 m wide and 20 m deep. How many square meters is 1 floor?',
    challengeChoices: [
      { label: '50 m²', value: 50 },
      { label: '100 m²', value: 100 },
      { label: '600 m²', value: 600 },
      { label: '1200 m²', value: 1200 },
    ],
    challengeAnswer: 600,
    challengeTolerance: 1,
    rewardXp: 110,
    badgeName: 'Mall Planner',
  },
  {
    id: 'lm-university',
    name: 'MathVerse School & University',
    category: 'School / University',
    overlayKind: 'truss',
    x: -146,
    y: 0,
    z: -48,
    discoverRadiusM: 32,
    colorHex: '#a855f7',
    dimensions: { widthM: 32, heightM: 14, depthM: 22 },
    dimensionSummary: '32 m wide campus hall with 14 m clock dome and triangular courtyard',
    geometryShapes: ['Symmetrical Wings', 'Triangular Courtyard', 'Clock Dome'],
    cbseRefs: [mapChapter('c9-8'), mapChapter('c9-10'), mapChapter('c10-14')],
    conceptTitle: 'Campus Symmetry & Midpoint Paths',
    simpleSummary:
      'Schools and universities use balanced wing widths and midpoint shortcuts across courtyards so students walk less between classes.',
    formulaTitle: 'Midpoint Shortcut & Plot Area',
    formulaExpression: 'Shortcut = ½ · Base  |  s = (a+b+c)/2',
    stepByStepExample: [
      'A triangular campus lawn has base 32 m.',
      'A path joining the midpoints of two sides has length ½ × 32 = 16 m.',
      'If side wings are mirror images, total width stays balanced.',
    ],
    practicalUses: [
      'Laying out shortest walkways across school yards.',
      'Scheduling classrooms using counts and probability.',
    ],
    simKind: 'trussTriangle',
    simParamALabel: 'Courtyard Span',
    simParamAUnit: 'm',
    simParamAMin: 10,
    simParamAMax: 50,
    simParamAStep: 2,
    simParamADefault: 32,
    simParamBLabel: 'Clock Height',
    simParamBUnit: 'm',
    simParamBMin: 6,
    simParamBMax: 24,
    simParamBStep: 1,
    simParamBDefault: 14,
    challengePrompt: 'A triangular school lawn has base 28 m. A walkway joins the midpoints of the other two sides. How long is the walkway?',
    challengeChoices: [
      { label: '7 m', value: 7 },
      { label: '14 m', value: 14 },
      { label: '28 m', value: 28 },
      { label: '56 m', value: 56 },
    ],
    challengeAnswer: 14,
    challengeTolerance: 0.2,
    rewardXp: 120,
    badgeName: 'Campus Scholar',
  },
  {
    id: 'lm-hospital',
    name: 'City General Hospital',
    category: 'Hospital',
    overlayKind: 'axes',
    x: 146,
    y: 0,
    z: 86,
    discoverRadiusM: 32,
    colorHex: '#ef4444',
    dimensions: { widthM: 28, heightM: 20, depthM: 22 },
    dimensionSummary: '28 m × 20 m × 22 m hospital block with rooftop circular helipad (r = 7 m)',
    geometryShapes: ['Cuboid Main Block', 'Perpendicular Cross Sign', 'Circular Helipad'],
    cbseRefs: [mapChapter('c10-7'), mapChapter('c10-12'), mapChapter('c11-11')],
    conceptTitle: 'Shortest Ambulance Route & Helipad Circle',
    simpleSummary:
      'Hospitals sit on easy-to-reach cross-streets. Coordinate distance shows how fast an ambulance or helicopter can arrive.',
    formulaTitle: 'Straight Rescue Distance',
    formulaExpression: 'd = √((x₂ − x₁)² + (z₂ − z₁)²)',
    stepByStepExample: [
      'Hospital helipad sits at (110, 62) with height 20 m.',
      'Helipad circle has radius r = 7 m -> landing area = (22/7) × 7² = 154 m².',
      'Direct air route from (50, -18) is √(60² + 80²) = 100 m.',
    ],
    practicalUses: [
      'Finding the closest hospital for emergency ambulances.',
      'Making sure rooftop helipad circles fit rescue helicopters.',
    ],
    simKind: 'twoPointDist',
    simParamALabel: 'East Gap (Δx)',
    simParamAUnit: 'm',
    simParamAMin: 10,
    simParamAMax: 200,
    simParamAStep: 10,
    simParamADefault: 60,
    simParamBLabel: 'South Gap (Δz)',
    simParamBUnit: 'm',
    simParamBMin: 10,
    simParamBMax: 200,
    simParamBStep: 10,
    simParamBDefault: 80,
    challengePrompt: 'A rescue helicopter pad is a circle of radius r = 7 m (use π = 22/7). Find its landing area πr².',
    challengeChoices: [
      { label: '44 m²', value: 44 },
      { label: '77 m²', value: 77 },
      { label: '154 m²', value: 154 },
      { label: '308 m²', value: 308 },
    ],
    challengeAnswer: 154,
    challengeTolerance: 0.5,
    rewardXp: 130,
    badgeName: 'Rescue Router',
  },
  {
    id: 'lm-airport',
    name: 'South-East International Airport',
    category: 'Airport',
    overlayKind: 'lines',
    x: 180,
    y: 0,
    z: 180,
    discoverRadiusM: 46,
    colorHex: '#38bdf8',
    dimensions: { lengthM: 110, widthM: 22, heightM: 26 },
    dimensionSummary: '110 m runway strip, 26 m radar control tower, curved arch hangar',
    geometryShapes: ['Straight Runway Vector', 'Glide-Slope Right Triangle', 'Cone Tower'],
    cbseRefs: [mapChapter('c10-8'), mapChapter('c11-11'), mapChapter('c12-10')],
    conceptTitle: 'Runway Slope Angle & Takeoff Vectors',
    simpleSummary:
      'Airplanes climb along a steady triangle slope from the runway. Control towers use 3D distance and vectors to keep every plane clear.',
    formulaTitle: 'Climb Height & Glide Angle',
    formulaExpression: 'Height = RunwayDist · tan θ  |  |v| = √(vₓ² + vᵧ²)',
    stepByStepExample: [
      'A plane flies 100 m along the runway and climbs at angle θ = 15°.',
      'Vertical climb height ≈ 100 × tan 15° ≈ 26.8 m.',
      'Forward speed 80 m/s and climb 15 m/s give airspeed √(80²+15²) = 81.4 m/s.',
    ],
    practicalUses: [
      'Calculating safe plane climb clearance over city towers.',
      'Adjusting flight paths for crosswinds using vector addition.',
    ],
    simKind: 'roadSlope',
    simParamALabel: 'Climb Height',
    simParamAUnit: 'm',
    simParamAMin: 5,
    simParamAMax: 60,
    simParamAStep: 5,
    simParamADefault: 20,
    simParamBLabel: 'Ground Run',
    simParamBUnit: 'm',
    simParamBMin: 40,
    simParamBMax: 200,
    simParamBStep: 10,
    simParamBDefault: 120,
    challengePrompt: 'A jet climbs along a 200 m path inclined at 30° (sin 30° = 0.5). How high is it above the ground?',
    challengeChoices: [
      { label: '50 m', value: 50 },
      { label: '100 m', value: 100 },
      { label: '150 m', value: 150 },
      { label: '173 m', value: 173 },
    ],
    challengeAnswer: 100,
    challengeTolerance: 0.5,
    rewardXp: 150,
    badgeName: 'Flight Mathematician',
  },
  {
    id: 'lm-factory',
    name: 'Industrial Automation Plant',
    category: 'Factory & Industry',
    overlayKind: 'cylinder',
    x: -185,
    y: 0,
    z: 185,
    discoverRadiusM: 38,
    colorHex: '#f59e0b',
    dimensions: { widthM: 36, heightM: 14, depthM: 26, radiusM: 3.5 },
    dimensionSummary: '36 m × 26 m factory hall with 3.5 m radius cylindrical silos',
    geometryShapes: ['Cylindrical Storage Silos', 'Sawtooth Roof Triangles', 'Cuboid Hall'],
    cbseRefs: [mapChapter('c10-5'), mapChapter('c10-12'), mapChapter('c12-12')],
    conceptTitle: 'Cylindrical Tank Volume & Production Output',
    simpleSummary:
      'Factories store liquids in cylindrical silos and use step-by-step patterns and linear limits to build as many products as possible.',
    formulaTitle: 'Cylinder Silo Volume',
    formulaExpression: 'V = π · r² · h',
    stepByStepExample: [
      'A silo has radius r = 3 m and height h = 14 m.',
      'Base circle area = 3.14 × 3² = 28.26 m².',
      'Tank capacity V = 28.26 × 14 = 395.64 m³.',
    ],
    practicalUses: [
      'Measuring how many liters fit inside cylindrical storage tanks.',
      'Planning daily production targets for maximum profit.',
    ],
    simKind: 'cuboidVolume',
    simParamALabel: 'Hall Width',
    simParamAUnit: 'm',
    simParamAMin: 12,
    simParamAMax: 60,
    simParamAStep: 2,
    simParamADefault: 36,
    simParamBLabel: 'Hall Depth',
    simParamBUnit: 'm',
    simParamBMin: 12,
    simParamBMax: 50,
    simParamBStep: 2,
    simParamBDefault: 26,
    challengePrompt: 'A cylindrical factory tank has radius r = 2 m and height h = 10 m (use π = 3.14). Find its volume V = πr²h.',
    challengeChoices: [
      { label: '62.8 m³', value: 62.8 },
      { label: '125.6 m³', value: 125.6 },
      { label: '251.2 m³', value: 251.2 },
      { label: '314 m³', value: 314 },
    ],
    challengeAnswer: 125.6,
    challengeTolerance: 0.5,
    rewardXp: 140,
    badgeName: 'Plant Optimizer',
  },
  {
    id: 'lm-residential',
    name: 'Lakeside Residential Block',
    category: 'Residential Building',
    overlayKind: 'cuboid',
    x: -68,
    y: 0,
    z: 68,
    discoverRadiusM: 30,
    colorHex: '#60a5fa',
    dimensions: { widthM: 24, heightM: 22, depthM: 20 },
    dimensionSummary: '24 m × 22 m × 20 m twin apartment complex with pitched roof',
    geometryShapes: ['Cuboid Apartments', 'Triangular Roof Prism'],
    cbseRefs: [mapChapter('c9-11'), mapChapter('c10-2'), mapChapter('c10-12')],
    conceptTitle: 'Home Floor Space & Roof Slope',
    simpleSummary:
      'Apartment buildings stack identical rectangular rooms upward to save ground space while triangular roofs shed rain quickly.',
    formulaTitle: 'Apartment Room Area & Volume',
    formulaExpression: 'Total Area = Floors × w × d',
    stepByStepExample: [
      'Each floor is 24 m × 20 m = 480 m².',
      'Over 6 floors, total apartment space = 6 × 480 = 2,880 m².',
      'Sloped triangular roof lets rainwater drain smoothly.',
    ],
    practicalUses: [
      'Estimating paint and flooring tiles for apartments.',
      'Comparing multi-floor housing capacity per city block.',
    ],
    simKind: 'cuboidVolume',
    simParamALabel: 'Block Width',
    simParamAUnit: 'm',
    simParamAMin: 10,
    simParamAMax: 40,
    simParamAStep: 2,
    simParamADefault: 24,
    simParamBLabel: 'Block Depth',
    simParamBUnit: 'm',
    simParamBMin: 10,
    simParamBMax: 40,
    simParamBStep: 2,
    simParamBDefault: 20,
    challengePrompt: 'A 5-floor apartment building has 200 m² on each floor. What is its total floor area across all 5 floors?',
    challengeChoices: [
      { label: '500 m²', value: 500 },
      { label: '800 m²', value: 800 },
      { label: '1000 m²', value: 1000 },
      { label: '2000 m²', value: 2000 },
    ],
    challengeAnswer: 1000,
    challengeTolerance: 1,
    rewardXp: 110,
    badgeName: 'Housing Designer',
  },
  {
    id: 'lm-park',
    name: 'Central Fountain Park',
    category: 'Park & Stadium',
    overlayKind: 'circle',
    x: 56,
    y: 0,
    z: 62,
    discoverRadiusM: 28,
    colorHex: '#22c55e',
    dimensions: { radiusM: 12, widthM: 34, depthM: 34 },
    dimensionSummary: '34 m × 34 m green square plaza with central r = 12 m circular fountain',
    geometryShapes: ['Circle inside Square', 'Diagonal Walkways'],
    cbseRefs: [mapChapter('c9-10'), mapChapter('c10-11'), mapChapter('c12-7')],
    conceptTitle: 'Circle Inside Square & Grass Area',
    simpleSummary:
      'Parks combine neat geometric paths with circular fountains. Subtracting the fountain area from the square tells you how much grass to plant.',
    formulaTitle: 'Remaining Grass Area',
    formulaExpression: 'A_grass = s² − πr²',
    stepByStepExample: [
      'Square park area = 34 × 34 = 1,156 m².',
      'Fountain circle area (r = 12 m) = 3.14 × 144 = 452.16 m².',
      'Green lawn area = 1,156 − 452.16 = 703.84 m².',
    ],
    practicalUses: [
      'Ordering exact grass turf or paving stones for city parks.',
      'Placing park benches evenly around circular paths.',
    ],
    simKind: 'roundabout',
    simParamALabel: 'Outer Walk (R)',
    simParamAUnit: 'm',
    simParamAMin: 10,
    simParamAMax: 30,
    simParamAStep: 1,
    simParamADefault: 17,
    simParamBLabel: 'Fountain (r)',
    simParamBUnit: 'm',
    simParamBMin: 4,
    simParamBMax: 15,
    simParamBStep: 1,
    simParamBDefault: 12,
    challengePrompt: 'A square park is 20 m × 20 m with a circular pond of area 100 m². How much grass area remains?',
    challengeChoices: [
      { label: '100 m²', value: 100 },
      { label: '200 m²', value: 200 },
      { label: '300 m²', value: 300 },
      { label: '400 m²', value: 400 },
    ],
    challengeAnswer: 300,
    challengeTolerance: 1,
    rewardXp: 110,
    badgeName: 'Park Landscape Pro',
  },
  {
    id: 'lm-parking',
    name: 'Multi-Bay Parking Lot',
    category: 'Parking Area',
    overlayKind: 'lines',
    x: -44,
    y: 0,
    z: 24,
    discoverRadiusM: 26,
    colorHex: '#38bdf8',
    dimensions: { widthM: 28, depthM: 20 },
    dimensionSummary: '28 m × 20 m striped grid with 8 parallel parking bays',
    geometryShapes: ['Parallel Parking Lines', 'Congruent Rectangles', 'Grid Translation'],
    cbseRefs: [mapChapter('c9-4'), mapChapter('c9-6'), mapChapter('c11-5')],
    conceptTitle: 'Parallel Parking Grid & Capacity',
    simpleSummary:
      'Parking lots use repeated parallel stripes of the same width so every driver gets an equal space without wasting room.',
    formulaTitle: 'Bay Count & Total Lot Area',
    formulaExpression: 'Cars = Floor(LotWidth / BayWidth)',
    stepByStepExample: [
      'Each parking bay is 3.5 m wide and 5 m long = 17.5 m².',
      'Along a 28 m strip, 28 / 3.5 = 8 parallel cars fit neatly.',
      'Two facing rows give 16 parking spaces with a center lane.',
    ],
    practicalUses: [
      'Maximizing the number of cars that fit in a city lot.',
      'Designing safe 60° angled pull-in parking bays.',
    ],
    simKind: 'cuboidVolume',
    simParamALabel: 'Lot Width',
    simParamAUnit: 'm',
    simParamAMin: 14,
    simParamAMax: 56,
    simParamAStep: 3.5,
    simParamADefault: 28,
    simParamBLabel: 'Lot Depth',
    simParamBUnit: 'm',
    simParamBMin: 10,
    simParamBMax: 40,
    simParamBStep: 2,
    simParamBDefault: 20,
    challengePrompt: 'A parking row is 24 m long. If each car bay is 3 m wide, how many cars fit side-by-side?',
    challengeChoices: [
      { label: '6 cars', value: 6 },
      { label: '8 cars', value: 8 },
      { label: '10 cars', value: 10 },
      { label: '12 cars', value: 12 },
    ],
    challengeAnswer: 8,
    challengeTolerance: 0.1,
    rewardXp: 100,
    badgeName: 'Parking Strategist',
  },
  {
    id: 'lm-construction',
    name: 'West Tower Construction Crane',
    category: 'Construction Site',
    overlayKind: 'truss',
    x: -146,
    y: 0,
    z: -152,
    discoverRadiusM: 32,
    colorHex: '#fb923c',
    dimensions: { heightM: 38, lengthM: 28, widthM: 18 },
    dimensionSummary: '38 m crane mast with 28 m horizontal jib and cable triangle',
    geometryShapes: ['Tower Mast', 'Cable Right Triangle', 'Counterweight Lever'],
    cbseRefs: [mapChapter('c9-7'), mapChapter('c10-9'), mapChapter('c12-2')],
    conceptTitle: 'Crane Triangle Boom & Reach Angle',
    simpleSummary:
      'Tower cranes hang heavy steel from a giant triangle of cables. Changing the cable height changes the angle and reach distance.',
    formulaTitle: 'Boom Reach & Cable Length',
    formulaExpression: 'Cable = √(Jib² + MastTop²)  |  tan θ = MastTop / Jib',
    stepByStepExample: [
      'Horizontal jib = 28 m and top mast height above jib = 10 m.',
      'Diagonal support cable length = √(28² + 10²) = √884 ≈ 29.73 m.',
      'Elevation angle at jib tip = arctan(10 / 28) ≈ 19.7°.',
    ],
    practicalUses: [
      'Checking if a crane arm can safely reach across a building site.',
      'Balancing load torque with rear concrete blocks.',
    ],
    simKind: 'trussTriangle',
    simParamALabel: 'Jib Reach',
    simParamAUnit: 'm',
    simParamAMin: 12,
    simParamAMax: 48,
    simParamAStep: 2,
    simParamADefault: 28,
    simParamBLabel: 'Mast Peak',
    simParamBUnit: 'm',
    simParamBMin: 6,
    simParamBMax: 24,
    simParamBStep: 1,
    simParamBDefault: 10,
    challengePrompt: 'A crane jib reaches 24 m out and its top support cable drops 7 m down to the tip. Find cable length √(24² + 7²).',
    challengeChoices: [
      { label: '21 m', value: 21 },
      { label: '25 m', value: 25 },
      { label: '31 m', value: 31 },
      { label: '35 m', value: 35 },
    ],
    challengeAnswer: 25,
    challengeTolerance: 0.2,
    rewardXp: 140,
    badgeName: 'Crane Operator',
  },
  {
    id: 'lm-water-dam',
    name: 'Coastal Canal & Hydro Dam',
    category: 'Water Structure',
    overlayKind: 'circle',
    x: 295,
    y: 0,
    z: 295,
    discoverRadiusM: 42,
    colorHex: '#06b6d4',
    dimensions: { widthM: 52, heightM: 14, depthM: 18, radiusM: 24 },
    dimensionSummary: '52 m wide curved dam wall (14 m tall) beside 24 m radius coastal reservoir',
    geometryShapes: ['Curved Hydro Dam', 'Water Flow Channels', 'Cylindrical Turbines'],
    cbseRefs: [mapChapter('c10-12'), mapChapter('c11-12'), mapChapter('c12-9')],
    conceptTitle: 'Water Flow Rate & Dam Curve',
    simpleSummary:
      'Hydro dams curve toward the water like an arch to push water pressure safely into the canyon walls while turning round turbines.',
    formulaTitle: 'Flow Rate & Reservoir Volume',
    formulaExpression: 'Flow Q = Area × Speed  |  V = πr²h',
    stepByStepExample: [
      'A sluice gate opening is 4 m wide × 3 m tall = 12 m².',
      'If water moves at 5 m/s, flow Q = 12 × 5 = 60 m³/s.',
      'Curved dam wall spans 52 m across the bay.',
    ],
    practicalUses: [
      'Measuring how much clean electricity a dam can produce.',
      'Preventing coastal floods by timing canal gates.',
    ],
    simKind: 'roundabout',
    simParamALabel: 'Basin Radius (R)',
    simParamAUnit: 'm',
    simParamAMin: 12,
    simParamAMax: 48,
    simParamAStep: 2,
    simParamADefault: 24,
    simParamBLabel: 'Turbine Ring (r)',
    simParamBUnit: 'm',
    simParamBMin: 4,
    simParamBMax: 20,
    simParamBStep: 1,
    simParamBDefault: 8,
    challengePrompt: 'A canal channel is 5 m wide and 2 m deep. Water flows at 4 m/s. How many cubic meters pass every second (w × d × v)?',
    challengeChoices: [
      { label: '11 m³/s', value: 11 },
      { label: '20 m³/s', value: 20 },
      { label: '40 m³/s', value: 40 },
      { label: '80 m³/s', value: 80 },
    ],
    challengeAnswer: 40,
    challengeTolerance: 0.5,
    rewardXp: 150,
    badgeName: 'Hydro Engineer',
  },
];

export const CITY_DISCOVERY_MISSIONS: CityDiscoveryMission[] = [
  {
    id: 'mission-circles',
    title: 'Find 5 Circle & Curve Objects',
    simpleGoal: 'Discover 5 circular or curved city places (Roundabout, Stadium, Circuit Curve, Park, Water Dam).',
    rewardXp: 250,
    badgeName: 'Circle Explorer',
    targetCount: 5,
    matcher: (discoveredIds) => {
      const ids = new Set(['lm-roundabout', 'lm-stadium', 'lm-circuit-curve', 'lm-park', 'lm-water-dam']);
      return discoveredIds.filter((id) => ids.has(id)).length;
    },
  },
  {
    id: 'mission-triangles',
    title: 'Inspect 3 Triangle Structures',
    simpleGoal: 'Scan the East Truss Bridge, School Campus, and West Construction Crane.',
    rewardXp: 220,
    badgeName: 'Triangle Spotter',
    targetCount: 3,
    matcher: (discoveredIds) => {
      const ids = new Set(['lm-truss-bridge', 'lm-university', 'lm-construction']);
      return discoveredIds.filter((id) => ids.has(id)).length;
    },
  },
  {
    id: 'mission-buildings',
    title: 'Scan 4 City Buildings',
    simpleGoal: 'Visit the Skyscraper, Shopping Mall, Hospital, and Residential Block.',
    rewardXp: 240,
    badgeName: 'Urban Builder',
    targetCount: 4,
    matcher: (discoveredIds) => {
      const ids = new Set(['lm-skyscraper', 'lm-mall', 'lm-hospital', 'lm-residential']);
      return discoveredIds.filter((id) => ids.has(id)).length;
    },
  },
  {
    id: 'mission-roads',
    title: 'Measure 4 Roads, Rails & Runway',
    simpleGoal: 'Discover Central Crossroads, Railway Crossing, Parking Lot, and International Airport.',
    rewardXp: 240,
    badgeName: 'Road Surveyor',
    targetCount: 4,
    matcher: (discoveredIds) => {
      const ids = new Set(['lm-crossroad-origin', 'lm-railway', 'lm-parking', 'lm-airport']);
      return discoveredIds.filter((id) => ids.has(id)).length;
    },
  },
  {
    id: 'mission-solve-5',
    title: 'Solve 5 Landmark Math Challenges',
    simpleGoal: 'Open any 5 discovered places and answer their quick math check correctly.',
    rewardXp: 350,
    badgeName: 'City Math Solver',
    targetCount: 5,
    matcher: (_discoveredIds, solvedIds) => Math.min(5, solvedIds.length),
  },
  {
    id: 'mission-industry',
    title: 'Explore Tunnels & Factories',
    simpleGoal: 'Drive through the North Mountain Tunnel and inspect the Industrial Automation Plant.',
    rewardXp: 200,
    badgeName: 'Heavy Industry Guide',
    targetCount: 2,
    matcher: (discoveredIds) => {
      const ids = new Set(['lm-tunnel', 'lm-factory']);
      return discoveredIds.filter((id) => ids.has(id)).length;
    },
  },
  {
    id: 'mission-all-categories',
    title: 'Unlock All 4 Geometry Families',
    simpleGoal: 'Discover at least 1 Circle, 1 Triangle, 1 3D Box/Cylinder, and 1 Lines/Axes spot.',
    rewardXp: 300,
    badgeName: 'Math Vision Master',
    targetCount: 4,
    matcher: (discoveredIds) => {
      const discovered = new Set(discoveredIds);
      const hasCircle = CITY_MATH_LANDMARKS.some(
        (l) => (l.overlayKind === 'circle' || l.overlayKind === 'curve') && discovered.has(l.id)
      );
      const hasTriangle = CITY_MATH_LANDMARKS.some(
        (l) => l.overlayKind === 'truss' && discovered.has(l.id)
      );
      const hasSolid = CITY_MATH_LANDMARKS.some(
        (l) => (l.overlayKind === 'cuboid' || l.overlayKind === 'cylinder') && discovered.has(l.id)
      );
      const hasLines = CITY_MATH_LANDMARKS.some(
        (l) => (l.overlayKind === 'lines' || l.overlayKind === 'axes') && discovered.has(l.id)
      );
      return [hasCircle, hasTriangle, hasSolid, hasLines].filter(Boolean).length;
    },
  },
];

export interface NearbyLandmarkMatch {
  landmark: CityMathLandmark;
  distanceM: number;
  inDiscoverZone: boolean;
}

export function findNearbyLandmarks(
  playerX: number,
  playerZ: number,
  classFilter: CbseClassId | 'all' = 'all',
  chapterIdFilter: string | 'all' = 'all'
): NearbyLandmarkMatch[] {
  const matches: NearbyLandmarkMatch[] = [];
  for (const lm of CITY_MATH_LANDMARKS) {
    if (classFilter !== 'all' && !lm.cbseRefs.some((r) => r.classId === classFilter)) {
      continue;
    }
    if (chapterIdFilter !== 'all' && !lm.cbseRefs.some((r) => r.chapterId === chapterIdFilter)) {
      continue;
    }
    const distanceM = Math.hypot(playerX - lm.x, playerZ - lm.z);
    matches.push({
      landmark: lm,
      distanceM,
      inDiscoverZone: distanceM <= lm.discoverRadiusM,
    });
  }
  matches.sort((a, b) => a.distanceM - b.distanceM);
  return matches;
}

export function filterLandmarksByCbse(
  classFilter: CbseClassId | 'all',
  chapterIdFilter: string | 'all' = 'all'
): CityMathLandmark[] {
  return CITY_MATH_LANDMARKS.filter((lm) => {
    if (classFilter !== 'all' && !lm.cbseRefs.some((r) => r.classId === classFilter)) return false;
    if (chapterIdFilter !== 'all' && !lm.cbseRefs.some((r) => r.chapterId === chapterIdFilter)) return false;
    return true;
  });
}

export interface SimulationComputation {
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  formulaSubstitution: string;
}

export function computeLandmarkSimulation(
  kind: LandmarkSimKind,
  a: number,
  b: number
): SimulationComputation {
  switch (kind) {
    case 'roundabout': {
      const circ = 2 * Math.PI * a;
      const inner = Math.min(b, a - 1);
      const ringArea = Math.PI * (a * a - inner * inner);
      return {
        primaryLabel: 'Outer Circumference',
        primaryValue: `${circ.toFixed(1)} m`,
        secondaryLabel: 'Paved Ring Area',
        secondaryValue: `${ringArea.toFixed(1)} m²`,
        formulaSubstitution: `C = 2π(${a}) = ${circ.toFixed(1)} m  |  A = π(${a}² − ${inner}²) = ${ringArea.toFixed(1)} m²`,
      };
    }
    case 'heightTrig': {
      const rad = (b * Math.PI) / 180;
      const h = a * Math.tan(rad);
      const hyp = Math.hypot(a, h);
      return {
        primaryLabel: 'Estimated Height (h)',
        primaryValue: `${h.toFixed(1)} m`,
        secondaryLabel: 'Line-of-Sight Distance',
        secondaryValue: `${hyp.toFixed(1)} m`,
        formulaSubstitution: `h = ${a} × tan(${b}°) = ${a} × ${Math.tan(rad).toFixed(3)} = ${h.toFixed(1)} m`,
      };
    }
    case 'roadSlope': {
      const angleDeg = (Math.atan2(a, Math.max(0.1, b)) * 180) / Math.PI;
      const slopePct = (a / Math.max(0.1, b)) * 100;
      return {
        primaryLabel: 'Slope Angle (θ)',
        primaryValue: `${angleDeg.toFixed(1)}°`,
        secondaryLabel: 'Road Grade',
        secondaryValue: `${slopePct.toFixed(1)}%`,
        formulaSubstitution: `tan θ = ${a} / ${b} = ${(a / b).toFixed(3)}  →  θ = ${angleDeg.toFixed(1)}°`,
      };
    }
    case 'trussTriangle': {
      const diag = Math.hypot(a, b);
      const angleDeg = (Math.atan2(b, a) * 180) / Math.PI;
      return {
        primaryLabel: 'Diagonal Truss Beam',
        primaryValue: `${diag.toFixed(2)} m`,
        secondaryLabel: 'Beam Angle',
        secondaryValue: `${angleDeg.toFixed(1)}°`,
        formulaSubstitution: `d = √(${a}² + ${b}²) = √(${a * a + b * b}) = ${diag.toFixed(2)} m`,
      };
    }
    case 'curveRadius': {
      const speedMs = b / 3.6;
      const latAccel = (speedMs * speedMs) / Math.max(1, a);
      const curvature = 1 / Math.max(1, a);
      return {
        primaryLabel: 'Sideways Turn Push',
        primaryValue: `${latAccel.toFixed(2)} m/s²`,
        secondaryLabel: 'Curvature (κ = 1/R)',
        secondaryValue: `${curvature.toFixed(4)} m⁻¹`,
        formulaSubstitution: `v = ${speedMs.toFixed(1)} m/s  →  a = v²/R = ${speedMs.toFixed(1)}²/${a} = ${latAccel.toFixed(2)} m/s²`,
      };
    }
    case 'cuboidVolume': {
      const floorArea = a * b;
      const estHeight = 12;
      const volume = floorArea * estHeight;
      return {
        primaryLabel: 'Footprint Floor Area',
        primaryValue: `${floorArea.toFixed(0)} m²`,
        secondaryLabel: `Volume (${estHeight} m tall)`,
        secondaryValue: `${volume.toFixed(0)} m³`,
        formulaSubstitution: `Area = ${a} × ${b} = ${floorArea.toFixed(0)} m²  |  V = ${floorArea.toFixed(0)} × ${estHeight} = ${volume.toFixed(0)} m³`,
      };
    }
    case 'twoPointDist': {
      const dist = Math.hypot(a, b);
      return {
        primaryLabel: 'Straight Distance (d)',
        primaryValue: `${dist.toFixed(1)} m`,
        secondaryLabel: 'Street Grid Path (Δx+Δz)',
        secondaryValue: `${(a + b).toFixed(0)} m`,
        formulaSubstitution: `d = √(${a}² + ${b}²) = √(${a * a + b * b}) = ${dist.toFixed(1)} m`,
      };
    }
  }
}

export function gradeLandmarkChallenge(lm: CityMathLandmark, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  return Math.abs(value - lm.challengeAnswer) <= lm.challengeTolerance;
}
