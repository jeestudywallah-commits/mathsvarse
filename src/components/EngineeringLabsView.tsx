import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Pause, Sparkles } from 'lucide-react';
import mvBridgeImg from '../assets/images/mv_bridge_canyon_1797407693831.jpg';
import mvCityImg from '../assets/images/mv_smart_city_1797407717735.jpg';
import { RocketBuilderView } from './RocketBuilderView';
import { Geometry3DLab } from './Geometry3DLab';

export type LabId = 'geometry' | 'algebra' | 'flight' | 'bridge' | 'rocket' | 'city' | 'coaster';

const LAB_META: { id: LabId; title: string; topic: string }[] = [
  { id: 'geometry', title: '3D Geometry', topic: 'Cone, Cube & Rotation' },
  { id: 'algebra', title: 'Algebra', topic: 'Functions & Curves' },
  { id: 'flight', title: 'Trigonometry', topic: 'Aerodynamics & Lift' },
  { id: 'bridge', title: 'Bridge Builder', topic: 'Live Load Test' },
  { id: 'rocket', title: 'Rocket Builder', topic: 'Build & Test Launch' },
  { id: 'city', title: 'Smart City', topic: 'Live Traffic Sim' },
  { id: 'coaster', title: 'Curvature', topic: 'Live Coaster Loop' },
];

type BridgeMaterial = 'wood' | 'steel' | 'cable';
const BRIDGE_MATERIALS: Record<BridgeMaterial, { label: string; strength: number; costPerM: number; color: string }> = {
  wood: { label: 'Wood', strength: 360, costPerM: 5, color: '#f59e0b' },
  steel: { label: 'Steel', strength: 580, costPerM: 15, color: '#38bdf8' },
  cable: { label: 'Cable', strength: 760, costPerM: 22, color: '#a78bfa' },
};

interface TrafficCar {
  id: number;
  dir: 'ew' | 'we' | 'ns' | 'sn';
  pos: number; // 0..420 or 0..220
  speed: number;
  color: string;
}

export const EngineeringLabsView: React.FC<{ initialLab?: LabId }> = ({ initialLab = 'geometry' }) => {
  const [active, setActive] = useState<LabId>(initialLab);

  useEffect(() => {
    setActive(initialLab);
  }, [initialLab]);

  // Algebra state
  const [quadA, setQuadA] = useState(0.5);
  const [quadB, setQuadB] = useState(0);
  const [quadC, setQuadC] = useState(-2);

  // Flight state
  const [wingAngle, setWingAngle] = useState(11);
  const [airspeed, setAirspeed] = useState(72);

  // Bridge interactive state
  const [trussHeight, setTrussHeight] = useState(9);
  const [bridgeLoad, setBridgeLoad] = useState(380);
  const [bridgeMat, setBridgeMat] = useState<BridgeMaterial>('steel');
  const [truckRunning, setTruckRunning] = useState(false);
  const [truckT, setTruckT] = useState(0.18); // 0..1 across bridge
  const [bridgeStatus, setBridgeStatus] = useState<'idle' | 'running' | 'passed' | 'collapsed'>('idle');

  // Smart City interactive state
  const [greenRatio, setGreenRatio] = useState(55);
  const [trafficDemand, setTrafficDemand] = useState(900);
  const [cityRunning, setCityRunning] = useState(true);
  const [cityPhaseTime, setCityPhaseTime] = useState(0);
  const [cars, setCars] = useState<TrafficCar[]>([
    { id: 1, dir: 'ew', pos: 40, speed: 62, color: '#38bdf8' },
    { id: 2, dir: 'ew', pos: 115, speed: 58, color: '#22d3ee' },
    { id: 3, dir: 'we', pos: 360, speed: 60, color: '#818cf8' },
    { id: 4, dir: 'we', pos: 295, speed: 56, color: '#e2e8f0' },
    { id: 5, dir: 'ns', pos: 24, speed: 54, color: '#fbbf24' },
    { id: 6, dir: 'sn', pos: 196, speed: 52, color: '#fb7185' },
  ]);

  // Coaster interactive state
  const [dropHeight, setDropHeight] = useState(52);
  const [loopRadius, setLoopRadius] = useState(18);
  const [coasterRunning, setCoasterRunning] = useState(true);
  const [coasterT, setCoasterT] = useState(0);

  const rafRef = useRef<number | null>(null);

  // Bridge truck physics animation
  useEffect(() => {
    if (!truckRunning || active !== 'bridge') return;
    let last = performance.now();
    const span = 24;
    const theta = Math.atan((2 * trussHeight) / span);
    const memberForce = bridgeLoad / (2 * Math.sin(theta));
    const maxStrength = BRIDGE_MATERIALS[bridgeMat].strength;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTruckT((prev) => {
        const next = prev + dt * 0.28;
        const midWeight = Math.sin(Math.min(1, next) * Math.PI);
        if (next >= 0.48 && memberForce * midWeight > maxStrength) {
          setTruckRunning(false);
          setBridgeStatus('collapsed');
          return 0.5;
        }
        if (next >= 1) {
          setTruckRunning(false);
          setBridgeStatus('passed');
          return 1;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [truckRunning, active, trussHeight, bridgeLoad, bridgeMat]);

  // Smart City live traffic signal & vehicle animation
  useEffect(() => {
    if (!cityRunning || active !== 'city') return;
    let last = performance.now();
    const cycleS = 10;
    const greenCut = (greenRatio / 100) * cycleS;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setCityPhaseTime((prev) => {
        const nextPhase = (prev + dt) % cycleS;
        const mainGreen = nextPhase < greenCut;
        const speedScale = 0.7 + (trafficDemand / 1350) * 0.75;

        setCars((prevCars) =>
          prevCars.map((c) => {
            const v = c.speed * speedScale;
            let p = c.pos;
            if (c.dir === 'ew') {
              const atStop = p >= 148 && p <= 168 && !mainGreen;
              if (!atStop) p += v * dt;
              if (p > 428) p = -12;
            } else if (c.dir === 'we') {
              const atStop = p <= 272 && p >= 252 && !mainGreen;
              if (!atStop) p -= v * dt;
              if (p < -12) p = 432;
            } else if (c.dir === 'ns') {
              const atStop = p >= 62 && p <= 78 && mainGreen;
              if (!atStop) p += v * dt;
              if (p > 232) p = -12;
            } else {
              const atStop = p <= 158 && p >= 142 && mainGreen;
              if (!atStop) p -= v * dt;
              if (p < -12) p = 232;
            }
            return { ...c, pos: p };
          })
        );
        return nextPhase;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cityRunning, active, greenRatio, trafficDemand]);

  // Roller coaster cart animation
  useEffect(() => {
    if (!coasterRunning || active !== 'coaster') return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setCoasterT((p) => (p + dt * (0.28 + dropHeight / 280)) % 1);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [coasterRunning, active, dropHeight]);

  const startBridgeTest = () => {
    setTruckT(0);
    setBridgeStatus('running');
    setTruckRunning(true);
  };

  const resetBridgeTest = () => {
    setTruckRunning(false);
    setTruckT(0.18);
    setBridgeStatus('idle');
  };

  return (
    <div className="h-full overflow-y-auto mv-scroll bg-[#050c1d] py-5 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {LAB_META.map((lab) => {
              const isActive = active === lab.id;
              return (
                <button
                  key={lab.id}
                  onClick={() => setActive(lab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-[#38bdf8] text-slate-950 border-[#7dd3fc] shadow-[0_0_14px_rgba(56,189,248,0.3)]'
                      : 'bg-[#08162d] border-[#1d3f6e] text-slate-300 hover:border-[#38bdf8] hover:text-white'
                  }`}
                >
                  {lab.title}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-200 hidden sm:inline">
            {LAB_META.find((l) => l.id === active)?.topic}
          </span>
        </div>

        <div>
            {/* 3D GEOMETRY & LIVE PRACTICAL ROTATION */}
            {active === 'geometry' && <Geometry3DLab />}

            {/* ALGEBRA */}
            {active === 'algebra' && (() => {
              const vx = Math.abs(quadA) > 0.01 ? -quadB / (2 * quadA) : 0;
              const vy = quadA * vx * vx + quadB * vx + quadC;
              const disc = quadB * quadB - 4 * quadA * quadC;
              const pts: string[] = [];
              for (let i = 0; i <= 48; i++) {
                const x = -6 + (i / 48) * 12;
                const y = quadA * x * x + quadB * x + quadC;
                const sx = 20 + ((x + 6) / 12) * 380;
                const sy = 110 - y * 11;
                pts.push(`${sx.toFixed(1)},${Math.max(10, Math.min(210, sy)).toFixed(1)}`);
              }
              const vsx = 20 + ((vx + 6) / 12) * 380;
              const vsy = Math.max(14, Math.min(206, 110 - vy * 11));
              return (
                <div className="mv-glass rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                  <div className="lg:col-span-5 space-y-5">
                    <div>
                      <p className="text-xs text-sky-300/80">Algebra & Quadratic Modeling</p>
                      <h2 className="font-display text-2xl font-semibold text-white mt-0.5 font-mono-num">
                        y = {quadA.toFixed(1)}x² {quadB >= 0 ? '+' : '−'} {Math.abs(quadB).toFixed(1)}x {quadC >= 0 ? '+' : '−'} {Math.abs(quadC).toFixed(1)}
                      </h2>
                    </div>
                    <div className="space-y-4">
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Curvature (a)</span>
                          <span className="font-mono-num text-sky-300">{quadA.toFixed(1)}</span>
                        </div>
                        <input type="range" className="mv-slider" min={-1.5} max={1.5} step={0.1} value={quadA} onChange={(e) => setQuadA(Number(e.target.value))} />
                      </label>
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Slope Term (b)</span>
                          <span className="font-mono-num text-sky-300">{quadB.toFixed(1)}</span>
                        </div>
                        <input type="range" className="mv-slider" min={-4} max={4} step={0.2} value={quadB} onChange={(e) => setQuadB(Number(e.target.value))} />
                      </label>
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Intercept (c)</span>
                          <span className="font-mono-num text-sky-300">{quadC.toFixed(1)}</span>
                        </div>
                        <input type="range" className="mv-slider" min={-6} max={6} step={0.5} value={quadC} onChange={(e) => setQuadC(Number(e.target.value))} />
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-sky-400/20 text-xs font-mono-num">
                      <div>
                        <div className="font-sans text-slate-400">Vertex</div>
                        <div className="text-white font-semibold mt-0.5">({vx.toFixed(1)}, {vy.toFixed(1)})</div>
                      </div>
                      <div>
                        <div className="font-sans text-slate-400">Δ</div>
                        <div className="text-sky-300 font-semibold mt-0.5">{disc.toFixed(1)}</div>
                      </div>
                      <div>
                        <div className="font-sans text-slate-400">Roots</div>
                        <div className="text-emerald-400 font-semibold mt-0.5">
                          {disc > 0 ? '2' : disc === 0 ? '1' : '0'}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="lg:col-span-7 bg-[#050e20] border border-sky-400/20 rounded-xl p-4">
                    <svg viewBox="0 0 420 220" className="w-full h-64">
                      {[30, 70, 110, 150, 190].map((y) => (
                        <line key={y} x1="20" y1={y} x2="400" y2={y} stroke="rgba(56,189,248,0.12)" strokeWidth="1" />
                      ))}
                      {[20, 115, 210, 305, 400].map((x) => (
                        <line key={x} x1={x} y1="10" x2={x} y2="210" stroke="rgba(56,189,248,0.12)" strokeWidth="1" />
                      ))}
                      <line x1="20" y1="110" x2="400" y2="110" stroke="#64748b" strokeWidth="1.5" />
                      <line x1="210" y1="10" x2="210" y2="210" stroke="#64748b" strokeWidth="1.5" />
                      <polyline points={pts.join(' ')} fill="none" stroke="#38bdf8" strokeWidth="3" />
                      <circle cx={vsx} cy={vsy} r="5" fill="#10b981" stroke="#050e20" strokeWidth="2" />
                      <text x={Math.min(310, Math.max(24, vsx + 8))} y={Math.max(24, vsy - 8)} fill="#7dd3fc" fontSize="11" fontFamily="JetBrains Mono">
                        V({vx.toFixed(1)}, {vy.toFixed(1)})
                      </text>
                    </svg>
                  </div>
                </div>
              );
            })()}

            {/* FLIGHT / TRIGONOMETRY */}
            {active === 'flight' && (() => {
              const rad = (wingAngle * Math.PI) / 180;
              const stalled = wingAngle > 16;
              const cl = stalled
                ? Math.max(0.35, 1.45 * Math.sin(2 * (16 * Math.PI) / 180) * (1 - (wingAngle - 16) * 0.06))
                : 1.45 * Math.sin(2 * rad);
              const cd = 0.04 + 0.19 * Math.sin(rad) ** 2 + (stalled ? 0.16 : 0);
              const lift = Math.round(0.5 * 1.225 * airspeed * airspeed * cl * 16);
              const drag = Math.round(0.5 * 1.225 * airspeed * airspeed * cd * 16);
              const glide = (lift / Math.max(1, drag)).toFixed(1);
              return (
                <div className="mv-glass rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                  <div className="lg:col-span-5 space-y-5">
                    <div>
                      <p className="text-xs text-sky-300/80">Trigonometry & Aerodynamics</p>
                      <h2 className="font-display text-2xl font-semibold text-white mt-0.5">Live Wind Tunnel</h2>
                    </div>
                    <div className="space-y-4">
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Angle of Attack (α)</span>
                          <span className="font-mono-num text-sky-300">{wingAngle}°</span>
                        </div>
                        <input type="range" className="mv-slider" min={0} max={26} value={wingAngle} onChange={(e) => setWingAngle(Number(e.target.value))} />
                      </label>
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Airspeed (v)</span>
                          <span className="font-mono-num text-sky-300">{airspeed} m/s</span>
                        </div>
                        <input type="range" className="mv-slider" min={35} max={130} value={airspeed} onChange={(e) => setAirspeed(Number(e.target.value))} />
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-sky-400/20 text-xs font-mono-num">
                      <div>
                        <div className="font-sans text-slate-400">Lift Force</div>
                        <div className="text-white font-semibold mt-0.5">{(lift / 1000).toFixed(1)} kN</div>
                      </div>
                      <div>
                        <div className="font-sans text-slate-400">Drag Force</div>
                        <div className="text-white font-semibold mt-0.5">{(drag / 1000).toFixed(1)} kN</div>
                      </div>
                      <div>
                        <div className="font-sans text-slate-400">L/D Ratio</div>
                        <div className={`${stalled ? 'text-rose-400' : 'text-emerald-400'} font-semibold mt-0.5`}>
                          {glide} {stalled ? 'Stall' : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="lg:col-span-7 bg-[#050e20] border border-sky-400/20 rounded-xl p-4">
                    <svg viewBox="0 0 420 220" className="w-full h-64">
                      {[40, 75, 110, 145, 180].map((y) => (
                        <line key={y} x1="16" y1={y} x2="404" y2={y} stroke={stalled ? '#f43f5e' : '#38bdf8'} strokeOpacity="0.32" strokeDasharray="8 6" />
                      ))}
                      <g transform={`translate(210 112) rotate(${-wingAngle})`}>
                        <path d="M -98 4 C -65 -28, 22 -26, 98 2 C 30 16, -62 18, -98 4 Z" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.5" />
                      </g>
                      <line x1="210" y1="112" x2="210" y2={Math.max(20, 112 - Math.min(84, lift / 1200))} stroke="#10b981" strokeWidth="3.5" />
                      <text x="220" y="34" fill="#10b981" fontSize="11" fontFamily="JetBrains Mono">Lift {(lift / 1000).toFixed(1)} kN</text>
                      <line x1="210" y1="112" x2={Math.min(395, 210 + Math.min(140, drag / 300))} y2="112" stroke="#f43f5e" strokeWidth="3" />
                      <text x="315" y="130" fill="#f43f5e" fontSize="11" fontFamily="JetBrains Mono">Drag {(drag / 1000).toFixed(1)} kN</text>
                    </svg>
                  </div>
                </div>
              );
            })()}

            {/* BRIDGE BUILDER — LIVE INTERACTIVE TRUCK LOAD TEST */}
            {active === 'bridge' && (() => {
              const mat = BRIDGE_MATERIALS[bridgeMat];
              const span = 24;
              const theta = Math.atan((2 * trussHeight) / span);
              const thetaDeg = ((theta * 180) / Math.PI).toFixed(1);
              const memberForce = Math.round(bridgeLoad / (2 * Math.sin(theta)));
              const safetyFactor = mat.strength / Math.max(1, memberForce);
              const midWeight = Math.sin(Math.min(1, truckT) * Math.PI);
              const deflectionPx =
                bridgeStatus === 'collapsed'
                  ? 38
                  : Math.min(24, (memberForce / mat.strength) * 16 * midWeight);
              const liveStressPct = Math.round(
                ((memberForce * (bridgeStatus === 'idle' ? 0.5 : midWeight)) / mat.strength) * 100
              );
              const deckColor =
                bridgeStatus === 'collapsed'
                  ? '#f43f5e'
                  : liveStressPct > 90
                  ? '#f43f5e'
                  : liveStressPct > 68
                  ? '#f59e0b'
                  : '#10b981';

              const leftX = 36;
              const rightX = 384;
              const baseDeckY = 148;
              const midX = 210;
              const midDeckY = baseDeckY + deflectionPx;
              const peakY = midDeckY - trussHeight * 5.4;

              const truckX = leftX + (rightX - leftX) * truckT;
              const truckY =
                baseDeckY +
                4 * truckT * (1 - truckT) * deflectionPx -
                (bridgeStatus === 'collapsed' ? -22 : 12);

              return (
                <div className="space-y-4">
                  {/* Live Interactive Bridge Canvas overlaid on real canyon photo */}
                  <div className="relative overflow-hidden rounded-2xl border border-[#1d6fa8] shadow-[0_14px_40px_rgba(2,8,23,0.75)]">
                    <img
                      src={mvBridgeImg}
                      alt="Steel truss canyon bridge"
                      className="w-full h-[290px] sm:h-[320px] object-cover"
                    />
                    <div className="absolute inset-0 bg-[#040d20]/55" />

                    {/* Live SVG Physics Truss & Driving Truck */}
                    <svg viewBox="0 0 420 220" className="absolute inset-0 w-full h-full">
                      {/* Left & Right Canyon Supports */}
                      <rect x="0" y={baseDeckY} width={leftX + 4} height="80" fill="#0f172a" opacity="0.88" />
                      <rect x={rightX - 4} y={baseDeckY} width="44" height="80" fill="#0f172a" opacity="0.88" />

                      {/* Deflecting Deck */}
                      <path
                        d={`M ${leftX} ${baseDeckY} Q ${midX} ${baseDeckY + deflectionPx * 2} ${rightX} ${baseDeckY}`}
                        fill="none"
                        stroke="#cbd5e1"
                        strokeWidth="6"
                      />

                      {/* Truss Triangles */}
                      <line x1={leftX} y1={baseDeckY} x2={midX} y2={peakY} stroke={deckColor} strokeWidth="3.5" />
                      <line x1={midX} y1={peakY} x2={rightX} y2={baseDeckY} stroke={deckColor} strokeWidth="3.5" />
                      <line x1={midX} y1={peakY} x2={midX} y2={midDeckY} stroke={deckColor} strokeWidth="2.5" strokeDasharray={bridgeStatus === 'collapsed' ? '4 4' : undefined} />
                      <line x1={leftX + 87} y1={(baseDeckY + peakY) / 2} x2={midX} y2={midDeckY} stroke={mat.color} strokeWidth="2" />
                      <line x1={rightX - 87} y1={(baseDeckY + peakY) / 2} x2={midX} y2={midDeckY} stroke={mat.color} strokeWidth="2" />

                      {/* Joints */}
                      <circle cx={leftX} cy={baseDeckY} r="4.5" fill="#e2e8f0" />
                      <circle cx={rightX} cy={baseDeckY} r="4.5" fill="#e2e8f0" />
                      <circle cx={midX} cy={peakY} r="5" fill={deckColor} />

                      {/* Animated Heavy Cargo Truck */}
                      <g transform={`translate(${truckX - 18}, ${truckY - 10})`}>
                        <rect x="0" y="0" width="26" height="14" rx="2" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
                        <rect x="26" y="4" width="11" height="10" rx="2" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1" />
                        <circle cx="8" cy="15" r="3.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
                        <circle cx="30" cy="15" r="3.5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
                      </g>
                    </svg>

                    {/* Top HUD Overlay */}
                    <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="mv-glass rounded-lg px-3 py-1.5 flex items-center gap-4 font-mono-num">
                        <span>Stress: <strong className={liveStressPct > 90 ? 'text-rose-400' : 'text-emerald-300'}>{liveStressPct}%</strong></span>
                        <span>SF: <strong className={safetyFactor >= 1 ? 'text-sky-300' : 'text-rose-400'}>{safetyFactor.toFixed(2)}×</strong></span>
                        <span>Deflection: <strong className="text-white">{Math.round(deflectionPx * 1.4)} mm</strong></span>
                      </div>
                      <div
                        className={`px-3 py-1 rounded-full font-semibold text-[11px] border ${
                          bridgeStatus === 'passed'
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : bridgeStatus === 'collapsed'
                            ? 'bg-rose-500/30 border-rose-400 text-rose-200'
                            : bridgeStatus === 'running'
                            ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                            : 'bg-[#07152e]/85 border-sky-400/30 text-slate-200'
                        }`}
                      >
                        {bridgeStatus === 'passed'
                          ? 'BRIDGE PASSED!'
                          : bridgeStatus === 'collapsed'
                          ? 'OVERLOAD — COLLAPSED'
                          : bridgeStatus === 'running'
                          ? 'TESTING LOAD...'
                          : 'READY TO TEST'}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={startBridgeTest}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer shadow-lg"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Run Truck Test
                        </button>
                        <button
                          onClick={resetBridgeTest}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-lg mv-glass text-slate-200 hover:text-white text-xs font-medium cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      </div>
                      <div className="mv-glass rounded-lg px-3 py-1.5 font-mono-num text-[11px] text-sky-200">
                        θ = {thetaDeg}° · F = {memberForce} / {mat.strength} kN
                      </div>
                    </div>
                  </div>

                  {/* Interactive Controls */}
                  <div className="mv-glass rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <div className="text-xs text-slate-300 mb-2 font-medium">Material</div>
                      <div className="flex gap-1.5">
                        {(Object.keys(BRIDGE_MATERIALS) as BridgeMaterial[]).map((key) => (
                          <button
                            key={key}
                            onClick={() => {
                              setBridgeMat(key);
                              if (bridgeStatus === 'collapsed') resetBridgeTest();
                            }}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                              bridgeMat === key
                                ? 'bg-sky-500/25 border-sky-400 text-white'
                                : 'bg-[#07152e] border-sky-400/15 text-slate-400 hover:text-white'
                            }`}
                          >
                            {BRIDGE_MATERIALS[key].label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="block space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Truss Height (h)</span>
                        <span className="font-mono-num text-sky-300">{trussHeight} m</span>
                      </div>
                      <input type="range" className="mv-slider" min={4} max={15} value={trussHeight} onChange={(e) => setTrussHeight(Number(e.target.value))} />
                    </label>
                    <label className="block space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Truck Load (W)</span>
                        <span className="font-mono-num text-sky-300">{bridgeLoad} kN</span>
                      </div>
                      <input type="range" className="mv-slider" min={180} max={780} step={10} value={bridgeLoad} onChange={(e) => setBridgeLoad(Number(e.target.value))} />
                    </label>
                  </div>
                </div>
              );
            })()}

            {/* ROCKET BUILDER & TEST LAUNCH RANGE */}
            {active === 'rocket' && <RocketBuilderView />}

            {/* SMART CITY — LIVE INTERACTIVE TRAFFIC INTERSECTION */}
            {active === 'city' && (() => {
              const cycleS = 10;
              const mainGreen = cityPhaseTime < (greenRatio / 100) * cycleS;
              const capMain = Math.round(1800 * (greenRatio / 100));
              const utilMain = Math.min(1.4, trafficDemand / Math.max(100, capMain));
              const avgWait = Math.round(10 + Math.pow(utilMain, 2.3) * 26);
              const flowPct = Math.max(22, Math.min(98, Math.round(100 - avgWait * 1.15)));
              const optimalGreen = Math.max(30, Math.min(78, Math.round((trafficDemand / 1800) * 100 + 8)));

              return (
                <div className="space-y-4">
                  <div className="relative overflow-hidden rounded-2xl border border-[#1d6fa8] shadow-[0_14px_40px_rgba(2,8,23,0.75)]">
                    <img
                      src={mvCityImg}
                      alt="Futuristic smart city"
                      className="w-full h-[290px] sm:h-[320px] object-cover"
                    />
                    <div className="absolute inset-0 bg-[#040d20]/62" />

                    {/* Live Animated 4-Way Intersection */}
                    <svg viewBox="0 0 420 220" className="absolute inset-0 w-full h-full">
                      {/* Asphalt Roads */}
                      <rect x="0" y="84" width="420" height="52" fill="#0f172a" opacity="0.92" />
                      <rect x="184" y="0" width="52" height="220" fill="#0f172a" opacity="0.92" />
                      {/* Center dashed lines */}
                      <line x1="0" y1="110" x2="184" y2="110" stroke="#64748b" strokeDasharray="8 8" strokeWidth="1.5" />
                      <line x1="236" y1="110" x2="420" y2="110" stroke="#64748b" strokeDasharray="8 8" strokeWidth="1.5" />
                      <line x1="210" y1="0" x2="210" y2="84" stroke="#64748b" strokeDasharray="8 8" strokeWidth="1.5" />
                      <line x1="210" y1="136" x2="210" y2="220" stroke="#64748b" strokeDasharray="8 8" strokeWidth="1.5" />

                      {/* Traffic Signal Bars */}
                      <rect x="180" y="84" width="4" height="52" fill={mainGreen ? '#10b981' : '#f43f5e'} />
                      <rect x="236" y="84" width="4" height="52" fill={mainGreen ? '#10b981' : '#f43f5e'} />
                      <rect x="184" y="80" width="52" height="4" fill={mainGreen ? '#f43f5e' : '#10b981'} />
                      <rect x="184" y="136" width="52" height="4" fill={mainGreen ? '#f43f5e' : '#10b981'} />

                      {/* Live Moving Cars */}
                      {cars.map((c) => {
                        if (c.dir === 'ew') {
                          return <rect key={c.id} x={c.pos} y="117" width="18" height="10" rx="3" fill={c.color} />;
                        }
                        if (c.dir === 'we') {
                          return <rect key={c.id} x={c.pos} y="93" width="18" height="10" rx="3" fill={c.color} />;
                        }
                        if (c.dir === 'ns') {
                          return <rect key={c.id} x="192" y={c.pos} width="10" height="18" rx="3" fill={c.color} />;
                        }
                        return <rect key={c.id} x="218" y={c.pos} width="10" height="18" rx="3" fill={c.color} />;
                      })}
                    </svg>

                    {/* Live City HUD */}
                    <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="mv-glass rounded-lg px-3 py-1.5 flex items-center gap-4 font-mono-num">
                        <span>Flow: <strong className={flowPct >= 65 ? 'text-emerald-300' : 'text-rose-400'}>{flowPct}%</strong></span>
                        <span>Wait: <strong className="text-white">{avgWait} s</strong></span>
                        <span>Cap: <strong className="text-sky-300">{capMain}/hr</strong></span>
                      </div>
                      <div className="mv-glass rounded-full px-3 py-1 font-semibold text-[11px] flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${mainGreen ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                        {mainGreen ? 'MAIN AVE: GREEN' : 'CROSS ST: GREEN'}
                      </div>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setCityRunning((v) => !v)}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer shadow-lg"
                        >
                          {cityRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                          {cityRunning ? 'Pause Traffic' : 'Resume Traffic'}
                        </button>
                        <button
                          onClick={() => setGreenRatio(optimalGreen)}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-lg mv-glass text-sky-200 hover:text-white text-xs font-semibold cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Optimize Split ({optimalGreen}%)
                        </button>
                      </div>
                      <div className="mv-glass rounded-lg px-3 py-1.5 font-mono-num text-[11px] text-slate-200">
                        Main {greenRatio}% · Cross {100 - greenRatio}%
                      </div>
                    </div>
                  </div>

                  {/* Sliders */}
                  <div className="mv-glass rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                    <label className="block space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Main Avenue Green Share</span>
                        <span className="font-mono-num text-sky-300">{greenRatio}%</span>
                      </div>
                      <input type="range" className="mv-slider" min={25} max={80} value={greenRatio} onChange={(e) => setGreenRatio(Number(e.target.value))} />
                    </label>
                    <label className="block space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">Traffic Demand (λ)</span>
                        <span className="font-mono-num text-sky-300">{trafficDemand} veh/hr</span>
                      </div>
                      <input type="range" className="mv-slider" min={450} max={1350} step={50} value={trafficDemand} onChange={(e) => setTrafficDemand(Number(e.target.value))} />
                    </label>
                  </div>
                </div>
              );
            })()}

            {/* COASTER — LIVE ANIMATED LOOP */}
            {active === 'coaster' && (() => {
              const vMax = Math.sqrt(2 * 9.81 * dropHeight);
              const gForce = Number((1 + (vMax * vMax) / (loopRadius * 9.81)).toFixed(2));
              const safeG = gForce <= 5.5;
              const startY = 180 - dropHeight * 1.45;
              const endY = 175 - loopRadius * 1.8;
              // Cubic bezier sampling for animated coaster cart
              const t = coasterT;
              const p0 = { x: 24, y: startY };
              const p1 = { x: 110, y: startY };
              const p2 = { x: 150, y: 185 };
              const p3 = { x: 225, y: 185 };
              const p4 = { x: 295, y: 185 };
              const p5 = { x: 325, y: endY };
              const p6 = { x: 396, y: endY };
              const seg = t < 0.5 ? t * 2 : (t - 0.5) * 2;
              const q = (a: number, b: number, c: number, d: number, u: number) =>
                Math.pow(1 - u, 3) * a + 3 * Math.pow(1 - u, 2) * u * b + 3 * (1 - u) * u * u * c + Math.pow(u, 3) * d;
              const cartX = t < 0.5 ? q(p0.x, p1.x, p2.x, p3.x, seg) : q(p3.x, p4.x, p5.x, p6.x, seg);
              const cartY = t < 0.5 ? q(p0.y, p1.y, p2.y, p3.y, seg) : q(p3.y, p4.y, p5.y, p6.y, seg);

              return (
                <div className="mv-glass rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                  <div className="lg:col-span-5 space-y-5">
                    <div>
                      <p className="text-xs text-sky-300/80">Energy Conservation & Curvature</p>
                      <h2 className="font-display text-2xl font-semibold text-white mt-0.5">Live Coaster Loop</h2>
                    </div>
                    <div className="space-y-4">
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Drop Height (h)</span>
                          <span className="font-mono-num text-sky-300">{dropHeight} m</span>
                        </div>
                        <input type="range" className="mv-slider" min={20} max={90} value={dropHeight} onChange={(e) => setDropHeight(Number(e.target.value))} />
                      </label>
                      <label className="block space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Valley Radius (R)</span>
                          <span className="font-mono-num text-sky-300">{loopRadius} m</span>
                        </div>
                        <input type="range" className="mv-slider" min={10} max={45} value={loopRadius} onChange={(e) => setLoopRadius(Number(e.target.value))} />
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-sky-400/20 text-xs font-mono-num">
                      <div>
                        <div className="font-sans text-slate-400">Speed</div>
                        <div className="text-white font-semibold mt-0.5">{Math.round(vMax * 3.6)} km/h</div>
                      </div>
                      <div>
                        <div className="font-sans text-slate-400">Peak Load</div>
                        <div className={`${safeG ? 'text-emerald-400' : 'text-rose-400'} font-semibold mt-0.5`}>{gForce} G</div>
                      </div>
                      <div>
                        <div className="font-sans text-slate-400">Safety</div>
                        <div className={`${safeG ? 'text-emerald-400' : 'text-rose-400'} font-semibold mt-0.5`}>{safeG ? 'Safe' : 'Extreme'}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => setCoasterRunning((v) => !v)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      {coasterRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                      {coasterRunning ? 'Pause Cart' : 'Run Cart'}
                    </button>
                  </div>
                  <div className="lg:col-span-7 bg-[#050e20] border border-sky-400/20 rounded-xl p-4">
                    <svg viewBox="0 0 420 220" className="w-full h-64">
                      <path
                        d={`M 24 ${startY} C 110 ${startY}, 150 185, 225 185 C 295 185, 325 ${endY}, 396 ${endY}`}
                        fill="none"
                        stroke={safeG ? '#38bdf8' : '#f43f5e'}
                        strokeWidth="4"
                      />
                      <circle cx={cartX} cy={cartY} r="7" fill="#fbbf24" stroke="#0f172a" strokeWidth="2" />
                      <text x="150" y="210" fill="#cbd5e1" fontSize="11" fontFamily="JetBrains Mono">
                        {Math.round(vMax * 3.6)} km/h · {gForce} G
                      </text>
                    </svg>
                  </div>
                </div>
              );
            })()}
        </div>
      </div>
    </div>
  );
};
