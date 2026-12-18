import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Building2,
  Car,
  ChevronRight,
  Compass,
  FlaskConical,
  Gauge,
  MapPin,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Wrench,
} from 'lucide-react';
import mvOpenWorldImg from '../assets/images/mv_open_world_1797407690563.jpg';
import mvRoboticsImg from '../assets/images/mv_robotics_lab_1797407721735.jpg';
import {
  AI_RIVALS,
  CAR_PRESETS,
  CarDesign,
  ComputedCarStats,
  ENV_CONDITIONS,
  EnvConditionId,
  generateOptimizationInsights,
  RaceResultSummary,
  TRACK_MAPS,
  TrackId,
} from '../math/carPhysics';
import {
  appendTelemetrySample,
  simulateTuningPullSeries,
  stepTuningSim,
  TelemetryPoint,
  TuningSimRunner,
} from '../math/telemetry';
import { SavedBlueprint } from '../math/storage';
import { PerformanceRadar } from './PerformanceRadar';
import { TelemetryChartPanel } from './TelemetryChartPanel';

export type ShellScreenId =
  | 'home'
  | 'world'
  | 'builder'
  | 'assembly'
  | 'tuning'
  | 'racing'
  | 'test'
  | 'math'
  | 'challenges'
  | 'mission'
  | 'bridge'
  | 'rocket'
  | 'city'
  | 'robotics'
  | 'multiplayer'
  | 'leaderboard'
  | 'inventory'
  | 'assistant'
  | 'profile'
  | 'gmail'
  | 'cbse'
  | 'toolkit'
  | 'certificate'
  | 'citydrive'
  | 'drivegarage'
  | 'creator'
  | 'settings';

export const OpenWorldView: React.FC<{ onNavigate: (id: ShellScreenId) => void }> = ({ onNavigate }) => {
  const markers: {
    id: ShellScreenId;
    name: string;
    top: string;
    left: string;
    color: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'racing', name: 'Racing Arena', top: '34%', left: '72%', color: 'bg-rose-500', icon: Trophy },
    { id: 'builder', name: 'Car Workshop', top: '32%', left: '50%', color: 'bg-sky-500', icon: Wrench },
    { id: 'bridge', name: 'Bridge Builder', top: '33%', left: '24%', color: 'bg-emerald-500', icon: Building2 },
    { id: 'rocket', name: 'Rocket Launch', top: '69%', left: '20%', color: 'bg-amber-500', icon: Rocket },
    { id: 'test', name: 'Test Track', top: '76%', left: '54%', color: 'bg-indigo-500', icon: Gauge },
    { id: 'city', name: 'Smart City', top: '48%', left: '47%', color: 'bg-cyan-500', icon: MapPin },
    { id: 'math', name: 'Math Lab', top: '57%', left: '34%', color: 'bg-purple-500', icon: FlaskConical },
    { id: 'robotics', name: 'Robotics Lab', top: '56%', left: '74%', color: 'bg-blue-500', icon: Bot },
  ];

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-[#1d6fa8] shadow-[0_16px_48px_rgba(2,8,23,0.7)] aspect-[16/9] max-h-[540px] w-full">
        <img
          src={mvOpenWorldImg}
          alt="MATHVERSE Open World Engineering Island"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050f24]/75 via-transparent to-[#050f24]/25 pointer-events-none" />

        {markers.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              onClick={() => onNavigate(m.id)}
              style={{ top: m.top, left: m.left }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#07152e]/92 hover:bg-sky-500 border border-sky-300/70 text-white text-[11px] font-semibold shadow-[0_6px_20px_rgba(0,0,0,0.65)] transition-all hover:scale-105 cursor-pointer whitespace-nowrap"
            >
              <span className={`w-5 h-5 rounded-full ${m.color} flex items-center justify-center shrink-0`}>
                <Icon className="w-3 h-3 text-white" />
              </span>
              {m.name}
            </button>
          );
        })}

        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs pointer-events-none">
          <div className="mv-glass rounded-lg px-3 py-1.5 flex items-center gap-2 text-sky-200 font-semibold">
            <Compass className="w-4 h-4 text-sky-300" />
            Click any landmark pin to enter
          </div>
          <div className="mv-glass rounded-lg px-3 py-1.5 text-slate-200 font-mono-num text-[11px]">
            Explore · Build · Compete
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {markers.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={`card-${m.id}`}
              onClick={() => onNavigate(m.id)}
              className="mv-glass hover:border-sky-400 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">{m.name}</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const TuningView: React.FC<{
  design: CarDesign;
  stats: ComputedCarStats;
  envCondition?: EnvConditionId;
  onChange: (patch: Partial<CarDesign>) => void;
  onDrive: () => void;
}> = ({ design, stats, envCondition = 'dry', onChange, onDrive }) => {
  const [liveSweep, setLiveSweep] = useState(true);
  const runnerRef = useRef<TuningSimRunner | null>(null);
  const [simPoints, setSimPoints] = useState<TelemetryPoint[]>(() => {
    const initial = simulateTuningPullSeries(design, envCondition, 46, 0.2);
    runnerRef.current = initial.runner;
    return initial.points;
  });

  // Reseed pull trace immediately when vehicle parameters or surface change
  useEffect(() => {
    const seeded = simulateTuningPullSeries(design, envCondition, 46, 0.2);
    runnerRef.current = seeded.runner;
    setSimPoints(seeded.points);
  }, [design, envCondition]);

  // Stream live telemetry samples over time while active
  useEffect(() => {
    if (!liveSweep) return;
    const id = window.setInterval(() => {
      if (!runnerRef.current) return;
      const pt = stepTuningSim(runnerRef.current, design, 0.2, envCondition);
      setSimPoints((prev) => appendTelemetrySample(prev, pt, 56));
    }, 180);
    return () => window.clearInterval(id);
  }, [liveSweep, design, envCondition]);

  const handleResetPull = () => {
    const seeded = simulateTuningPullSeries(design, envCondition, 12, 0.2);
    runnerRef.current = seeded.runner;
    setSimPoints(seeded.points);
  };

  const sliders: {
    label: string;
    key: keyof CarDesign;
    val: number;
    min: number;
    max: number;
    step: number;
    unit: string;
    hint: string;
  }[] = [
    { label: 'Gear Ratio (G)', key: 'gearRatio', val: design.gearRatio, min: 2.4, max: 5.2, step: 0.05, unit: ':1', hint: `1st Force: ${stats.wheelForce1st.toLocaleString()} N` },
    { label: 'Wheel Radius (r)', key: 'wheelRadius', val: design.wheelRadius, min: 0.24, max: 0.44, step: 0.01, unit: 'm', hint: `C = 2πr = ${stats.wheelCircumference.toFixed(3)} m` },
    { label: 'Spoiler Angle (θ)', key: 'spoilerAngle', val: design.spoilerAngle, min: 0, max: 45, step: 1, unit: '°', hint: `Downforce @200: ${stats.downforceAt200} N` },
    { label: 'Aero Drag (Cd)', key: 'aeroDragCd', val: design.aeroDragCd, min: 0.22, max: 0.52, step: 0.01, unit: 'Cd', hint: `Drag @200: ${stats.dragForceAt200} N` },
    { label: 'Tire Grip (μ)', key: 'tireGrip', val: design.tireGrip, min: 0.9, max: 1.55, step: 0.01, unit: 'μ', hint: `R60 Corner: ${stats.cornerSpeedR60Kmh} km/h` },
    { label: 'Engine Power (P)', key: 'enginePower', val: design.enginePower, min: 180, max: 720, step: 10, unit: 'kW', hint: `Peak Torque: ${stats.peakTorqueNm} Nm` },
    { label: 'Weight Reduction', key: 'weightReduction', val: design.weightReduction, min: 0, max: 380, step: 10, unit: 'kg', hint: `Wet Mass: ${stats.totalMass} kg` },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-5 mv-glass rounded-2xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-sky-300" />
            Live Vehicle Parameters
          </h2>
          <button
            onClick={() =>
              onChange({
                wheelRadius: CAR_PRESETS.optimal.wheelRadius,
                gearRatio: CAR_PRESETS.optimal.gearRatio,
                spoilerAngle: CAR_PRESETS.optimal.spoilerAngle,
                aeroDragCd: CAR_PRESETS.optimal.aeroDragCd,
                tireGrip: CAR_PRESETS.optimal.tireGrip,
                weightReduction: CAR_PRESETS.optimal.weightReduction,
                fuelTank: CAR_PRESETS.optimal.fuelTank,
              })
            }
            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            Auto-Optimize
          </button>
        </div>

        <div className="space-y-3">
          {sliders.map((s) => (
            <label key={s.key} className="block space-y-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-slate-200 font-medium">{s.label}</span>
                <span className="font-mono-num text-sky-300 font-semibold">
                  {s.val.toFixed(s.step < 0.1 ? (s.step < 0.01 ? 3 : 2) : s.step < 1 ? 1 : 0)} {s.unit}
                </span>
              </div>
              <input
                type="range"
                className="mv-slider"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.val}
                onChange={(e) => onChange({ [s.key]: parseFloat(e.target.value) } as Partial<CarDesign>)}
              />
              <div className="text-[10px] font-mono-num text-slate-400">{s.hint}</div>
            </label>
          ))}
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="mv-glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-[170px]">
              <div className="text-[10px] uppercase tracking-wider text-sky-300/80">Performance Prediction</div>
              <h3 className="font-display text-lg font-bold text-white">{design.name}</h3>
              <button
                onClick={onDrive}
                className="mt-3 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                Test Tune on Track
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1 text-xs">
              <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-400">Top Speed</div>
                <div className="font-mono-num text-base font-bold text-sky-300">{stats.topSpeedKmh} <span className="text-[10px] font-normal">km/h</span></div>
              </div>
              <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-400">0–100 km/h</div>
                <div className="font-mono-num text-base font-bold text-white">{stats.zeroTo100s} <span className="text-[10px] font-normal">s</span></div>
              </div>
              <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-400">L/D Ratio</div>
                <div className="font-mono-num text-base font-bold text-indigo-300">{stats.ldRatio}</div>
              </div>
              <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-400">Pred. Lap</div>
                <div className="font-mono-num text-base font-bold text-emerald-300">{stats.estimatedLapTimeS.toFixed(1)} <span className="text-[10px] font-normal">s</span></div>
              </div>
            </div>

            <PerformanceRadar stats={stats} />
          </div>
        </div>

        <TelemetryChartPanel
          points={simPoints}
          title="Live Dyno & Cornering Telemetry"
          subtitle="Real-time launch, gear shifts, braking & lateral G curves for your active tune"
          compact
          isLive={liveSweep}
          onToggleLive={() => setLiveSweep((v) => !v)}
          onReset={handleResetPull}
        />
      </div>
    </div>
  );
};

export const RoboticsLabView: React.FC = () => {
  const [theta1, setTheta1] = useState(52);
  const [theta2, setTheta2] = useState(-34);
  const [gripperClosed, setGripperClosed] = useState(false);
  const [autoCycle, setAutoCycle] = useState(false);
  const [cycleT, setCycleT] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!autoCycle) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setCycleT((prev) => {
        const next = (prev + dt * 0.28) % 1;
        // Smooth pick-and-place motion between left pickup and right bin
        const wave = Math.sin(next * Math.PI * 2);
        const s1 = 92 + wave * 42;
        const s2 = -52 + Math.cos(next * Math.PI * 2) * 32;
        setTheta1(Math.round(s1));
        setTheta2(Math.round(s2));
        setGripperClosed(next > 0.22 && next < 0.72);
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [autoCycle]);

  const L1 = 82;
  const L2 = 66;
  const baseX = 210;
  const baseY = 178;
  const r1 = (theta1 * Math.PI) / 180;
  const r2 = ((theta1 + theta2) * Math.PI) / 180;
  const x1 = baseX + L1 * Math.cos(-r1);
  const y1 = baseY + L1 * Math.sin(-r1);
  const x2 = x1 + L2 * Math.cos(-r2);
  const y2 = y1 + L2 * Math.sin(-r2);
  const carried = autoCycle && gripperClosed;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-[#1d6fa8] shadow-[0_14px_40px_rgba(2,8,23,0.75)]">
        <img
          src={mvRoboticsImg}
          alt="6-axis industrial robotic arm inside engineering laboratory"
          className="w-full h-[310px] sm:h-[340px] object-cover"
        />
        <div className="absolute inset-0 bg-[#040d20]/58" />

        {/* Live Kinematic Robotic Arm Overlay */}
        <svg viewBox="0 0 420 220" className="absolute inset-0 w-full h-full">
          <line x1="20" y1={baseY + 8} x2="400" y2={baseY + 8} stroke="rgba(56,189,248,0.35)" strokeWidth="2" />
          {/* Left pickup & Right drop zone */}
          <rect x="78" y={baseY - 4} width="38" height="12" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
          <text x="80" y={baseY + 21} fill="#7dd3fc" fontSize="9" fontFamily="JetBrains Mono">PICK</text>
          <rect x="304" y={baseY - 4} width="38" height="12" rx="2" fill="#0f172a" stroke="#10b981" strokeWidth="1.2" />
          <text x="306" y={baseY + 21} fill="#6ee7b7" fontSize="9" fontFamily="JetBrains Mono">DROP</text>

          {/* Pedestal */}
          <rect x={baseX - 18} y={baseY - 6} width="36" height="14" rx="3" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />

          {/* Arm Links */}
          <line x1={baseX} y1={baseY} x2={x1} y2={y1} stroke="#38bdf8" strokeWidth="9" strokeLinecap="round" />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#818cf8" strokeWidth="7" strokeLinecap="round" />

          {/* Cargo Block */}
          {carried ? (
            <rect x={x2 - 8} y={y2 + 2} width="16" height="14" rx="2" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.2" />
          ) : (
            <rect
              x={cycleT >= 0.72 ? 315 : 89}
              y={baseY - 18}
              width="16"
              height="14"
              rx="2"
              fill="#f59e0b"
              stroke="#fef3c7"
              strokeWidth="1.2"
            />
          )}

          {/* Joints & Gripper */}
          <circle cx={baseX} cy={baseY} r="7" fill="#0ea5e9" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx={x1} cy={y1} r="6" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
          <circle
            cx={x2}
            cy={y2}
            r={gripperClosed ? 6 : 8}
            fill={gripperClosed ? '#10b981' : '#f43f5e'}
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          <text x={Math.min(300, Math.max(24, x2 + 12))} y={Math.max(24, y2 - 6)} fill="#e0f2fe" fontSize="10.5" fontFamily="JetBrains Mono">
            ({Math.round(x2 - baseX)}, {Math.round(baseY - y2)})
          </text>
        </svg>

        {/* Top HUD */}
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="mv-glass rounded-lg px-3 py-1.5 flex items-center gap-4 font-mono-num">
            <span>θ₁: <strong className="text-sky-300">{theta1}°</strong></span>
            <span>θ₂: <strong className="text-indigo-300">{theta2}°</strong></span>
            <span>Grip: <strong className={gripperClosed ? 'text-emerald-300' : 'text-amber-300'}>{gripperClosed ? 'Closed' : 'Open'}</strong></span>
          </div>
          <div className="mv-glass rounded-full px-3 py-1 text-[11px] font-semibold text-sky-200">
            {autoCycle ? 'AUTO PICK & PLACE' : 'MANUAL CONTROL'}
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAutoCycle((v) => !v)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer shadow-lg"
          >
            {autoCycle ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {autoCycle ? 'Pause Cycle' : 'Run Auto Cycle'}
          </button>
          <button
            onClick={() => setGripperClosed((v) => !v)}
            className="px-3 py-2 rounded-lg mv-glass text-slate-200 hover:text-white text-xs font-medium cursor-pointer"
          >
            {gripperClosed ? 'Open Gripper' : 'Close Gripper'}
          </button>
          <button
            onClick={() => {
              setAutoCycle(false);
              setTheta1(52);
              setTheta2(-34);
              setGripperClosed(false);
              setCycleT(0);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg mv-glass text-slate-200 hover:text-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Controls + Rotation Matrix */}
      <div className="mv-glass rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-7 space-y-4">
          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Shoulder Joint (θ₁)</span>
              <span className="font-mono-num text-sky-300">{theta1}°</span>
            </div>
            <input type="range" className="mv-slider" min={10} max={170} value={theta1} onChange={(e) => { setAutoCycle(false); setTheta1(Number(e.target.value)); }} />
          </label>
          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Elbow Joint (θ₂)</span>
              <span className="font-mono-num text-sky-300">{theta2}°</span>
            </div>
            <input type="range" className="mv-slider" min={-120} max={120} value={theta2} onChange={(e) => { setAutoCycle(false); setTheta2(Number(e.target.value)); }} />
          </label>
        </div>
        <div className="md:col-span-5 bg-[#050e20] border border-sky-400/20 rounded-xl p-3 font-mono-num text-[11px] space-y-1 text-sky-200">
          <div className="text-[10px] text-slate-400 uppercase mb-1">Rotation Matrix R(θ₁)</div>
          <div>[ {Math.cos(r1).toFixed(2)}  {(-Math.sin(r1)).toFixed(2)}  0 ]</div>
          <div>[ {Math.sin(r1).toFixed(2)}   {Math.cos(r1).toFixed(2)}  0 ]</div>
          <div>[  0.00   0.00  1 ]</div>
        </div>
      </div>
    </div>
  );
};

export const InventoryView: React.FC<{
  blueprints: SavedBlueprint[];
  onLoadPreset: (d: CarDesign) => void;
  onDelete: (id: string) => void;
  onSaveCurrent: () => void;
}> = ({ blueprints, onLoadPreset, onDelete, onSaveCurrent }) => (
  <div className="space-y-6">
    <div className="flex items-center justify-between">
      <h2 className="font-display text-lg font-bold text-white">Factory Presets & Saved Blueprints</h2>
      <button
        onClick={onSaveCurrent}
        className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
      >
        Save Current Build
      </button>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Object.entries(CAR_PRESETS).map(([k, preset]) => (
        <button
          key={k}
          onClick={() => onLoadPreset(preset)}
          className="mv-glass hover:border-sky-400 rounded-xl p-4 text-left space-y-2 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-sky-300" />
            <span className="font-display font-bold text-white">{preset.name}</span>
          </div>
          <div className="text-xs font-mono-num text-slate-300">
            {preset.enginePower} kW · G {preset.gearRatio}:1 · θ {preset.spoilerAngle}° · r {preset.wheelRadius}m
          </div>
        </button>
      ))}
      {blueprints.map((bp) => (
        <div key={bp.id} className="mv-glass rounded-xl p-4 flex items-center justify-between gap-3">
          <button onClick={() => onLoadPreset(bp.design)} className="text-left min-w-0 cursor-pointer">
            <div className="font-display font-bold text-sky-300 truncate">{bp.label}</div>
            <div className="text-xs font-mono-num text-slate-400">
              {bp.design.enginePower} kW · G {bp.design.gearRatio}:1
            </div>
          </button>
          <button onClick={() => onDelete(bp.id)} className="text-slate-500 hover:text-rose-400 cursor-pointer">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  </div>
);

export const AdvisorView: React.FC<{ design: CarDesign; stats: ComputedCarStats }> = ({ design, stats }) => {
  const insights = generateOptimizationInsights(design, stats);
  return (
    <div className="space-y-4">
      <div className="mv-glass rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <Bot className="w-5 h-5 text-sky-300" />
          <h2 className="font-display text-lg font-bold text-white">Engineering Diagnostics & Recommendations</h2>
        </div>
        <p className="text-xs text-slate-300">
          Calculated directly from the current vehicle parameters ({design.name}) using the real physics formulas.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insights.map((ins) => (
          <div key={ins.id} className="mv-glass rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">{ins.parameter}</span>
              <span className={`text-xs font-semibold ${ins.status === 'optimal' ? 'text-emerald-400' : ins.status === 'good' ? 'text-sky-300' : 'text-rose-400'}`}>
                {ins.status === 'optimal' ? 'Optimal' : ins.status === 'good' ? 'Balanced' : 'Needs Tuning'}
              </span>
            </div>
            <div className="font-mono-num text-xs text-sky-300">{ins.metric} · {ins.formula}</div>
            <p className="text-xs text-slate-300 leading-relaxed">{ins.explanation}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const LeaderboardView: React.FC<{ history: RaceResultSummary[]; stats: ComputedCarStats; design: CarDesign }> = ({ history, stats, design }) => {
  const rows = [
    { name: `${design.name} (You)`, lap: stats.estimatedLapTimeS, top: stats.topSpeedKmh, isYou: true },
    ...AI_RIVALS.map((r) => ({
      name: r.design.name,
      lap: r.id === 'unoptimized' ? 40.4 : r.id === 'balanced' ? 37.8 : 36.2,
      top: r.design.enginePower > 500 ? 352 : 318,
      isYou: false,
    })),
    ...history.slice(0, 5).map((h) => ({
      name: `${h.playerName} (${h.won ? 'Win' : 'Run'})`,
      lap: Number((h.playerTimeS / 2).toFixed(2)),
      top: h.playerTopSpeedKmh,
      isYou: true,
    })),
  ].sort((a, b) => a.lap - b.lap);

  return (
    <div className="mv-glass rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-sky-400/20 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-white">Circuit Leaderboard</h2>
        <span className="text-xs text-sky-300">Sorted by Lap Time</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-sky-400/15">
            <tr>
              <th className="px-6 py-3">Rank</th>
              <th className="px-4 py-3">Driver / Build</th>
              <th className="px-4 py-3 text-right">Lap Time</th>
              <th className="px-6 py-3 text-right">Top Speed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-400/10 font-mono-num">
            {rows.map((r, i) => (
              <tr key={`${r.name}-${i}`} className={r.isYou ? 'bg-sky-500/15' : ''}>
                <td className="px-6 py-3 text-sky-300 font-bold">#{i + 1}</td>
                <td className="px-4 py-3 font-sans text-white font-medium">{r.name}</td>
                <td className="px-4 py-3 text-right text-slate-200">{r.lap.toFixed(2)} s</td>
                <td className="px-6 py-3 text-right text-slate-300">{r.top} km/h</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  trackId: TrackId;
  envCondition: EnvConditionId;
  totalLaps: number;
  showAirflow: boolean;
  showCutaway: boolean;
  showRacingLine: boolean;
  quality?: 'low' | 'medium' | 'high';
  units?: 'kmh' | 'mph';
  worldWeather?: 'dry' | 'rain' | 'sandstorm';
  dayNight?: 'auto' | 'day' | 'night';
  soundEnabled?: boolean;
  onTrack: (id: TrackId) => void;
  onEnv: (id: EnvConditionId) => void;
  onLaps: (l: number) => void;
  onToggleAirflow: () => void;
  onToggleCutaway: () => void;
  onToggleLine: () => void;
  onQualityChange?: (q: 'low' | 'medium' | 'high') => void;
  onUnitsChange?: (u: 'kmh' | 'mph') => void;
  onWorldWeatherChange?: (w: 'dry' | 'rain' | 'sandstorm') => void;
  onDayNightChange?: (d: 'auto' | 'day' | 'night') => void;
  onToggleSound?: () => void;
}> = ({
  trackId,
  envCondition,
  totalLaps,
  showAirflow,
  showCutaway,
  showRacingLine,
  quality = 'high',
  units = 'kmh',
  worldWeather = 'dry',
  dayNight = 'auto',
  soundEnabled = true,
  onTrack,
  onEnv,
  onLaps,
  onToggleAirflow,
  onToggleCutaway,
  onToggleLine,
  onQualityChange,
  onUnitsChange,
  onWorldWeatherChange,
  onDayNightChange,
  onToggleSound,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl">
    <div className="mv-glass rounded-2xl p-6 space-y-5">
      <div>
        <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Default Circuit</div>
        <div className="flex flex-wrap gap-2">
          {(['gp', 'apex', 'oval', 'alpine', 'coastal'] as TrackId[]).map((id) => (
            <button
              key={id}
              onClick={() => onTrack(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                trackId === id ? 'bg-sky-500 text-slate-950 font-semibold' : 'bg-[#0b1b38] text-slate-300'
              }`}
            >
              {TRACK_MAPS[id].name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Race Arena Weather</div>
        <div className="flex gap-2">
          {(['dry', 'wet', 'desert'] as EnvConditionId[]).map((id) => (
            <button
              key={id}
              onClick={() => onEnv(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                envCondition === id ? 'bg-sky-500 text-slate-950 font-semibold' : 'bg-[#0b1b38] text-slate-300'
              }`}
            >
              {ENV_CONDITIONS[id].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Graphics / LOD</div>
          <div className="flex gap-1.5">
            {(['low', 'medium', 'high'] as const).map((q) => (
              <button
                key={q}
                onClick={() => onQualityChange?.(q)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  quality === q ? 'bg-[#a855f7] text-white' : 'bg-[#0b1b38] text-slate-300'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Speed Units</div>
          <div className="flex gap-1.5">
            {([
              { id: 'kmh', label: 'km/h' },
              { id: 'mph', label: 'mph' },
            ] as const).map((u) => (
              <button
                key={u.id}
                onClick={() => onUnitsChange?.(u.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  units === u.id ? 'bg-sky-500 text-slate-950' : 'bg-[#0b1b38] text-slate-300'
                }`}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Open-World Weather</div>
          <div className="flex gap-1.5">
            {(['dry', 'rain', 'sandstorm'] as const).map((w) => (
              <button
                key={w}
                onClick={() => onWorldWeatherChange?.(w)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  worldWeather === w ? 'bg-[#38bdf8] text-slate-950' : 'bg-[#0b1b38] text-slate-300'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Day / Night Cycle</div>
          <div className="flex gap-1.5">
            {(['auto', 'day', 'night'] as const).map((dn) => (
              <button
                key={dn}
                onClick={() => onDayNightChange?.(dn)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  dayNight === dn ? 'bg-[#f97316] text-white' : 'bg-[#0b1b38] text-slate-300'
                }`}
              >
                {dn}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="text-xs text-slate-400 mb-2 uppercase tracking-wider">Race Laps</div>
        <div className="flex gap-2">
          {[1, 2, 3, 5].map((l) => (
            <button
              key={l}
              onClick={() => onLaps(l)}
              className={`px-4 py-1.5 rounded-lg text-xs font-mono-num font-semibold cursor-pointer ${
                totalLaps === l ? 'bg-sky-500 text-slate-950' : 'bg-[#0b1b38] text-slate-300'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-sky-400/20">
        {[
          { label: 'Garage Airflow Streamlines', on: showAirflow, toggle: onToggleAirflow },
          { label: 'Chassis X-Ray Cutaway', on: showCutaway, toggle: onToggleCutaway },
          { label: 'Track Racing Line Arrows', on: showRacingLine, toggle: onToggleLine },
          { label: 'Synthesized Engine & Race Audio', on: soundEnabled, toggle: onToggleSound ?? (() => {}) },
        ].map((t) => (
          <div key={t.label} className="flex items-center justify-between text-sm">
            <span className="text-slate-200">{t.label}</span>
            <button
              onClick={t.toggle}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                t.on ? 'bg-sky-500 text-slate-950' : 'bg-[#0b1b38] text-slate-400'
              }`}
            >
              {t.on ? 'ON' : 'OFF'}
            </button>
          </div>
        ))}
      </div>
    </div>

    {/* Controls Reference */}
    <div className="mv-glass rounded-2xl p-6 space-y-4">
      <h3 className="font-display text-lg font-bold text-white">Desktop & Mobile Controls</h3>
      <div className="grid grid-cols-1 gap-2.5 text-xs">
        {[
          { key: 'W / A / S / D  or Arrows', desc: 'Accelerate, Reverse/Brake, and Steer' },
          { key: 'Spacebar', desc: 'Handbrake Drift (initiates rear slip angle)' },
          { key: 'Left / Right Shift', desc: 'Nitro Acceleration Boost' },
          { key: 'C', desc: 'Cycle 3D Camera Views (Chase, Cockpit/Hood, Aerial)' },
          { key: 'M', desc: 'Open / Close Interactive Open-World Map' },
          { key: 'E', desc: 'Enter nearby Garage, Race, or Math Challenge Zone' },
          { key: 'R / L', desc: 'Reset Vehicle / Toggle Racing Line Guide' },
        ].map((row) => (
          <div
            key={row.key}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#050e20] border border-sky-400/20"
          >
            <span className="font-mono-num font-bold text-[#38bdf8]">{row.key}</span>
            <span className="text-slate-300 text-right">{row.desc}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400 leading-relaxed">
        On touch screens and mobile viewports, dedicated Steering, Gas, Brake, Handbrake, and Nitro touch pads appear directly over the driving HUD.
      </p>
    </div>
  </div>
);
