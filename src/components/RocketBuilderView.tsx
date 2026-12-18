import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Flame,
  Gauge,
  Play,
  Rocket,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import mvRocketImg from '../assets/images/mv_rocket_launch_1797407693226.jpg';
import {
  BODY_MATERIALS,
  BodyMaterialId,
  computeRocketStats,
  EngineId,
  FIN_STYLES,
  FinStyleId,
  GRAVITY_ENVS,
  GravityBodyId,
  NOSE_CONES,
  NoseConeId,
  ROCKET_ENGINES,
  ROCKET_PRESETS,
  RocketDesign,
  simulateRocketTrajectory,
  TANK_SIZES,
  TankSizeId,
} from '../math/rocketPhysics';

type RocketPartTab = 'nose' | 'body' | 'tank' | 'engine' | 'fins' | 'launch';

const PAINT_SWATCHES = ['#38bdf8', '#f59e0b', '#e2e8f0', '#fb7185', '#10b981', '#a78bfa'];

const PART_TABS: { id: RocketPartTab; label: string }[] = [
  { id: 'nose', label: 'Nose Cone' },
  { id: 'body', label: 'Body Shell' },
  { id: 'tank', label: 'Fuel Tank' },
  { id: 'engine', label: 'Engine' },
  { id: 'fins', label: 'Fins' },
  { id: 'launch', label: 'Paint & Pad' },
];

export const RocketBuilderView: React.FC = () => {
  const [design, setDesign] = useState<RocketDesign>(ROCKET_PRESETS.balanced);
  const [mode, setMode] = useState<'build' | 'test'>('build');
  const [activeTab, setActiveTab] = useState<RocketPartTab>('engine');

  // Test flight state
  const [flightStatus, setFlightStatus] = useState<'ready' | 'countdown' | 'flight' | 'landed' | 'pad_fail'>('ready');
  const [countdown, setCountdown] = useState(0);
  const [pointIdx, setPointIdx] = useState(0);
  const [targetRangeKm, setTargetRangeKm] = useState(12);
  const rafRef = useRef<number | null>(null);

  const stats = useMemo(() => computeRocketStats(design), [design]);
  const trajectory = useMemo(() => simulateRocketTrajectory(design, 0.2), [design]);

  const update = (patch: Partial<RocketDesign>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  // Sync realistic default target when entering test or changing gravity
  const syncTarget = () => {
    const estKm = Math.max(2, Math.round(stats.estimatedRangeM / 1000));
    setTargetRangeKm(estKm);
  };

  // Countdown timer
  useEffect(() => {
    if (flightStatus !== 'countdown') return;
    if (countdown <= 0) {
      if (!stats.canLiftoff) {
        setFlightStatus('pad_fail');
        return;
      }
      setPointIdx(0);
      setFlightStatus('flight');
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 650);
    return () => window.clearTimeout(timer);
  }, [flightStatus, countdown, stats.canLiftoff]);

  // Flight playback animation
  useEffect(() => {
    if (flightStatus !== 'flight') return;
    let last = performance.now();
    let accum = 0;
    const ptsPerSec = Math.max(28, trajectory.length / 5.2);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      accum += dt * ptsPerSec;
      if (accum >= 1) {
        const step = Math.floor(accum);
        accum -= step;
        setPointIdx((prev) => {
          const next = prev + step;
          if (next >= trajectory.length - 1) {
            setFlightStatus('landed');
            return trajectory.length - 1;
          }
          return next;
        });
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [flightStatus, trajectory.length]);

  const resetTest = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setFlightStatus('ready');
    setCountdown(0);
    setPointIdx(0);
  };

  const launchRocket = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPointIdx(0);
    setCountdown(3);
    setFlightStatus('countdown');
  };

  const goToTest = () => {
    syncTarget();
    resetTest();
    setMode('test');
  };

  // Visual rocket proportions in Builder blueprint
  const tankHeightPx = design.tankSize === 'compact' ? 92 : design.tankSize === 'standard' ? 128 : 162;
  const bodyFill =
    design.bodyMaterial === 'carbon' ? '#1e293b' : design.bodyMaterial === 'titanium' ? '#64748b' : '#cbd5e1';
  const engineScale = design.engine === 'solid' ? 0.85 : design.engine === 'cryo' ? 1.05 : 1.28;
  const bodyTopY = 232 - tankHeightPx;

  // TEST MODE RENDER
  if (mode === 'test') {
    const curPt = trajectory[Math.min(pointIdx, trajectory.length - 1)] ?? trajectory[0];
    const maxX = Math.max(stats.estimatedRangeM * 1.18, targetRangeKm * 1200, 3000);
    const maxY = Math.max(stats.estimatedApogeeM * 1.28, 1200);
    const toSX = (x: number) => 34 + (x / maxX) * 356;
    const toSY = (y: number) => 192 - (y / maxY) * 158;

    const previewPts = trajectory
      .filter((_, i) => i % Math.max(1, Math.floor(trajectory.length / 48)) === 0 || i === trajectory.length - 1)
      .map((p) => `${toSX(p.x).toFixed(1)},${toSY(p.y).toFixed(1)}`);

    const activePts = trajectory
      .slice(0, pointIdx + 1)
      .filter((_, i) => i % Math.max(1, Math.floor(pointIdx / 40 + 1)) === 0 || i === pointIdx)
      .map((p) => `${toSX(p.x).toFixed(1)},${toSY(p.y).toFixed(1)}`);

    const headingDeg =
      flightStatus === 'ready' || flightStatus === 'countdown' || flightStatus === 'pad_fail'
        ? -design.launchAngle
        : (-Math.atan2(curPt.vy, Math.max(0.1, curPt.vx)) * 180) / Math.PI;
    const curSpeed = Math.round(Math.hypot(curPt.vx, curPt.vy));
    const targetM = targetRangeKm * 1000;
    const errorM = Math.round(Math.abs(stats.estimatedRangeM - targetM));
    const hitTarget = flightStatus === 'landed' && errorM <= Math.max(800, maxX * 0.08);

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              resetTest();
              setMode('build');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg mv-glass hover:border-sky-400 text-xs font-semibold text-sky-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Rocket Builder
          </button>
          <div className="text-xs text-slate-300 font-mono-num">
            {design.name} · TWR <strong className={stats.canLiftoff ? 'text-emerald-300' : 'text-rose-400'}>{stats.twr}</strong> · Δv <strong className="text-sky-300">{stats.deltaV} m/s</strong> · {GRAVITY_ENVS[design.gravityBody].label}
          </div>
        </div>

        {/* Live Launch Range Viewport */}
        <div className="relative overflow-hidden rounded-2xl border border-[#1d6fa8] shadow-[0_16px_48px_rgba(2,8,23,0.75)]">
          <img
            src={mvRocketImg}
            alt="Orbital launchpad test range"
            className="w-full h-[350px] sm:h-[390px] object-cover"
          />
          <div className="absolute inset-0 bg-[#040d20]/56" />

          <svg viewBox="0 0 420 220" className="absolute inset-0 w-full h-full">
            <line x1="16" y1="192" x2="408" y2="192" stroke="rgba(148,163,184,0.65)" strokeWidth="2" />
            <rect x="24" y="182" width="20" height="10" fill="#64748b" />

            {/* Target landing pad */}
            <rect
              x={toSX(Math.max(0, targetM - maxX * 0.055))}
              y="186"
              width={Math.max(18, (maxX * 0.11 / maxX) * 356)}
              height="8"
              rx="3"
              fill={hitTarget ? '#10b981' : '#f59e0b'}
              opacity="0.88"
            />
            <text x={Math.min(362, toSX(targetM) - 18)} y="209" fill="#fde68a" fontSize="9.5" fontFamily="JetBrains Mono">
              {targetRangeKm} km
            </text>

            {/* Predicted trajectory */}
            {stats.canLiftoff && (
              <polyline
                points={previewPts.join(' ')}
                fill="none"
                stroke="rgba(56,189,248,0.45)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />
            )}

            {/* Active trail */}
            {pointIdx > 0 && (
              <polyline
                points={activePts.join(' ')}
                fill="none"
                stroke={design.paintHex}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            )}

            {/* Live Rocket Icon */}
            <g transform={`translate(${toSX(curPt.x)}, ${toSY(curPt.y)}) rotate(${headingDeg})`}>
              {(flightStatus === 'flight' && curPt.burning) && (
                <polygon points="-16,0 -6,-4.5 -6,4.5" fill="#f97316" />
              )}
              <polygon points="11,0 -6,-4.5 -6,4.5" fill={design.paintHex} stroke="#0f172a" strokeWidth="1" />
            </g>
          </svg>

          {/* Countdown overlay */}
          {flightStatus === 'countdown' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="font-display text-7xl font-bold text-amber-300 drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
                {countdown > 0 ? countdown : 'LIFTOFF!'}
              </div>
            </div>
          )}

          {/* Top Telemetry HUD */}
          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="mv-glass rounded-lg px-3.5 py-2 flex flex-wrap items-center gap-4 font-mono-num">
              <span>Alt: <strong className="text-sky-300">{(curPt.y / 1000).toFixed(2)} km</strong></span>
              <span>Vel: <strong className="text-white">{curSpeed} m/s</strong></span>
              <span>Fuel: <strong className={curPt.fuelPct > 20 ? 'text-emerald-300' : 'text-amber-300'}>{curPt.fuelPct}%</strong></span>
              <span>Range: <strong className="text-amber-300">{(curPt.x / 1000).toFixed(2)} km</strong></span>
              <span>T+{curPt.t.toFixed(1)}s</span>
            </div>
            <div
              className={`px-3 py-1.5 rounded-full font-semibold text-[11px] border ${
                hitTarget
                  ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                  : flightStatus === 'pad_fail'
                  ? 'bg-rose-500/35 border-rose-400 text-rose-200'
                  : flightStatus === 'landed'
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : 'bg-[#07152e]/85 border-sky-400/30 text-sky-200'
              }`}
            >
              {hitTarget
                ? 'TARGET HIT!'
                : flightStatus === 'pad_fail'
                ? 'TWR TOO LOW — NO LIFTOFF'
                : flightStatus === 'landed'
                ? `LANDED (${(errorM / 1000).toFixed(1)} km off)`
                : flightStatus === 'flight'
                ? curPt.burning
                  ? 'ENGINE BURNING'
                  : 'COASTING (MECO)'
                : 'READY FOR LAUNCH'}
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={launchRocket}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs cursor-pointer shadow-lg"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Launch Rocket
              </button>
              <button
                onClick={resetTest}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg mv-glass text-slate-200 hover:text-white text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                onClick={() => {
                  resetTest();
                  setTargetRangeKm(Math.max(2, Math.round((stats.estimatedRangeM / 1000) * (0.65 + Math.random() * 0.7))));
                }}
                className="px-3 py-2 rounded-lg mv-glass text-sky-200 hover:text-white text-xs font-medium cursor-pointer"
              >
                New Target
              </button>
            </div>
            <div className="mv-glass rounded-lg px-3 py-1.5 font-mono-num text-[11px] text-sky-200">
              Peak {(stats.estimatedApogeeM / 1000).toFixed(1)} km · Burn {stats.burnTimeS}s
            </div>
          </div>
        </div>
      </div>
    );
  }

  // BUILD MODE — 3-COLUMN ROCKET BUILDER (Mirrors Car Builder!)
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* Left Panel: Component Categories */}
      <aside className="xl:col-span-3 mv-glass rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-display font-bold text-sm">
            <Wrench className="w-4 h-4 text-sky-300" />
            Rocket Components
          </div>
        </div>

        <div className="space-y-1">
          {PART_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#103456] border-sky-400/70 text-white'
                  : 'border-transparent text-slate-300 hover:bg-sky-500/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Active Part Options */}
        <div className="pt-3 border-t border-sky-400/20 space-y-2">
          {activeTab === 'nose' &&
            (Object.keys(NOSE_CONES) as NoseConeId[]).map((id) => (
              <button
                key={id}
                onClick={() => update({ noseCone: id })}
                className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                  design.noseCone === id ? 'bg-sky-500/25 border-sky-400 text-white' : 'bg-[#061229] border-sky-400/15 text-slate-300'
                }`}
              >
                <div className="font-semibold">{NOSE_CONES[id].label}</div>
                <div className="text-[10px] font-mono-num text-sky-300 mt-0.5">
                  {NOSE_CONES[id].massKg} kg · Cd {NOSE_CONES[id].cd}
                </div>
              </button>
            ))}

          {activeTab === 'body' &&
            (Object.keys(BODY_MATERIALS) as BodyMaterialId[]).map((id) => (
              <button
                key={id}
                onClick={() => update({ bodyMaterial: id })}
                className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                  design.bodyMaterial === id ? 'bg-sky-500/25 border-sky-400 text-white' : 'bg-[#061229] border-sky-400/15 text-slate-300'
                }`}
              >
                <div className="font-semibold">{BODY_MATERIALS[id].label}</div>
                <div className="text-[10px] font-mono-num text-sky-300 mt-0.5">
                  {BODY_MATERIALS[id].massKg} kg · {BODY_MATERIALS[id].strengthLabel}
                </div>
              </button>
            ))}

          {activeTab === 'tank' &&
            (Object.keys(TANK_SIZES) as TankSizeId[]).map((id) => (
              <button
                key={id}
                onClick={() => update({ tankSize: id })}
                className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                  design.tankSize === id ? 'bg-sky-500/25 border-sky-400 text-white' : 'bg-[#061229] border-sky-400/15 text-slate-300'
                }`}
              >
                <div className="font-semibold">{TANK_SIZES[id].label}</div>
                <div className="text-[10px] font-mono-num text-sky-300 mt-0.5">
                  Fuel {TANK_SIZES[id].fuelMassKg} kg · Dry {TANK_SIZES[id].dryMassKg} kg
                </div>
              </button>
            ))}

          {activeTab === 'engine' &&
            (Object.keys(ROCKET_ENGINES) as EngineId[]).map((id) => (
              <button
                key={id}
                onClick={() => update({ engine: id })}
                className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                  design.engine === id ? 'bg-sky-500/25 border-sky-400 text-white' : 'bg-[#061229] border-sky-400/15 text-slate-300'
                }`}
              >
                <div className="font-semibold">{ROCKET_ENGINES[id].label}</div>
                <div className="text-[10px] font-mono-num text-sky-300 mt-0.5">
                  {ROCKET_ENGINES[id].thrustKN} kN · Isp {ROCKET_ENGINES[id].ispS} s
                </div>
              </button>
            ))}

          {activeTab === 'fins' &&
            (Object.keys(FIN_STYLES) as FinStyleId[]).map((id) => (
              <button
                key={id}
                onClick={() => update({ fins: id })}
                className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                  design.fins === id ? 'bg-sky-500/25 border-sky-400 text-white' : 'bg-[#061229] border-sky-400/15 text-slate-300'
                }`}
              >
                <div className="font-semibold">{FIN_STYLES[id].label}</div>
                <div className="text-[10px] font-mono-num text-sky-300 mt-0.5">
                  {FIN_STYLES[id].massKg} kg · +{FIN_STYLES[id].stabilityAdd} stab
                </div>
              </button>
            ))}

          {activeTab === 'launch' && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="text-slate-400 mb-1.5">Hull Paint</div>
                <div className="flex gap-2">
                  {PAINT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => update({ paintHex: hex })}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${design.paintHex === hex ? 'border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-300">Launch Angle</span>
                  <span className="font-mono-num text-sky-300">{design.launchAngle}°</span>
                </div>
                <input
                  type="range"
                  className="mv-slider"
                  min={25}
                  max={86}
                  value={design.launchAngle}
                  onChange={(e) => update({ launchAngle: Number(e.target.value) })}
                />
              </label>
              <div>
                <div className="text-slate-400 mb-1.5">Gravity</div>
                <div className="flex gap-1.5">
                  {(Object.keys(GRAVITY_ENVS) as GravityBodyId[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => update({ gravityBody: g })}
                      className={`flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        design.gravityBody === g ? 'bg-sky-500 text-slate-950' : 'bg-[#061229] text-slate-300'
                      }`}
                    >
                      {GRAVITY_ENVS[g].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Presets */}
        <div className="pt-3 border-t border-sky-400/20 space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Presets</div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(ROCKET_PRESETS).map(([k, p]) => (
              <button
                key={k}
                onClick={() => setDesign({ ...p })}
                className="px-2 py-1 rounded bg-[#07152e] hover:bg-[#103456] border border-sky-400/20 text-[10px] text-sky-200 cursor-pointer"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Center Stage: Live Assembled Rocket Preview */}
      <div className="xl:col-span-5 relative overflow-hidden rounded-2xl border border-[#1d6fa8] shadow-[0_14px_40px_rgba(2,8,23,0.75)] min-h-[450px] flex flex-col">
        <img
          src={mvRocketImg}
          alt="Rocket assembly bay"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040e24]/85 via-[#071938]/55 to-[#040d20]/92" />

        <div className="relative z-10 flex items-center justify-between px-4 py-3 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-sky-300/80">Assembly Bay</div>
            <div className="font-display font-bold text-white text-lg">{design.name}</div>
          </div>
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              stats.canLiftoff
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                : 'bg-rose-500/25 border-rose-400/70 text-rose-200'
            }`}
          >
            {stats.canLiftoff ? <ShieldCheck className="w-3.5 h-3.5" /> : <TriangleAlert className="w-3.5 h-3.5" />}
            {stats.canLiftoff ? `Liftoff Ready (TWR ${stats.twr})` : `Too Heavy (TWR ${stats.twr})`}
          </div>
        </div>

        {/* Live Morphing Vector Rocket */}
        <svg viewBox="0 0 280 290" className="relative z-10 flex-1 w-full h-[360px]">
          {/* Blueprint grid */}
          {[40, 90, 140, 190, 240].map((y) => (
            <line key={y} x1="20" y1={y} x2="260" y2={y} stroke="rgba(56,189,248,0.12)" strokeWidth="1" />
          ))}
          <line x1="140" y1="16" x2="140" y2="274" stroke="rgba(56,189,248,0.16)" strokeDasharray="4 4" />

          {/* Fins */}
          {design.fins === 'standard' && (
            <>
              <polygon points={`116,204 82,238 116,232`} fill={design.paintHex} opacity="0.92" />
              <polygon points={`164,204 198,238 164,232`} fill={design.paintHex} opacity="0.92" />
            </>
          )}
          {design.fins === 'delta' && (
            <>
              <polygon points={`116,176 68,242 116,234`} fill={design.paintHex} opacity="0.92" />
              <polygon points={`164,176 212,242 164,234`} fill={design.paintHex} opacity="0.92" />
            </>
          )}

          {/* Main Body / Fuel Tank */}
          <rect
            x="116"
            y={bodyTopY}
            width="48"
            height={tankHeightPx}
            rx="4"
            fill={bodyFill}
            stroke={design.paintHex}
            strokeWidth="2.5"
          />
          {/* Accent Stripe */}
          <rect x="116" y={bodyTopY + 18} width="48" height="12" fill={design.paintHex} opacity="0.9" />
          {/* Fuel Level Window */}
          <rect x="134" y={bodyTopY + 42} width="12" height={Math.max(24, tankHeightPx - 58)} rx="4" fill="#0f172a" />
          <rect x="136" y={bodyTopY + 44} width="8" height={Math.max(20, tankHeightPx - 62)} rx="3" fill="#38bdf8" opacity="0.85" />

          {/* Nose Cone */}
          {design.noseCone === 'rounded' && (
            <path d={`M 116 ${bodyTopY} C 116 ${bodyTopY - 42}, 164 ${bodyTopY - 42}, 164 ${bodyTopY} Z`} fill={design.paintHex} />
          )}
          {design.noseCone === 'conical' && (
            <polygon points={`116,${bodyTopY} 140,${bodyTopY - 46} 164,${bodyTopY}`} fill={design.paintHex} />
          )}
          {design.noseCone === 'ogive' && (
            <path d={`M 116 ${bodyTopY} Q 118 ${bodyTopY - 38} 140 ${bodyTopY - 56} Q 162 ${bodyTopY - 38} 164 ${bodyTopY} Z`} fill={design.paintHex} />
          )}

          {/* Engine Nozzle */}
          <g transform={`translate(140, 232) scale(${engineScale})`}>
            <polygon points="-13,0 13,0 20,24 -20,24" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
            <polygon points="-10,24 10,24 0,40" fill="#f97316" opacity="0.78" />
          </g>

          {/* Height Dimension */}
          <text x="208" y={bodyTopY + tankHeightPx / 2} fill="#7dd3fc" fontSize="10" fontFamily="JetBrains Mono">
            {stats.heightMeters} m
          </text>
        </svg>

        <div className="relative z-10 px-4 py-3 flex items-center justify-between text-[11px] font-mono-num text-slate-300 border-t border-sky-400/20">
          <span>Mass: <strong className="text-white">{stats.totalMassKg.toLocaleString()} kg</strong></span>
          <span>Thrust: <strong className="text-amber-300">{(stats.thrustN / 1000).toFixed(0)} kN</strong></span>
          <span>Cd: <strong className="text-sky-300">{stats.dragCd}</strong></span>
        </div>
      </div>

      {/* Right Panel: Live Rocket Properties & Math Formulas */}
      <aside className="xl:col-span-4 mv-glass rounded-2xl p-4 space-y-4">
        <div className="flex items-center gap-2 text-white font-display font-bold text-sm">
          <Gauge className="w-4 h-4 text-sky-300" />
          Performance & Physics
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-num">
          <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
            <div className="font-sans text-[10px] text-slate-400">Delta-V (Δv)</div>
            <div className="text-base font-bold text-sky-300">{stats.deltaV.toLocaleString()} m/s</div>
          </div>
          <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
            <div className="font-sans text-[10px] text-slate-400">TWR Ratio</div>
            <div className={`text-base font-bold ${stats.canLiftoff ? 'text-emerald-300' : 'text-rose-400'}`}>{stats.twr}×</div>
          </div>
          <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
            <div className="font-sans text-[10px] text-slate-400">Est. Apogee</div>
            <div className="text-base font-bold text-white">{(stats.estimatedApogeeM / 1000).toFixed(1)} km</div>
          </div>
          <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-xl p-2.5">
            <div className="font-sans text-[10px] text-slate-400">Est. Range</div>
            <div className="text-base font-bold text-amber-300">{(stats.estimatedRangeM / 1000).toFixed(1)} km</div>
          </div>
        </div>

        {/* Live Substituted Math Formulas */}
        <div className="space-y-2 pt-2 border-t border-sky-400/20">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
            <Calculator className="w-3.5 h-3.5" />
            Live Substituted Formulas
          </div>
          <div className="bg-[#050e20] border border-sky-400/15 rounded-lg p-2.5 font-mono-num text-[10.5px] space-y-1">
            <div className="text-slate-400">Tsiolkovsky: Δv = Isp·g₀·ln(m₀ / m_f)</div>
            <div className="text-sky-200">
              = {stats.ispS} × 9.81 × ln({stats.totalMassKg} / {stats.dryMassKg}) = <strong>{stats.deltaV} m/s</strong>
            </div>
          </div>
          <div className="bg-[#050e20] border border-sky-400/15 rounded-lg p-2.5 font-mono-num text-[10.5px] space-y-1">
            <div className="text-slate-400">Thrust-to-Weight: TWR = F / (m₀·g)</div>
            <div className={stats.canLiftoff ? 'text-emerald-200' : 'text-rose-300'}>
              = {stats.thrustN.toLocaleString()} / ({stats.totalMassKg} × {GRAVITY_ENVS[design.gravityBody].g}) = <strong>{stats.twr}</strong>
            </div>
          </div>
          <div className="bg-[#050e20] border border-sky-400/15 rounded-lg p-2.5 font-mono-num text-[10.5px] space-y-1">
            <div className="text-slate-400">Burn Time: t = (m_fuel·Isp·g₀) / F</div>
            <div className="text-amber-200">
              = ({stats.fuelMassKg} × {stats.ispS} × 9.81) / {stats.thrustN.toLocaleString()} = <strong>{stats.burnTimeS} s</strong>
            </div>
          </div>
        </div>

        <button
          onClick={goToTest}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-display font-bold text-sm shadow-[0_0_24px_rgba(251,191,36,0.35)] cursor-pointer transition-all"
        >
          <Rocket className="w-4 h-4" />
          Done — Test Launch Rocket
          <Flame className="w-4 h-4" />
        </button>
      </aside>
    </div>
  );
};
