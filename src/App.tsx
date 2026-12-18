import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  Boxes,
  Calculator,
  Car,
  ChevronDown,
  ChevronRight,
  Compass,
  Gauge,
  GraduationCap,
  Home,
  LogIn,
  LogOut,
  Mail,
  Map,
  Navigation,
  Package,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Target,
  Trophy,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import mvMainMenuImg from './assets/images/mv_main_menu_1797407692996.jpg';
import {
  clearAccessToken,
  deleteBlueprintFromCloud,
  initAuth,
  loadCloudBlueprints,
  saveBlueprintToCloud,
  saveRaceResultToCloud,
  signInWithGoogle,
  signOutUser,
  syncUserProfileToCloud,
} from './lib/firebase';
import { CockpitOverlay } from './components/CockpitOverlay';
import { LoginModal } from './components/LoginModal';
import { DriveGarageGame } from './components/DriveGarageGame';
import { EngineeringLabsView } from './components/EngineeringLabsView';
import { GarageDock } from './components/GarageDock';
import { GeminiChatView } from './components/GeminiChatView';
import { GmailView } from './components/GmailView';
import { LoadingScreen } from './components/LoadingScreen';
import { MathCarAssemblyView } from './components/MathCarAssemblyView';
import { MathChallengeView } from './components/MathChallengeView';
import {
  GarageCameraPreset,
  LiveTelemetry,
  MathverseViewport,
  RaceCameraMode,
  TouchDriveInput,
  ViewportMode,
} from './components/MathverseViewport';
import { MissionDashboardView } from './components/MissionDashboardView';
import {
  InventoryView,
  LeaderboardView,
  RoboticsLabView,
  SettingsView,
  ShellScreenId,
  TuningView,
} from './components/ModuleViews';
import { MultiplayerLobbyView } from './components/MultiplayerLobbyView';
import { OpenWorldCityView } from './components/OpenWorldCityView';
import { OpenWorldExplorerView } from './components/OpenWorldExplorerView';
import { ReportView } from './components/ReportView';
import { TelemetryChartPanel } from './components/TelemetryChartPanel';
import { TrackMinimap } from './components/TrackMinimap';
import {
  AI_RIVALS,
  CAR_PRESETS,
  CarDesign,
  computeCarStats,
  EnvConditionId,
  formatRaceTimer,
  MAX_ENGINE_RPM,
  RaceResultSummary,
  TrackId,
} from './math/carPhysics';
import { AssemblyPartId, AssemblyPartSpec } from './math/carAssembly';
import { MathChallenge } from './math/mathChallenges';
import {
  computeLevelFromXp,
  evaluateProgressRewards,
  GameSettings,
  loadProgress,
  MathVerseProgress,
  ProgressionSnapshot,
  saveProgress,
} from './math/progression';
import {
  clearRaceHistory,
  deleteBlueprint,
  loadBlueprints,
  loadRaceHistory,
  loadSavedDesign,
  saveBlueprint,
  SavedBlueprint,
  saveDesign,
  saveRaceResult,
} from './math/storage';
import { appendTelemetrySample, createTelemetryPoint, TelemetryPoint } from './math/telemetry';
import { computeTrackMinimap } from './three/trackBuilder';
import { WorldBiomeId } from './three/worldMapBuilder';

import { CbseWorldsView } from './components/CbseWorldsView';
import { CertificateView } from './components/CertificateView';
import { MathToolkitView } from './components/MathToolkitView';
import {
  CBSE_CLASSES,
  CbseChapterSpec,
  CbseClassId,
  DifficultyLevel,
} from './math/cbseCurriculum';
import { MissionAssessmentResult } from './math/mathEngine';
import { CreatorStudioView } from './components/creator/CreatorStudioView';

const PRIMARY_TABS: {
  id: ShellScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'creator', label: '3D Creator', icon: Boxes },
  { id: 'cbse', label: 'CBSE Worlds', icon: GraduationCap },
  { id: 'assembly', label: 'Math Car Join', icon: Wrench },
  { id: 'math', label: '3D Geometry', icon: Calculator },
  { id: 'builder', label: 'Garage', icon: Car },
  { id: 'world', label: 'Drive & Race', icon: Compass },
];

const SCREENS: {
  id: ShellScreenId;
  name: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', name: 'Home', desc: 'Pick a mode to start: Drive & Discover, Math Car Join, 3D Creator, or CBSE Worlds.', icon: Home },
  { id: 'creator', name: '3D Creator Studio', desc: 'Build and combine 3D shapes easily and save your model.', icon: Boxes },
  { id: 'cbse', name: 'CBSE Worlds (9–12)', desc: 'Learn all Class 9, 10, 11 & 12 chapters in interactive 3D worlds.', icon: GraduationCap },
  { id: 'assembly', name: 'Math Car Join', desc: 'Solve simple math to attach all 8 parts onto your 3D car.', icon: Wrench },
  { id: 'math', name: '3D Geometry Lab', desc: 'Rotate 3D shapes like Cone, Cube, Cylinder, Sphere & Prism live.', icon: Calculator },
  { id: 'builder', name: 'Car Garage', desc: 'Pick your car body, engine, wheels, paint color & spoiler in 3D.', icon: Car },
  { id: 'world', name: 'Drive & Race', desc: 'Drive around the 3D city, find math in buildings, and complete 7 missions.', icon: Compass },
  { id: 'toolkit', name: 'Calculator & Formulas', desc: 'Quick math solver, function grapher, and Class 9–12 formulas.', icon: BookOpen },
  { id: 'certificate', name: 'Progress & Certificate', desc: 'View your progress and download your MathVerse certificate.', icon: Award },
  { id: 'racing', name: 'Street Race', desc: 'Race against AI cars on 5 fast tracks.', icon: Trophy },
  { id: 'test', name: 'Time Trial', desc: 'Test your car solo with live speed and G-force charts.', icon: Gauge },
  { id: 'citydrive', name: 'City Circuit', desc: 'Drive a fast lap around the city track.', icon: Navigation },
  { id: 'drivegarage', name: 'Grid City', desc: 'Drive through the neon grid city and showroom.', icon: Map },
  { id: 'tuning', name: 'Car Tuning', desc: 'Change gear ratios and aero, and see live speed charts.', icon: SlidersHorizontal },
  { id: 'challenges', name: 'Math Challenges', desc: 'Solve fun math quizzes to unlock car parts and credits.', icon: Calculator },
  { id: 'inventory', name: 'Vehicle Select', desc: 'Choose starter cars or your saved car builds.', icon: Package },
  { id: 'mission', name: 'Career & Badges', desc: 'Check your missions, badges & XP level.', icon: Target },
  { id: 'leaderboard', name: 'Leaderboard', desc: 'Compare your best lap times.', icon: Award },
  { id: 'multiplayer', name: 'Multiplayer', desc: 'Join online races with friends.', icon: Users },
  { id: 'assistant', name: 'AI Math Tutor', desc: 'Ask questions about car speed or Class 9–12 math.', icon: Bot },
  { id: 'profile', name: 'Driver Profile', desc: 'View your saved builds and race results.', icon: User },
  { id: 'gmail', name: 'Gmail', desc: 'Send your race results by email.', icon: Mail },
  { id: 'settings', name: 'Settings', desc: 'Change graphics, weather, units, and sound.', icon: Settings },
];

const INITIAL_TELEMETRY: LiveTelemetry = {
  speedKmh: 0,
  rpm: 1800,
  gear: 1,
  fuelPct: 100,
  downforceN: 0,
  dragN: 0,
  lateralG: 0,
  longitudinalG: 0,
  throttle: 0,
  brake: 0,
  steerInput: 0,
  lap: 1,
  totalLaps: 2,
  progressPct: 0,
  elapsedS: 0,
  gapS: 0,
  position: 1,
  totalCars: 4,
  rivalSpeedKmh: 0,
  racing: false,
  countdown: 0,
  finished: false,
  zeroTo100Measured: null,
  topSpeedMeasured: 0,
  playerXY: [50, 85],
  rivalXY: [52, 85],
  rivalsXY: [],
  standings: [],
  cornerRadius: null,
};

function DashboardCard({
  title,
  value,
  detail,
  accent = 'text-[#38bdf8]',
}: {
  title: string;
  value: string;
  detail: string;
  accent?: string;
}) {
  return (
    <div className="p-4 rounded-xl bg-[#0c2042] border border-[#2a548e] grid gap-1.5">
      <span className="text-[11px] uppercase tracking-wider text-slate-200 font-semibold">{title}</span>
      <strong className={`font-display text-2xl font-bold font-mono-num ${accent}`}>{value}</strong>
      <small className="text-xs text-slate-200">{detail}</small>
    </div>
  );
}

function ScreenContent({
  active,
  onNavigate,
  playerDesign,
  playerStats,
  blueprints,
  history,
  latestResult,
  rivalDesign,
  rivalStats,
  trackId,
  envCondition,
  totalLaps,
  showAirflow,
  showCutaway,
  showRacingLine,
  progress,
  snapshot,
  onChangeDesign,
  onLoadPreset,
  onSaveBlueprint,
  onDeleteBlueprint,
  onClearHistory,
  onStartRace,
  onStartTest,
  onTrackChange,
  onEnvChange,
  onLapsChange,
  onToggleAirflow,
  onToggleCutaway,
  onToggleLine,
  onUpdateSettings,
  onSolveMath,
  onFinishTimedMath,
  onLaunchMultiplayerRace,
  gmailToken,
  userEmail,
  onGoogleSignIn,
  onGmailTokenExpired,
  cbseDoneIds,
  onSelectCbseClass,
}: {
  active: ShellScreenId;
  onNavigate: (screen: ShellScreenId) => void;
  playerDesign: CarDesign;
  playerStats: ReturnType<typeof computeCarStats>;
  blueprints: SavedBlueprint[];
  history: RaceResultSummary[];
  latestResult: RaceResultSummary | null;
  rivalDesign: CarDesign;
  rivalStats: ReturnType<typeof computeCarStats>;
  trackId: TrackId;
  envCondition: EnvConditionId;
  totalLaps: number;
  showAirflow: boolean;
  showCutaway: boolean;
  showRacingLine: boolean;
  progress: MathVerseProgress;
  snapshot: ProgressionSnapshot;
  onChangeDesign: (patch: Partial<CarDesign>) => void;
  onLoadPreset: (preset: CarDesign) => void;
  onSaveBlueprint: () => void;
  onDeleteBlueprint: (id: string) => void;
  onClearHistory: () => void;
  onStartRace: () => void;
  onStartTest: () => void;
  onTrackChange: (id: TrackId) => void;
  onEnvChange: (id: EnvConditionId) => void;
  onLapsChange: (l: number) => void;
  onToggleAirflow: () => void;
  onToggleCutaway: () => void;
  onToggleLine: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSolveMath: (ch: MathChallenge) => void;
  onFinishTimedMath: (score: number) => void;
  onLaunchMultiplayerRace: (trackId: TrackId) => void;
  gmailToken: string | null;
  userEmail: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGmailTokenExpired: () => void;
  cbseDoneIds: string[];
  onSelectCbseClass: (cls: CbseClassId) => void;
}) {
  const screen = SCREENS.find((item) => item.id === active) ?? SCREENS[0];
  const wins = history.filter((h) => h.won).length;
  const lvl = computeLevelFromXp(progress.xp);

  if (active === 'math' || active === 'bridge' || active === 'rocket' || active === 'city') {
    const initialLab =
      active === 'bridge' || active === 'rocket' || active === 'city' ? active : 'geometry';
    return (
      <div className="h-full overflow-y-auto mv-scroll">
        <EngineeringLabsView initialLab={initialLab} />
      </div>
    );
  }

  if (active === 'profile') {
    return (
      <div className="h-full overflow-y-auto mv-scroll">
        <ReportView
          latestResult={latestResult}
          history={history}
          playerDesign={playerDesign}
          playerStats={playerStats}
          rivalDesign={rivalDesign}
          rivalStats={rivalStats}
          onStartRace={onStartRace}
          onBackToGarage={() => onNavigate('builder')}
          onClearHistory={onClearHistory}
        />
      </div>
    );
  }

  return (
    <main className="h-full overflow-y-auto mv-scroll max-w-[1280px] mx-auto px-5 sm:px-8 py-6 space-y-6">
      {active !== 'home' && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {screen.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 mt-0.5">{screen.desc}</p>
          </div>
          <div className="text-xs font-mono-num px-3 py-1.5 rounded-lg bg-[#0d2448] border border-[#38bdf8]/45 text-[#e9d5ff] font-bold">
            LVL {lvl.level} · {progress.xp.toLocaleString()} XP
          </div>
        </div>
      )}

      {active === 'home' && (
        <div className="space-y-6 py-2">
          <section className="relative overflow-hidden min-h-[290px] p-6 sm:p-10 border border-[#1d6fa8] rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0_16px_48px_rgba(2,8,23,0.65)]">
            <img
              src={mvMainMenuImg}
              alt="MATHS VERSE supercar"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#050c1d]/95 via-[#07152e]/85 to-[#050c1d]/50" />
            <div className="relative z-10 flex flex-col items-start gap-3 max-w-lg">
              <span className="text-[11px] font-extrabold tracking-[1.8px] text-[#38bdf8] uppercase">
                RACE · LEARN · EXPLORE
              </span>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight">
                Build with Math.
                <br />
                Drive in 3D.
              </h1>
              <p className="text-sm text-[#dbeafe]">
                Solve simple math to join every part of your car, rotate 3D geometry solids live, and drive your build.
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {CBSE_CLASSES.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => onSelectCbseClass(cls.id)}
                    className="px-3.5 py-2 rounded-xl bg-[#091a36] hover:bg-[#133262] border border-[#38bdf8]/55 text-xs font-bold text-white cursor-pointer"
                  >
                    {cls.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <button
                  onClick={() => onNavigate('world')}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9] hover:from-[#7dd3fc] hover:to-[#38bdf8] text-slate-950 text-sm font-extrabold shadow-[0_0_24px_rgba(56,189,248,0.45)] cursor-pointer"
                >
                  <Compass className="w-4 h-4" /> Drive, Discover & Learn <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onNavigate('creator')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0d2448] hover:bg-[#14376d] border border-[#38bdf8]/60 text-white text-sm font-semibold cursor-pointer"
                >
                  <Boxes className="w-4 h-4 text-[#7dd3fc]" /> 3D Creator
                </button>
                <button
                  onClick={() => onNavigate('assembly')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0d2448] hover:bg-[#14376d] border border-[#a855f7]/65 text-white text-sm font-semibold cursor-pointer"
                >
                  <Wrench className="w-4 h-4 text-[#e9d5ff]" /> Math Car Join
                </button>
              </div>
            </div>
            <div className="relative z-10 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/7d08d891-88ef-45f7-913c-af376a2e1b2a_108c071f.png"
                alt="MATHS VERSE Logo"
                className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl object-cover border-2 border-[#38bdf8]/70 shadow-[0_0_36px_rgba(56,189,248,0.45)]"
              />
            </div>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(
              [
                {
                  title: '1. Drive, Discover & Learn',
                  desc: 'Drive through 3D roads, click any building to see its math, and complete 7 missions.',
                  action: () => onNavigate('world'),
                  accent: 'text-[#fb923c]',
                  border: 'border-[#f97316]/55 hover:border-[#fb923c]',
                },
                {
                  title: '2. Math Car Join',
                  desc: 'Solve easy math questions to attach all 8 parts onto your 3D car.',
                  action: () => onNavigate('assembly'),
                  accent: 'text-emerald-300',
                  border: 'border-emerald-400/50 hover:border-emerald-300',
                },
                {
                  title: '3. 3D Creator Studio',
                  desc: 'Make and combine 3D shapes easily and export your model.',
                  action: () => onNavigate('creator'),
                  accent: 'text-[#7dd3fc]',
                  border: 'border-[#38bdf8]/55 hover:border-[#7dd3fc]',
                },
                {
                  title: '4. CBSE Math Worlds',
                  desc: 'Practice all Class 9–12 chapters in interactive 3D worlds.',
                  action: () => onNavigate('cbse'),
                  accent: 'text-[#e9d5ff]',
                  border: 'border-[#a855f7]/55 hover:border-[#e9d5ff]',
                },
              ]
            ).map((card) => (
              <button
                key={card.title}
                onClick={card.action}
                className={`p-5 rounded-xl bg-[#0c2042] hover:bg-[#132d5c] border ${card.border} text-left space-y-2 transition-all cursor-pointer`}
              >
                <div className={`font-display text-lg font-bold ${card.accent}`}>{card.title}</div>
                <p className="text-xs text-slate-100 leading-relaxed">{card.desc}</p>
              </button>
            ))}
          </section>
        </div>
      )}

      {active === 'toolkit' && <MathToolkitView />}

      {active === 'certificate' && (
        <CertificateView
          studentName={progress.driverName}
          completedChapterIds={cbseDoneIds}
          credits={progress.credits}
          xp={progress.xp}
        />
      )}

      {active === 'challenges' && (
        <MathChallengeView
          solvedIds={progress.solvedChallengeIds}
          unlockedPartIds={progress.unlockedPartIds}
          timedBestScore={progress.timedMathBestScore}
          onSolveChallenge={onSolveMath}
          onFinishTimedSprint={onFinishTimedMath}
          onOpenWorkshop={() => onNavigate('builder')}
        />
      )}

      {active === 'mission' && <MissionDashboardView snapshot={snapshot} onNavigate={onNavigate} />}

      {active === 'multiplayer' && (
        <MultiplayerLobbyView
          driverName={progress.driverName}
          design={playerDesign}
          onLaunchMultiplayerRace={onLaunchMultiplayerRace}
        />
      )}

      {active === 'leaderboard' && (
        <LeaderboardView history={history} stats={playerStats} design={playerDesign} />
      )}

      {active === 'tuning' && (
        <TuningView
          design={playerDesign}
          stats={playerStats}
          envCondition={envCondition}
          onChange={onChangeDesign}
          onDrive={onStartTest}
        />
      )}

      {active === 'robotics' && <RoboticsLabView />}

      {active === 'inventory' && (
        <InventoryView
          blueprints={blueprints}
          onLoadPreset={(p) => {
            onLoadPreset(p);
            onNavigate('builder');
          }}
          onDelete={onDeleteBlueprint}
          onSaveCurrent={onSaveBlueprint}
        />
      )}

      {active === 'assistant' && <GeminiChatView design={playerDesign} stats={playerStats} />}

      {active === 'gmail' && (
        <GmailView
          accessToken={gmailToken}
          userEmail={userEmail}
          onSignIn={onGoogleSignIn}
          onTokenExpired={onGmailTokenExpired}
          playerDesign={playerDesign}
          playerStats={playerStats}
          latestResult={latestResult}
        />
      )}

      {active === 'settings' && (
        <SettingsView
          trackId={trackId}
          envCondition={envCondition}
          totalLaps={totalLaps}
          showAirflow={showAirflow}
          showCutaway={showCutaway}
          showRacingLine={showRacingLine}
          quality={progress.settings.quality}
          units={progress.settings.units}
          worldWeather={progress.settings.weather}
          dayNight={progress.settings.dayNight}
          soundEnabled={progress.settings.soundEnabled}
          onTrack={onTrackChange}
          onEnv={onEnvChange}
          onLaps={onLapsChange}
          onToggleAirflow={onToggleAirflow}
          onToggleCutaway={onToggleCutaway}
          onToggleLine={onToggleLine}
          onQualityChange={(quality) => onUpdateSettings({ quality })}
          onUnitsChange={(units) => onUpdateSettings({ units })}
          onWorldWeatherChange={(weather) => onUpdateSettings({ weather })}
          onDayNightChange={(dayNight) => onUpdateSettings({ dayNight })}
          onToggleSound={() => onUpdateSettings({ soundEnabled: !progress.settings.soundEnabled })}
        />
      )}
    </main>
  );
}

export default function App() {
  const [bootDone, setBootDone] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  });
  const [active, setActive] = useState<ShellScreenId>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [cbseClassId, setCbseClassId] = useState<CbseClassId>('class10');
  const [cbseDoneIds, setCbseDoneIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mathverse_cbse_done_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [playerDesign, setPlayerDesign] = useState<CarDesign>(() => loadSavedDesign() ?? CAR_PRESETS.balanced);
  const [blueprints, setBlueprints] = useState<SavedBlueprint[]>(() => loadBlueprints());
  const [progress, setProgress] = useState<MathVerseProgress>(() => loadProgress());
  const [joinedPartIds, setJoinedPartIds] = useState<AssemblyPartId[]>(() => {
    try {
      const raw = localStorage.getItem('mathverse_joined_parts_v1');
      return raw ? (JSON.parse(raw) as AssemblyPartId[]) : [];
    } catch {
      return [];
    }
  });
  const [trackId, setTrackId] = useState<TrackId>('gp');
  const [raceCityActive, setRaceCityActive] = useState<boolean>(false);
  const [envCondition, setEnvCondition] = useState<EnvConditionId>('dry');
  const [totalLaps, setTotalLaps] = useState<number>(2);
  const [raceCamera, setRaceCamera] = useState<RaceCameraMode>('chase');
  const [rivalId] = useState<string>('unoptimized');
  const [cameraPreset, setCameraPreset] = useState<GarageCameraPreset>('hero');
  const [showAirflow, setShowAirflow] = useState(true);
  const [showCutaway, setShowCutaway] = useState(false);
  const [showExploded, setShowExploded] = useState(false);
  const [showRacingLine, setShowRacingLine] = useState(true);
  const [autoDriveTest, setAutoDriveTest] = useState(false);
  const [raceSignal, setRaceSignal] = useState(0);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(INITIAL_TELEMETRY);
  const [testTelemetryHistory, setTestTelemetryHistory] = useState<TelemetryPoint[]>([]);
  const [showTestTelemetry, setShowTestTelemetry] = useState(true);
  const activeScreenRef = useRef<ShellScreenId>(active);
  activeScreenRef.current = active;
  const [history, setHistory] = useState<RaceResultSummary[]>(() => loadRaceHistory());
  const [latestResult, setLatestResult] = useState<RaceResultSummary | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const handleNavigate = useCallback(
    (screenId: ShellScreenId) => {
      if (screenId !== 'home' && !fbUser) {
        setShowLoginModal(true);
        return;
      }
      setActive(screenId);
      setMoreOpen(false);
    },
    [fbUser]
  );

  useEffect(() => {
    if (authReady && !fbUser && active !== 'home') {
      setShowLoginModal(true);
    }
  }, [authReady, fbUser, active]);

  const selectedRival = useMemo(
    () => AI_RIVALS.find((r) => r.id === rivalId) ?? AI_RIVALS[0],
    [rivalId]
  );

  const playerStats = useMemo(
    () => computeCarStats(playerDesign, envCondition),
    [playerDesign, envCondition]
  );
  const rivalStats = useMemo(
    () => computeCarStats(selectedRival.design, envCondition),
    [selectedRival, envCondition]
  );
  const activeMinimap = useMemo(() => computeTrackMinimap(trackId), [trackId]);

  const progressionSnapshot: ProgressionSnapshot = useMemo(
    () => ({
      progress,
      history,
      blueprintsCount: blueprints.length,
      topSpeedKmh: playerStats.topSpeedKmh,
    }),
    [progress, history, blueprints.length, playerStats.topSpeedKmh]
  );

  // Mirror phase cleanly on body[data-state]
  useEffect(() => {
    if (!bootDone) {
      document.body.dataset.state = 'loading';
    } else if (active === 'home') {
      document.body.dataset.state = 'title';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [bootDone, active]);

  // Evaluate mission & achievement rewards whenever any tracked metric changes
  useEffect(() => {
    setProgress((prev) => {
      const evaluated = evaluateProgressRewards({
        progress: prev,
        history,
        blueprintsCount: blueprints.length,
        topSpeedKmh: playerStats.topSpeedKmh,
      });
      if (
        evaluated.credits !== prev.credits ||
        evaluated.xp !== prev.xp ||
        evaluated.completedMissionIds.length !== prev.completedMissionIds.length ||
        evaluated.unlockedAchievementIds.length !== prev.unlockedAchievementIds.length
      ) {
        saveProgress(evaluated);
        return evaluated;
      }
      return prev;
    });
  }, [
    history,
    blueprints.length,
    playerStats.topSpeedKmh,
    progress.solvedChallengeIds.length,
    progress.visitedBiomes.length,
    progress.timedMathBestScore,
    Math.floor(progress.openWorldDistanceKm),
  ]);

  useEffect(() => {
    const unsub = initAuth(
      (user, token) => {
        setFbUser(user);
        setGmailToken(token);
        setAuthReady(true);
      },
      () => {
        setFbUser(null);
        setGmailToken(null);
        setAuthReady(true);
      }
    );
    return unsub;
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    const result = await signInWithGoogle();
    setFbUser(result.user);
    setGmailToken(result.accessToken);
    setAuthReady(true);
  }, []);

  const handleGmailTokenExpired = useCallback(() => {
    clearAccessToken();
    setGmailToken(null);
  }, []);

  useEffect(() => {
    if (!authReady || !fbUser) return;
    loadCloudBlueprints()
      .then((cloudBps) => {
        if (cloudBps.length > 0) {
          setBlueprints((prev) => {
            const seen = new Set(prev.map((b) => b.id));
            return [...cloudBps.filter((b) => !seen.has(b.id)), ...prev];
          });
        }
      })
      .catch(() => {});
  }, [authReady, fbUser]);

  const touchInputRef = useRef<TouchDriveInput>({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.key === 'm' || e.key === 'M') && active !== 'world' && active !== 'drivegarage' && active !== 'citydrive') {
        setActive('world');
        return;
      }
      if (active !== 'racing' && active !== 'test') return;
      if (e.key === 'c' || e.key === 'C') {
        const order: RaceCameraMode[] = ['chase', 'cockpit', 'hood', 'aerial'];
        setRaceCamera((cur) => order[(order.indexOf(cur) + 1) % order.length]);
      } else if (e.key === 'r' || e.key === 'R') {
        setRaceSignal((s) => s + 1);
      } else if (e.key === 'l' || e.key === 'L') {
        setShowRacingLine((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const updateDesign = useCallback((patch: Partial<CarDesign>) => {
    setPlayerDesign((prev) => {
      const next = { ...prev, ...patch };
      saveDesign(next);
      return next;
    });
  }, []);

  const loadPreset = useCallback((preset: CarDesign) => {
    const copy = { ...preset };
    setPlayerDesign(copy);
    saveDesign(copy);
  }, []);

  const handleSaveBlueprint = useCallback(() => {
    const nextList = saveBlueprint(playerDesign);
    setBlueprints(nextList);
    if (fbUser && nextList[0]) {
      void saveBlueprintToCloud(nextList[0]).catch(() => {});
    }
  }, [playerDesign, fbUser]);

  const handleDeleteBlueprint = useCallback(
    (id: string) => {
      setBlueprints(deleteBlueprint(id));
      if (fbUser) {
        void deleteBlueprintFromCloud(id).catch(() => {});
      }
    },
    [fbUser]
  );

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setProgress((prev) => {
      const next: MathVerseProgress = {
        ...prev,
        settings: { ...prev.settings, ...patch },
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleSolveMath = useCallback((ch: MathChallenge) => {
    setProgress((prev) => {
      const already = prev.solvedChallengeIds.includes(ch.id);
      const solvedChallengeIds = already ? prev.solvedChallengeIds : [...prev.solvedChallengeIds, ch.id];
      const unlockedPartIds =
        ch.unlockPartId && !prev.unlockedPartIds.includes(ch.unlockPartId)
          ? [...prev.unlockedPartIds, ch.unlockPartId]
          : prev.unlockedPartIds;
      const next: MathVerseProgress = {
        ...prev,
        credits: prev.credits + (already ? 0 : ch.rewardCredits),
        xp: prev.xp + (already ? 0 : ch.rewardXp),
        solvedChallengeIds,
        unlockedPartIds,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleFinishTimedMath = useCallback((score: number) => {
    setProgress((prev) => {
      const next: MathVerseProgress = {
        ...prev,
        timedMathBestScore: Math.max(prev.timedMathBestScore, score),
        credits: prev.credits + score * 200,
        xp: prev.xp + score * 60,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleDiscoverBiome = useCallback((biome: WorldBiomeId, distanceDeltaKm: number) => {
    setProgress((prev) => {
      const hasBiome = prev.visitedBiomes.includes(biome);
      const visitedBiomes = hasBiome ? prev.visitedBiomes : [...prev.visitedBiomes, biome];
      const next: MathVerseProgress = {
        ...prev,
        visitedBiomes,
        openWorldDistanceKm: Number((prev.openWorldDistanceKm + distanceDeltaKm).toFixed(2)),
        xp: prev.xp + (hasBiome ? 0 : 120),
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleEarnDriftCredits = useCallback((amount: number) => {
    setProgress((prev) => {
      const next = { ...prev, credits: prev.credits + amount };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleEarnDiscoveryXp = useCallback((xp: number) => {
    setProgress((prev) => {
      const next = { ...prev, xp: prev.xp + xp };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleJoinAssemblyPart = useCallback((part: AssemblyPartSpec) => {
    setJoinedPartIds((prev) => {
      if (prev.includes(part.id)) return prev;
      const next = [...prev, part.id];
      try {
        localStorage.setItem('mathverse_joined_parts_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      setProgress((p) => {
        const updated: MathVerseProgress = {
          ...p,
          credits: p.credits + part.rewardCredits,
          xp: p.xp + part.rewardXp,
        };
        saveProgress(updated);
        return updated;
      });
      return next;
    });
  }, []);

  const handleResetAssembly = useCallback(() => {
    setJoinedPartIds([]);
    try {
      localStorage.removeItem('mathverse_joined_parts_v1');
    } catch {
      // ignore
    }
  }, []);

  const handleCompleteCbseChapter = useCallback(
    (ch: CbseChapterSpec, difficulty: DifficultyLevel, assessment: MissionAssessmentResult) => {
      setCbseDoneIds((prev) => {
        const already = prev.includes(ch.id);
        const next = already ? prev : [...prev, ch.id];
        if (!already) {
          try {
            localStorage.setItem('mathverse_cbse_done_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          const rewardMult = difficulty === 'advanced' ? 2 : difficulty === 'intermediate' ? 1.5 : 1;
          const earnedCredits = Math.round(300 * rewardMult);
          const earnedXp = Math.round((assessment.accuracyPct + 40) * rewardMult);
          setProgress((p) => {
            const updated: MathVerseProgress = {
              ...p,
              credits: p.credits + earnedCredits,
              xp: p.xp + earnedXp,
            };
            saveProgress(updated);
            return updated;
          });
        }
        return next;
      });
    },
    []
  );

  const startRace = useCallback(() => {
    setRaceCityActive(false);
    setActive('racing');
    setRaceSignal((s) => s + 1);
  }, []);

  const startTest = useCallback(() => {
    setAutoDriveTest(false);
    setTestTelemetryHistory([]);
    setActive('test');
    setRaceSignal((s) => s + 1);
  }, []);

  const handleTelemetry = useCallback((next: LiveTelemetry) => {
    setTelemetry(next);
    if (activeScreenRef.current === 'test') {
      const pt = createTelemetryPoint({
        timeS: next.elapsedS,
        speedKmh: next.speedKmh,
        rpm: next.rpm,
        lateralG: next.lateralG,
        longitudinalG: next.longitudinalG,
        gear: next.gear,
      });
      setTestTelemetryHistory((prev) => appendTelemetrySample(prev, pt, 60));
    }
  }, []);

  const handleRaceFinish = useCallback(
    (summary: RaceResultSummary) => {
      setLatestResult(summary);
      const nextHistory = saveRaceResult(summary);
      setHistory(nextHistory);
      setProgress((prev) => {
        const next: MathVerseProgress = {
          ...prev,
          credits: prev.credits + (summary.won ? 1800 : 700),
          xp: prev.xp + (summary.won ? 500 : 220),
        };
        saveProgress(next);
        return next;
      });
      if (fbUser) {
        void saveRaceResultToCloud(summary, trackId).catch(() => {});
        void syncUserProfileToCloud(fbUser.displayName ?? 'MathVerse Driver', playerDesign.name, progress.xp).catch(
          () => {}
        );
      }
      setActive('profile');
    },
    [fbUser, trackId, playerDesign.name, progress.xp]
  );

  const handleClearHistory = useCallback(() => {
    clearRaceHistory();
    setHistory([]);
    setLatestResult(null);
  }, []);

  const setTouchKey = (key: keyof TouchDriveInput, activeKey: boolean) => {
    touchInputRef.current[key] = activeKey;
  };

  const isRaceCityView = active === 'racing' && raceCityActive;
  const is3DTrackView = active === 'builder' || (active === 'racing' && !raceCityActive) || active === 'test';
  const isFullBleedCity = active === 'citydrive' || active === 'drivegarage' || isRaceCityView;
  const isOpenWorld3D = active === 'world';
  const isMathAssembly = active === 'assembly';
  const isCbseWorlds = active === 'cbse';
  const isCreatorStudio = active === 'creator';
  const viewportMode: ViewportMode = active === 'racing' ? 'race' : active === 'test' ? 'test' : 'garage';

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#050c1d] text-[#eaf4ff] select-none">
      {!bootDone && <LoadingScreen onComplete={() => setBootDone(true)} />}

      {/* Simple Top Bar */}
      <header className="h-[58px] shrink-0 px-3 sm:px-5 flex items-center gap-3 bg-[#081529] border-b border-[#183653] z-40">
        <button
          onClick={() => {
            setActive('home');
            setMoreOpen(false);
          }}
          className="flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <img
            src="/assets/aistudio/7d08d891-88ef-45f7-913c-af376a2e1b2a_108c071f.png"
            alt="MATHS VERSE"
            className="w-9 h-9 rounded-lg object-cover border border-[#38bdf8]/55"
          />
          <div className="hidden sm:block text-left leading-none">
            <div className="font-display font-black text-sm tracking-wider text-white">
              MATHS <span className="text-[#f97316]">VERSE</span>
            </div>
            <div className="text-[8px] tracking-[1.2px] text-[#38bdf8] mt-0.5">RACE · LEARN · EXPLORE</div>
          </div>
        </button>

        {/* 5 Simple Core Navigation Tabs */}
        <nav className="flex-1 flex items-center gap-1 overflow-x-auto mv-scroll px-1">
          {PRIMARY_TABS.map(({ id, label, icon: Icon }) => {
            const isSelected = active === id;
            return (
              <button
                key={id}
                onClick={() => handleNavigate(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#38bdf8] text-slate-950 font-bold'
                    : 'text-slate-100 hover:text-white hover:bg-[#133b66]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}

        </nav>

        <div className="shrink-0 flex items-center gap-2 text-xs font-mono-num">
          {/* Compact More Dropdown outside overflow-x-auto nav */}
          <div className="relative">
            <button
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-sans font-semibold whitespace-nowrap cursor-pointer border ${
                !PRIMARY_TABS.some((t) => t.id === active) || moreOpen
                  ? 'bg-[#103456] text-[#38bdf8] border-[#38bdf8]/55'
                  : 'bg-[#0b1f3b] border-[#1d3f6e] text-[#cfe4f7] hover:text-white hover:border-[#38bdf8]'
              }`}
            >
              <span>More</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </button>
            {moreOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} />
                <div className="absolute right-0 top-11 z-50 w-56 rounded-xl bg-[#08162c] border border-[#38bdf8]/45 shadow-[0_18px_48px_rgba(2,8,23,0.9)] p-1.5 grid gap-0.5 max-h-[75vh] overflow-y-auto mv-scroll font-sans">
                  {SCREENS.filter((s) => !PRIMARY_TABS.some((t) => t.id === s.id)).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleNavigate(item.id)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium cursor-pointer ${
                          active === item.id
                            ? 'bg-[#103456] text-[#38bdf8] font-semibold'
                            : 'text-slate-200 hover:bg-[#0f2950] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <span className="hidden md:inline text-emerald-300 font-bold">${progress.credits.toLocaleString()}</span>
          {fbUser ? (
            <button
              onClick={() => void signOutUser()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#103456] hover:bg-[#174875] border border-[#1d6fa8] text-sky-200 font-sans font-medium cursor-pointer"
              title={fbUser.displayName ?? 'Signed in'}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() => void handleGoogleSignIn()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#078bdc] hover:bg-[#1aa0f0] text-white font-sans font-semibold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Stage Container */}
        <div className="relative flex-1 min-h-0 overflow-hidden">
          {/* Playable 3D Multi-Biome Open World */}
          {isOpenWorld3D && (
            <OpenWorldExplorerView
              design={playerDesign}
              units={progress.settings.units}
              quality={progress.settings.quality}
              weather={progress.settings.weather}
              dayNight={progress.settings.dayNight}
              onNavigateZone={(target) => {
                if (target === 'racing') startRace();
                else if (target === 'test') startTest();
                else setActive(target);
              }}
              onDiscoverBiome={handleDiscoverBiome}
              onEarnDriftCredits={handleEarnDriftCredits}
              onEarnDiscoveryXp={handleEarnDiscoveryXp}
            />
          )}

          {/* Mathematical 3D Car Part-Joining Assembly */}
          {isMathAssembly && (
            <MathCarAssemblyView
              design={playerDesign}
              joinedPartIds={joinedPartIds}
              onJoinPart={handleJoinAssemblyPart}
              onResetAssembly={handleResetAssembly}
              onDriveCar={() => setActive('world')}
              onOpenWorkshop={() => setActive('builder')}
            />
          )}

          {/* CBSE Class 9-12 5-World 3D Simulation Hub */}
          {isCbseWorlds && (
            <CbseWorldsView
              key={cbseClassId}
              completedChapterIds={cbseDoneIds}
              onCompleteChapter={handleCompleteCbseChapter}
              initialClassId={cbseClassId}
            />
          )}

          {/* Tinkercad-Style 3D Creator Studio */}
          {isCreatorStudio && <CreatorStudioView />}

          {/* 3D Garage, Test Track & Circuit Race */}
          {is3DTrackView && (
            <div className="w-full h-full">
              {webglUnavailable ? (
                <div className="h-full w-full flex flex-col items-center justify-center px-6 text-center bg-[#07111f]">
                  <h1 className="font-display text-2xl font-semibold text-white mb-2">3D Viewport Unavailable</h1>
                  <button
                    onClick={() => setActive('tuning')}
                    className="px-4 py-2 rounded-lg bg-[#078bdc] text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Car Tuning
                  </button>
                </div>
              ) : (
                <MathverseViewport
                  mode={viewportMode}
                  trackId={trackId}
                  envCondition={envCondition}
                  totalLaps={totalLaps}
                  raceCamera={raceCamera}
                  playerDesign={playerDesign}
                  rivalDesign={selectedRival.design}
                  showAirflow={showAirflow}
                  showCutaway={showCutaway}
                  showExploded={showExploded}
                  showRacingLine={showRacingLine}
                  autoDriveTest={autoDriveTest}
                  cameraPreset={cameraPreset}
                  raceSignal={raceSignal}
                  touchInputRef={touchInputRef}
                  onTelemetry={handleTelemetry}
                  onRaceFinish={handleRaceFinish}
                  onWebGLFallback={() => setWebglUnavailable(true)}
                />
              )}
            </div>
          )}

          {/* 3D Car Construction Workshop Overlay */}
          {active === 'builder' && (
            <GarageDock
              design={playerDesign}
              stats={playerStats}
              trackId={trackId}
              envCondition={envCondition}
              totalLaps={totalLaps}
              blueprints={blueprints}
              cameraPreset={cameraPreset}
              showAirflow={showAirflow}
              showCutaway={showCutaway}
              showExploded={showExploded}
              unlockedPartIds={progress.unlockedPartIds}
              onChange={updateDesign}
              onTrackChange={setTrackId}
              onEnvChange={setEnvCondition}
              onLapsChange={setTotalLaps}
              onSaveBlueprint={handleSaveBlueprint}
              onDeleteBlueprint={handleDeleteBlueprint}
              onLoadPreset={loadPreset}
              onCameraPreset={setCameraPreset}
              onToggleAirflow={() => setShowAirflow((v) => !v)}
              onToggleCutaway={() => setShowCutaway((v) => !v)}
              onToggleExploded={() => setShowExploded((v) => !v)}
              onDriveMyCar={startTest}
              onOpenMathAssembly={() => setActive('assembly')}
            />
          )}

          {/* First-Person GT Cockpit Overlay */}
          {(active === 'racing' || active === 'test') && raceCamera === 'cockpit' && (
            <CockpitOverlay
              speedKmh={telemetry.speedKmh}
              rpm={telemetry.rpm}
              gear={telemetry.gear}
              fuelPct={telemetry.fuelPct}
              steerInput={telemetry.steerInput}
              minimap={activeMinimap}
              playerXY={telemetry.playerXY}
              accentHex={playerDesign.paintHex}
            />
          )}

          {/* Race Arena & Test Track HUD (.mv-hud without backdrop-filter) */}
          {((active === 'racing' && !raceCityActive) || active === 'test') && (
            <>
              <div className="absolute top-3 left-4 z-20 flex flex-col gap-2 pointer-events-auto">
                {active === 'racing' ? (
                  <div className="mv-hud rounded-lg px-3.5 py-1.5 flex items-center gap-3">
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-3xl font-bold text-white leading-none">
                        {telemetry.position}
                      </span>
                      <span className="text-xs font-medium text-sky-300/80">/ {telemetry.totalCars}</span>
                    </div>
                    <div className="h-7 w-px bg-sky-400/25" />
                    <div>
                      <div className="text-[9px] tracking-wider uppercase text-sky-300/80">Lap</div>
                      <div className="font-mono-num text-sm font-bold text-white leading-tight">
                        {telemetry.lap} / {telemetry.totalLaps}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mv-hud rounded-lg px-3.5 py-2 flex items-center gap-4 text-xs">
                    <div>
                      <div className="text-[9px] uppercase text-sky-300/80">0–100</div>
                      <div className="font-mono-num text-sm font-bold text-sky-300">
                        {telemetry.zeroTo100Measured !== null ? `${telemetry.zeroTo100Measured} s` : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-sky-300/80">Peak</div>
                      <div className="font-mono-num text-sm font-bold text-white">
                        {telemetry.topSpeedMeasured} km/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-sky-300/80">Lat G</div>
                      <div className="font-mono-num text-sm font-bold text-emerald-300">
                        {telemetry.lateralG.toFixed(2)} G
                      </div>
                    </div>
                  </div>
                )}

                {active === 'racing' && telemetry.standings.length > 0 && (
                  <div className="hidden sm:flex flex-col gap-0.5 w-48">
                    {telemetry.standings.map((s) => (
                      <div
                        key={s.id}
                        className={`flex items-center justify-between px-2.5 py-1 rounded text-[11px] border ${
                          s.isPlayer
                            ? 'bg-sky-600 text-white border-sky-300 font-semibold'
                            : 'bg-[#07132b]/92 text-slate-100 border-sky-400/20'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-num w-3 text-center">{s.position}</span>
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                          <span className="truncate">{s.name}</span>
                        </div>
                        <span className="font-mono-num text-[10px] ml-1">
                          {s.position === 1 ? 'LEAD' : `+${s.gapS.toFixed(2)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-0.5 mv-hud rounded-md p-0.5 w-fit">
                  {(['gp', 'apex', 'oval', 'alpine', 'coastal'] as TrackId[]).map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        setTrackId(id);
                        setRaceCityActive(false);
                      }}
                      className={`px-1.5 py-0.5 text-[10px] font-medium rounded uppercase cursor-pointer ${
                        !raceCityActive && trackId === id
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {id}
                    </button>
                  ))}
                  {active === 'racing' && (
                    <button
                      onClick={() => setRaceCityActive(true)}
                      className={`px-1.5 py-0.5 text-[10px] font-medium rounded uppercase cursor-pointer ${
                        raceCityActive
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      city
                    </button>
                  )}
                </div>
              </div>

              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                <div className="mv-hud rounded-md px-4 py-1 font-mono-num text-sm font-semibold tracking-wider text-sky-100">
                  {formatRaceTimer(telemetry.elapsedS)}
                </div>
              </div>

              <div className="absolute top-3 right-4 z-20 pointer-events-none flex flex-col items-end gap-2">
                <div className="flex items-start gap-2">
                  {active === 'test' && (
                    <div className="hidden md:block mv-hud rounded-xl px-3.5 py-2.5 w-40 text-[11px] space-y-1">
                      <div className="text-[9px] font-semibold uppercase tracking-wider text-sky-300 border-b border-sky-400/20 pb-1">
                        Live Physics
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-200">Downforce</span>
                        <span className="font-mono-num text-white font-semibold">{telemetry.downforceN} N</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-200">Drag</span>
                        <span className="font-mono-num text-white font-semibold">{telemetry.dragN} N</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-200">Grip μ</span>
                        <span className="font-mono-num text-emerald-300 font-semibold">{playerDesign.tireGrip.toFixed(2)}</span>
                      </div>
                    </div>
                  )}
                  <TrackMinimap
                    minimap={activeMinimap}
                    playerXY={telemetry.playerXY}
                    rivalXY={telemetry.rivalXY}
                    rivalsXY={telemetry.rivalsXY}
                    showRival={active === 'racing'}
                    cornerRadius={telemetry.cornerRadius}
                    playerColor={playerDesign.paintHex}
                    rivalColor={selectedRival.design.paintHex}
                    variant="gt"
                  />
                </div>
                {active === 'test' && showTestTelemetry && (
                  <div className="hidden md:block pointer-events-auto w-[372px] max-w-[92vw]">
                    <TelemetryChartPanel
                      compact
                      points={testTelemetryHistory}
                      title="Live Track Telemetry"
                      subtitle="Real-time speed, RPM & G-forces"
                      emptyHint="Press ↑ / W or switch to Auto to stream telemetry."
                      onReset={() => setTestTelemetryHistory([])}
                    />
                  </div>
                )}
              </div>

              {active === 'racing' && telemetry.countdown > 0 && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20">
                  <div className="font-display text-8xl font-bold text-sky-300">
                    {telemetry.countdown}
                  </div>
                </div>
              )}

              <div className="absolute bottom-3 left-4 z-20 flex flex-col items-start gap-1.5">
                {!autoDriveTest && (
                  <div className="flex items-center gap-1.5 mv-hud rounded-lg p-1">
                    <button
                      onPointerDown={() => setTouchKey('left', true)}
                      onPointerUp={() => setTouchKey('left', false)}
                      onPointerLeave={() => setTouchKey('left', false)}
                      className="px-3 py-1.5 rounded bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Left
                    </button>
                    <button
                      onPointerDown={() => setTouchKey('down', true)}
                      onPointerUp={() => setTouchKey('down', false)}
                      onPointerLeave={() => setTouchKey('down', false)}
                      className="px-3 py-1.5 rounded bg-rose-950 text-rose-200 text-xs font-semibold cursor-pointer"
                    >
                      Brake
                    </button>
                    <button
                      onPointerDown={() => setTouchKey('up', true)}
                      onPointerUp={() => setTouchKey('up', false)}
                      onPointerLeave={() => setTouchKey('up', false)}
                      className="px-3.5 py-1.5 rounded bg-sky-500 text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      Gas
                    </button>
                    <button
                      onPointerDown={() => setTouchKey('right', true)}
                      onPointerUp={() => setTouchKey('right', false)}
                      onPointerLeave={() => setTouchKey('right', false)}
                      className="px-3 py-1.5 rounded bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Right
                    </button>
                  </div>
                )}
              </div>

              {raceCamera !== 'cockpit' && (() => {
                const rpmRatio = Math.min(1, telemetry.rpm / MAX_ENGINE_RPM);
                const arcRadius = 42;
                const arcCirc = 2 * Math.PI * arcRadius * 0.75;
                const arcOffset = arcCirc * (1 - rpmRatio);
                const arcColor = rpmRatio > 0.88 ? '#f43f5e' : rpmRatio > 0.72 ? '#f59e0b' : '#38bdf8';
                return (
                  <div className="hidden md:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-20 items-end gap-2.5 mv-hud rounded-2xl px-3 py-1.5">
                    <div className="flex flex-col items-center gap-0.5 pb-1">
                      <div className="w-2 h-12 bg-[#0d1c36] rounded-sm overflow-hidden flex items-end">
                        <div className="w-full bg-rose-500" style={{ height: `${Math.round(telemetry.brake * 100)}%` }} />
                      </div>
                      <span className="text-[7px] font-mono-num text-rose-300">BRK</span>
                    </div>
                    <div className="relative w-[100px] h-[88px] flex items-center justify-center">
                      <svg viewBox="0 0 104 104" className="w-[100px] h-[100px]">
                        <circle
                          cx="52" cy="52" r={arcRadius} fill="none"
                          stroke="rgba(56, 189, 248, 0.16)" strokeWidth="5.5"
                          strokeDasharray={`${arcCirc} ${2 * Math.PI * arcRadius}`} strokeLinecap="round"
                          transform="rotate(135 52 52)"
                        />
                        <circle
                          cx="52" cy="52" r={arcRadius} fill="none"
                          stroke={arcColor} strokeWidth="5.5"
                          strokeDasharray={`${arcCirc} ${2 * Math.PI * arcRadius}`} strokeDashoffset={arcOffset}
                          strokeLinecap="round" transform="rotate(135 52 52)"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
                        <span className="font-display text-2xl font-bold text-white leading-none tabular-nums">
                          {telemetry.speedKmh}
                        </span>
                        <span className="text-[8px] text-sky-300 mt-0.5">km/h</span>
                        <span className="font-display text-xs font-bold text-sky-200 px-1.5 rounded bg-sky-500/20 border border-sky-400/40 mt-0.5">
                          {telemetry.gear}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 pb-1">
                      <div className="w-2 h-12 bg-[#0d1c36] rounded-sm overflow-hidden flex items-end">
                        <div className="w-full bg-emerald-400" style={{ height: `${Math.round(telemetry.throttle * 100)}%` }} />
                      </div>
                      <span className="text-[7px] font-mono-num text-emerald-300">THR</span>
                    </div>
                  </div>
                );
              })()}

              <div className="absolute bottom-3 right-4 z-20 flex flex-col items-end gap-1.5">
                <div className="flex items-center gap-1 mv-hud rounded-lg p-1">
                  {(['chase', 'cockpit', 'hood', 'aerial'] as RaceCameraMode[]).map((cam) => (
                    <button
                      key={cam}
                      onClick={() => setRaceCamera(cam)}
                      className={`px-2 py-1 text-[10px] font-medium rounded capitalize cursor-pointer ${
                        raceCamera === cam ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cam}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShowRacingLine((v) => !v)}
                    className={`px-2 py-1 text-[10px] font-medium rounded border cursor-pointer ${
                      showRacingLine
                        ? 'bg-sky-950/90 border-sky-400/70 text-sky-200'
                        : 'bg-[#07132b]/90 border-sky-400/20 text-slate-300'
                    }`}
                  >
                    Line {showRacingLine ? 'On' : 'Off'}
                  </button>
                  <button
                    onClick={() => setAutoDriveTest((v) => !v)}
                    className="px-2 py-1 text-[10px] font-medium rounded border bg-[#07132b]/90 border-sky-400/20 text-emerald-300 cursor-pointer"
                  >
                    {autoDriveTest ? 'Auto' : 'Manual'}
                  </button>
                  {active === 'test' && (
                    <button
                      onClick={() => setShowTestTelemetry((v) => !v)}
                      className={`hidden md:inline-flex px-2 py-1 text-[10px] font-medium rounded border cursor-pointer ${
                        showTestTelemetry
                          ? 'bg-sky-950/90 border-sky-400/70 text-sky-200'
                          : 'bg-[#07132b]/90 border-sky-400/20 text-slate-300'
                      }`}
                    >
                      Telemetry {showTestTelemetry ? 'On' : 'Off'}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setTestTelemetryHistory([]);
                      setRaceSignal((s) => s + 1);
                    }}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded bg-[#07132b]/90 border border-sky-400/20 text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Dedicated Open-World City Driving & 3D Garage */}
          {isFullBleedCity && (
            <div className="w-full h-full">
              {active === 'drivegarage' ? (
                <DriveGarageGame />
              ) : (
                <OpenWorldCityView
                  embeddedInRaceArena={isRaceCityView}
                  onSelectTrack={(id) => {
                    setTrackId(id);
                    setRaceCityActive(false);
                  }}
                />
              )}
            </div>
          )}

          {/* Non-3D Dashboard Screens */}
          {!is3DTrackView && !isFullBleedCity && !isOpenWorld3D && !isMathAssembly && !isCbseWorlds && !isCreatorStudio && (
            <div className="w-full h-full overflow-hidden">
              <ScreenContent
                active={active}
                onNavigate={handleNavigate}
                playerDesign={playerDesign}
                playerStats={playerStats}
                blueprints={blueprints}
                history={history}
                latestResult={latestResult}
                rivalDesign={selectedRival.design}
                rivalStats={rivalStats}
                trackId={trackId}
                envCondition={envCondition}
                totalLaps={totalLaps}
                showAirflow={showAirflow}
                showCutaway={showCutaway}
                showRacingLine={showRacingLine}
                progress={progress}
                snapshot={progressionSnapshot}
                onChangeDesign={updateDesign}
                onLoadPreset={loadPreset}
                onSaveBlueprint={handleSaveBlueprint}
                onDeleteBlueprint={handleDeleteBlueprint}
                onClearHistory={handleClearHistory}
                onStartRace={startRace}
                onStartTest={startTest}
                onTrackChange={setTrackId}
                onEnvChange={setEnvCondition}
                onLapsChange={setTotalLaps}
                onToggleAirflow={() => setShowAirflow((v) => !v)}
                onToggleCutaway={() => setShowCutaway((v) => !v)}
                onToggleLine={() => setShowRacingLine((v) => !v)}
                onUpdateSettings={handleUpdateSettings}
                onSolveMath={handleSolveMath}
                onFinishTimedMath={handleFinishTimedMath}
                onLaunchMultiplayerRace={(tId) => {
                  setTrackId(tId);
                  startRace();
                }}
                gmailToken={gmailToken}
                userEmail={fbUser?.email ?? null}
                onGoogleSignIn={handleGoogleSignIn}
                onGmailTokenExpired={handleGmailTokenExpired}
                cbseDoneIds={cbseDoneIds}
                onSelectCbseClass={(cls) => {
                  setCbseClassId(cls);
                  handleNavigate('cbse');
                }}
              />
            </div>
          )}
        </div>
      </div>

      {showLoginModal && (
        <LoginModal
          onSuccess={() => {
            setShowLoginModal(false);
          }}
        />
      )}
    </div>
  );
}
