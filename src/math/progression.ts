import { MathBranchId, MATH_CHALLENGES } from './mathChallenges';
import { RaceResultSummary } from './carPhysics';

export type QualityPreset = 'low' | 'medium' | 'high';
export type SpeedUnit = 'kmh' | 'mph';
export type DayNightMode = 'auto' | 'day' | 'night';
export type OpenWorldWeather = 'dry' | 'rain' | 'sandstorm';

export interface GameSettings {
  quality: QualityPreset;
  units: SpeedUnit;
  weather: OpenWorldWeather;
  dayNight: DayNightMode;
  soundEnabled: boolean;
  soundVolume: number;
}

export interface CareerMission {
  id: string;
  title: string;
  category: 'Engineering' | 'Mathematics' | 'Racing' | 'Exploration';
  description: string;
  targetScreen: 'builder' | 'math' | 'racing' | 'world' | 'test';
  rewardCredits: number;
  rewardXp: number;
  check: (ctx: ProgressionSnapshot) => { current: number; target: number; completed: boolean };
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  badgeColor: 'blue' | 'purple' | 'orange';
  rewardXp: number;
  check: (ctx: ProgressionSnapshot) => boolean;
}

export interface MathVerseProgress {
  driverName: string;
  credits: number;
  xp: number;
  solvedChallengeIds: string[];
  completedMissionIds: string[];
  unlockedAchievementIds: string[];
  unlockedPartIds: string[];
  visitedBiomes: string[];
  timedMathBestScore: number;
  openWorldDistanceKm: number;
  settings: GameSettings;
}

export interface ProgressionSnapshot {
  progress: MathVerseProgress;
  history: RaceResultSummary[];
  blueprintsCount: number;
  topSpeedKmh: number;
}

const PROGRESS_KEY = 'mathverse_progress_v2';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  units: 'kmh',
  weather: 'dry',
  dayNight: 'auto',
  soundEnabled: true,
  soundVolume: 0.7,
};

export const DEFAULT_PROGRESS: MathVerseProgress = {
  driverName: 'Apex Engineer',
  credits: 5000,
  xp: 1200,
  solvedChallengeIds: [],
  completedMissionIds: [],
  unlockedAchievementIds: [],
  unlockedPartIds: [],
  visitedBiomes: ['city'],
  timedMathBestScore: 0,
  openWorldDistanceKm: 0,
  settings: DEFAULT_SETTINGS,
};

export const CAREER_MISSIONS: CareerMission[] = [
  {
    id: 'mission-first-solve',
    title: 'Foundations of Velocity',
    category: 'Mathematics',
    description: 'Solve 3 interactive math challenges across any branches.',
    targetScreen: 'math',
    rewardCredits: 1500,
    rewardXp: 400,
    check: ({ progress }) => ({
      current: Math.min(3, progress.solvedChallengeIds.length),
      target: 3,
      completed: progress.solvedChallengeIds.length >= 3,
    }),
  },
  {
    id: 'mission-engineer-build',
    title: 'Aerodynamic Prototype',
    category: 'Engineering',
    description: 'Save at least 1 custom vehicle blueprint in the 3D Workshop.',
    targetScreen: 'builder',
    rewardCredits: 1200,
    rewardXp: 350,
    check: ({ blueprintsCount }) => ({
      current: Math.min(1, blueprintsCount),
      target: 1,
      completed: blueprintsCount >= 1,
    }),
  },
  {
    id: 'mission-first-win',
    title: 'Circuit Podium',
    category: 'Racing',
    description: 'Win your first Race Arena or City Drive race against AI rivals.',
    targetScreen: 'racing',
    rewardCredits: 2500,
    rewardXp: 650,
    check: ({ history }) => {
      const wins = history.filter((h) => h.won).length;
      return { current: Math.min(1, wins), target: 1, completed: wins >= 1 };
    },
  },
  {
    id: 'mission-biome-explorer',
    title: 'Continental Grand Tour',
    category: 'Exploration',
    description: 'Drive across 4 distinct Open-World biomes (City, Mountain, Forest, Desert, Coast).',
    targetScreen: 'world',
    rewardCredits: 2200,
    rewardXp: 600,
    check: ({ progress }) => ({
      current: Math.min(4, progress.visitedBiomes.length),
      target: 4,
      completed: progress.visitedBiomes.length >= 4,
    }),
  },
  {
    id: 'mission-calculus-master',
    title: 'Applied Calculus & Physics',
    category: 'Mathematics',
    description: 'Master 8 math challenges including Calculus, Matrices, or Differential Equations.',
    targetScreen: 'math',
    rewardCredits: 3200,
    rewardXp: 900,
    check: ({ progress }) => ({
      current: Math.min(8, progress.solvedChallengeIds.length),
      target: 8,
      completed: progress.solvedChallengeIds.length >= 8,
    }),
  },
  {
    id: 'mission-350-club',
    title: 'Hypercar Velocity Club',
    category: 'Engineering',
    description: 'Engineer a vehicle setup exceeding 340 km/h theoretical top speed.',
    targetScreen: 'builder',
    rewardCredits: 3000,
    rewardXp: 800,
    check: ({ topSpeedKmh }) => ({
      current: Math.min(340, Math.round(topSpeedKmh)),
      target: 340,
      completed: topSpeedKmh >= 340,
    }),
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach-first-math',
    title: 'First Equation Solved',
    description: 'Complete any MathVerse mathematical engineering challenge.',
    badgeColor: 'blue',
    rewardXp: 150,
    check: ({ progress }) => progress.solvedChallengeIds.length >= 1,
  },
  {
    id: 'ach-polymath',
    title: 'Engineering Polymath',
    description: 'Solve challenges in at least 5 different mathematics branches.',
    badgeColor: 'purple',
    rewardXp: 500,
    check: ({ progress }) => {
      const branches = new Set<MathBranchId>();
      for (const id of progress.solvedChallengeIds) {
        const ch = MATH_CHALLENGES.find((c) => c.id === id);
        if (ch) branches.add(ch.branch);
      }
      return branches.size >= 5;
    },
  },
  {
    id: 'ach-sprint-king',
    title: 'Timed Math Sprinter',
    description: 'Score 3+ correct answers in a single Timed Driving Math Challenge.',
    badgeColor: 'orange',
    rewardXp: 400,
    check: ({ progress }) => progress.timedMathBestScore >= 3,
  },
  {
    id: 'ach-custom-blueprint',
    title: 'Lead Chassis Architect',
    description: 'Design and save 2 custom car blueprints.',
    badgeColor: 'blue',
    rewardXp: 250,
    check: ({ blueprintsCount }) => blueprintsCount >= 2,
  },
  {
    id: 'ach-first-victory',
    title: 'Checkered Flag',
    description: 'Win a competitive race in Race Arena.',
    badgeColor: 'orange',
    rewardXp: 350,
    check: ({ history }) => history.some((h) => h.won),
  },
  {
    id: 'ach-triple-crown',
    title: 'Triple Crown Winner',
    description: 'Achieve 3 total race victories.',
    badgeColor: 'purple',
    rewardXp: 700,
    check: ({ history }) => history.filter((h) => h.won).length >= 3,
  },
  {
    id: 'ach-world-wanderer',
    title: 'World Explorer',
    description: 'Drive across 5 Open-World biomes.',
    badgeColor: 'blue',
    rewardXp: 450,
    check: ({ progress }) => progress.visitedBiomes.length >= 5,
  },
  {
    id: 'ach-road-warrior',
    title: 'Grand Tourer',
    description: 'Drive over 2.5 km in the 3D Open World.',
    badgeColor: 'orange',
    rewardXp: 350,
    check: ({ progress }) => progress.openWorldDistanceKm >= 2.5,
  },
];

export function computeLevelFromXp(xp: number): { level: number; intoLevel: number; nextLevelReq: number; pct: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 1000) + 1;
  const intoLevel = safeXp % 1000;
  const nextLevelReq = 1000;
  return {
    level,
    intoLevel,
    nextLevelReq,
    pct: Math.min(100, Math.round((intoLevel / nextLevelReq) * 100)),
  };
}

export function formatSpeedValue(kmh: number, unit: SpeedUnit): string {
  const v = unit === 'mph' ? kmh * 0.621371 : kmh;
  return `${Math.round(v)} ${unit === 'mph' ? 'mph' : 'km/h'}`;
}

export function evaluateProgressRewards(snapshot: ProgressionSnapshot): MathVerseProgress {
  let next = { ...snapshot.progress };
  const newlyCompletedMissions: string[] = [];
  const newlyUnlockedAchievements: string[] = [];

  for (const m of CAREER_MISSIONS) {
    if (!next.completedMissionIds.includes(m.id)) {
      const res = m.check({ ...snapshot, progress: next });
      if (res.completed) {
        newlyCompletedMissions.push(m.id);
        next.credits += m.rewardCredits;
        next.xp += m.rewardXp;
      }
    }
  }

  for (const a of ACHIEVEMENTS) {
    if (!next.unlockedAchievementIds.includes(a.id)) {
      if (a.check({ ...snapshot, progress: next })) {
        newlyUnlockedAchievements.push(a.id);
        next.xp += a.rewardXp;
      }
    }
  }

  if (newlyCompletedMissions.length > 0 || newlyUnlockedAchievements.length > 0) {
    next = {
      ...next,
      completedMissionIds: [...next.completedMissionIds, ...newlyCompletedMissions],
      unlockedAchievementIds: [...next.unlockedAchievementIds, ...newlyUnlockedAchievements],
    };
  }
  return next;
}

export function loadProgress(): MathVerseProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<MathVerseProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      solvedChallengeIds: Array.isArray(parsed.solvedChallengeIds) ? parsed.solvedChallengeIds : [],
      completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
      unlockedAchievementIds: Array.isArray(parsed.unlockedAchievementIds) ? parsed.unlockedAchievementIds : [],
      unlockedPartIds: Array.isArray(parsed.unlockedPartIds) ? parsed.unlockedPartIds : [],
      visitedBiomes: Array.isArray(parsed.visitedBiomes) && parsed.visitedBiomes.length > 0 ? parsed.visitedBiomes : ['city'],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: MathVerseProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota errors
  }
}
