import React, { useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Calculator,
  Car,
  ChevronRight,
  CircleDot,
  Cog,
  Compass,
  Disc,
  Flame,
  FolderOpen,
  Layers,
  Lightbulb,
  Map,
  RotateCcw,
  Save,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  CAR_PRESETS,
  CarDesign,
  ComputedCarStats,
  computeSpoilerAero,
  ENV_CONDITIONS,
  EnvConditionId,
  ExhaustStyle,
  getEngineTorqueNm,
  HeadlightTint,
  IDLE_RPM,
  InteriorTrim,
  MAX_ENGINE_RPM,
  PAINT_SWATCHES,
  PaintFinish,
  RimStyle,
  SpoilerStyle,
  TRACK_MAPS,
  TrackId,
  VehicleBodyStyle,
} from '../math/carPhysics';
import { SavedBlueprint } from '../math/storage';
import { computeTrackMinimap } from '../three/trackBuilder';
import { GarageCameraPreset } from './MathverseViewport';
import { PerformanceRadar } from './PerformanceRadar';

interface GarageDockProps {
  design: CarDesign;
  stats: ComputedCarStats;
  trackId: TrackId;
  envCondition: EnvConditionId;
  totalLaps: number;
  blueprints: SavedBlueprint[];
  cameraPreset: GarageCameraPreset;
  showAirflow: boolean;
  showCutaway: boolean;
  showExploded: boolean;
  unlockedPartIds?: string[];
  onChange: (patch: Partial<CarDesign>) => void;
  onTrackChange: (id: TrackId) => void;
  onEnvChange: (id: EnvConditionId) => void;
  onLapsChange: (laps: number) => void;
  onSaveBlueprint: () => void;
  onDeleteBlueprint: (id: string) => void;
  onLoadPreset: (preset: CarDesign) => void;
  onCameraPreset: (preset: GarageCameraPreset) => void;
  onToggleAirflow: () => void;
  onToggleCutaway: () => void;
  onToggleExploded: () => void;
  onDriveMyCar?: () => void;
  onOpenMathAssembly?: () => void;
}

type DockTab =
  | 'chassis'
  | 'engine'
  | 'gear'
  | 'wheels'
  | 'suspension'
  | 'steering'
  | 'brakes'
  | 'exhaust'
  | 'aero'
  | 'lights'
  | 'math'
  | 'maps'
  | 'blueprints';

const COMPONENT_ITEMS: {
  id: DockTab;
  label: string;
  sub: string;
  preset: GarageCameraPreset;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'chassis', label: '1. Chassis & Frame', sub: 'Body, Size & Paint', preset: 'hero', icon: Car },
  { id: 'engine', label: '2. Engine & Tank', sub: 'Power & Fuel', preset: 'top', icon: Flame },
  { id: 'gear', label: '3. Transmission', sub: 'Gear Ratio', preset: 'wheel', icon: Cog },
  { id: 'wheels', label: '4. Wheels & Tyres', sub: 'Radius, Rim & Grip', preset: 'wheel', icon: CircleDot },
  { id: 'suspension', label: '5. Suspension', sub: 'Springs & Ride Height', preset: 'wheel', icon: Activity },
  { id: 'steering', label: '6. Steering Rack', sub: 'Lock & Turn Ratio', preset: 'hero', icon: Compass },
  { id: 'brakes', label: '7. Braking System', sub: 'Rotors & Calipers', preset: 'wheel', icon: Disc },
  { id: 'exhaust', label: '8. Exhaust System', sub: 'Dual, Quad & Side', preset: 'aero', icon: Flame },
  { id: 'aero', label: '9. Spoiler & Aero', sub: 'Wing & Drag', preset: 'aero', icon: Wind },
  { id: 'lights', label: '10. Lights & Cabin', sub: 'Headlights & Trim', preset: 'hero', icon: Lightbulb },
  { id: 'math', label: 'Math Formulas', sub: 'Curves & Ratios', preset: 'hero', icon: Calculator },
  { id: 'maps', label: 'Track & Weather', sub: 'Circuit Setup', preset: 'hero', icon: Map },
  { id: 'blueprints', label: 'Blueprints', sub: 'Presets & Saved', preset: 'hero', icon: FolderOpen },
];

function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  formulaHint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  formulaHint?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-200">{label}</span>
        <span className="text-xs font-mono-num text-sky-300 font-semibold whitespace-nowrap shrink-0">
          {value.toFixed(step < 0.1 ? (step < 0.01 ? 3 : 2) : step < 1 ? 1 : 0)} {unit}
        </span>
      </div>
      <input
        type="range"
        className="mv-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {formulaHint && (
        <span className="text-[10px] font-mono-num text-slate-400">{formulaHint}</span>
      )}
    </div>
  );
}

export const GarageDock: React.FC<GarageDockProps> = ({
  design,
  stats,
  trackId,
  envCondition,
  totalLaps,
  blueprints,
  cameraPreset,
  showAirflow,
  showCutaway,
  showExploded,
  onChange,
  onTrackChange,
  onEnvChange,
  onLapsChange,
  onSaveBlueprint,
  onDeleteBlueprint,
  onLoadPreset,
  onCameraPreset,
  onToggleAirflow,
  onToggleCutaway,
  onToggleExploded,
  onDriveMyCar,
  onOpenMathAssembly,
}) => {
  const [tab, setTab] = useState<DockTab>('chassis');
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const { stalled } = computeSpoilerAero(design.spoilerAngle);
  const budgetPct = Math.min(100, Math.round((stats.budgetUsed / stats.budgetLimit) * 100));

  const miniPreviews = useMemo(
    () => (['gp', 'apex', 'oval', 'alpine', 'coastal'] as TrackId[]).map((id) => computeTrackMinimap(id)),
    []
  );

  const torquePts = useMemo(() => {
    const pts: string[] = [];
    const peak = Math.max(1, getEngineTorqueNm(design.enginePower, 5400));
    for (let i = 0; i <= 18; i++) {
      const rpm = IDLE_RPM + (i / 18) * (MAX_ENGINE_RPM - IDLE_RPM);
      const tq = getEngineTorqueNm(design.enginePower, rpm);
      const x = 10 + (i / 18) * 180;
      const y = 62 - (tq / (peak * 1.15)) * 50;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [design.enginePower]);

  const aeroPts = useMemo(() => {
    const pts: string[] = [];
    for (let ang = 0; ang <= 45; ang += 3) {
      const { cl } = computeSpoilerAero(ang);
      const x = 10 + (ang / 45) * 180;
      const y = 62 - (cl / 1.18) * 50;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const cur = computeSpoilerAero(design.spoilerAngle);
    return {
      poly: pts.join(' '),
      curX: 10 + (design.spoilerAngle / 45) * 180,
      curY: 62 - (cur.cl / 1.18) * 50,
    };
  }, [design.spoilerAngle]);

  const activeMeta = COMPONENT_ITEMS.find((c) => c.id === tab) ?? COMPONENT_ITEMS[0];

  return (
    <>
      {/* LEFT VERTICAL SIDEBAR: 10 Vehicle Component Systems */}
      <aside className="absolute left-3 top-3 bottom-[68px] z-20 w-[205px] hidden md:flex flex-col mv-hud rounded-xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-sky-400/20 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Box className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-xs font-semibold tracking-wide text-white uppercase">10 Car Systems</span>
          </div>
          <span className="text-[10px] font-mono-num text-sky-300/80">{COMPONENT_ITEMS.length}</span>
        </div>

        <nav className="flex-1 overflow-y-auto mv-scroll p-2 space-y-1">
          {COMPONENT_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setInspectorOpen(true);
                  onCameraPreset(item.preset);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all cursor-pointer border ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/30 to-blue-600/25 border-sky-400/70 text-white'
                    : 'border-transparent text-slate-300 hover:bg-sky-500/10 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-sky-300' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold truncate">{item.label}</div>
                    <div className="text-[9px] text-slate-400 truncate">{item.sub}</div>
                  </div>
                </div>
                {active && <ChevronRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
              </button>
            );
          })}
        </nav>

        <div className="px-3.5 py-2.5 border-t border-sky-400/20 bg-[#050e20]/80 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400 uppercase tracking-wider">Build Budget</span>
            <span className={`font-mono-num font-semibold ${stats.overBudget ? 'text-rose-400' : 'text-sky-300'}`}>
              ${(stats.budgetUsed / 1000).toFixed(1)}k / ${(stats.budgetLimit / 1000).toFixed(0)}k
            </span>
          </div>
          <div className="w-full h-1.5 bg-[#0f2140] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${stats.overBudget ? 'bg-rose-500' : 'bg-gradient-to-r from-sky-400 to-blue-500'}`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>
      </aside>

      {/* RIGHT INSPECTOR PANEL (drawer on mobile/tablet when inspectorOpen, pinned on desktop lg+) */}
      <aside
        className={`absolute right-3 top-3 bottom-[68px] z-20 w-[285px] max-w-[calc(100vw-24px)] flex-col mv-hud rounded-xl overflow-hidden ${
          inspectorOpen ? 'flex' : 'hidden lg:flex'
        }`}
      >
        <div className="px-4 py-2.5 border-b border-sky-400/20 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-sky-300/80">Workshop Component</div>
            <div className="font-display text-sm font-bold text-white leading-tight">{activeMeta.label}</div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onSaveBlueprint}
              className="p-1.5 rounded-md text-slate-300 hover:text-sky-300 hover:bg-sky-500/15 cursor-pointer"
              title="Save Blueprint"
            >
              <Save className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onLoadPreset(CAR_PRESETS.balanced)}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-sky-500/15 cursor-pointer"
              title="Reset Build"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setInspectorOpen(false)}
              className="lg:hidden p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-sky-500/15 cursor-pointer"
              title="Close Inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Quick System Switcher (< md where left sidebar is hidden) */}
        <div className="md:hidden px-3 py-2 border-b border-sky-400/15 bg-[#050e20]/70">
          <select
            value={tab}
            onChange={(e) => {
              const nextTab = e.target.value as DockTab;
              setTab(nextTab);
              const meta = COMPONENT_ITEMS.find((c) => c.id === nextTab);
              if (meta) onCameraPreset(meta.preset);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#08152b] border border-sky-400/30 text-xs font-semibold text-white"
          >
            {COMPONENT_ITEMS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} — {item.sub}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto mv-scroll p-4 space-y-4">
          {tab === 'chassis' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-wider text-slate-400">Vehicle Name</label>
                <input
                  type="text"
                  value={design.name}
                  maxLength={24}
                  onChange={(e) => onChange({ name: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#050e20] border border-sky-400/25 rounded-md text-white focus:outline-none focus:border-sky-400"
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Body Style</div>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: 'race', label: 'Race' },
                    { id: 'supercar', label: 'Super' },
                    { id: 'sports', label: 'Sports' },
                    { id: 'suv', label: 'SUV' },
                  ] as { id: VehicleBodyStyle; label: string }[]).map((opt) => {
                    const active = (design.bodyStyle ?? 'race') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ bodyStyle: opt.id })}
                        className={`py-1.5 rounded-md text-[10px] font-semibold cursor-pointer border ${
                          active ? 'bg-sky-500 text-slate-950 border-sky-300' : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <SliderField
                label="Body Length (L)"
                value={design.bodyLength}
                min={3.8}
                max={5.0}
                step={0.05}
                unit="m"
                formulaHint={`Volume: ${stats.bodyVolume.toFixed(2)} m³`}
                onChange={(bodyLength) => onChange({ bodyLength })}
              />
              <SliderField
                label="Body Width (W)"
                value={design.bodyWidth}
                min={1.65}
                max={2.2}
                step={0.01}
                unit="m"
                formulaHint={`Frontal Area A: ${stats.frontalArea.toFixed(2)} m²`}
                onChange={(bodyWidth) => onChange({ bodyWidth })}
              />
              <SliderField
                label="Body Height (H)"
                value={design.bodyHeight}
                min={0.95}
                max={1.45}
                step={0.01}
                unit="m"
                formulaHint={`Surface: ${stats.surfaceArea.toFixed(1)} m²`}
                onChange={(bodyHeight) => onChange({ bodyHeight })}
              />
              <SliderField
                label="Weight Reduction"
                value={design.weightReduction}
                min={0}
                max={380}
                step={10}
                unit="kg"
                formulaHint={`Dry: ${stats.chassisMass} kg · Wet: ${stats.totalMass} kg`}
                onChange={(weightReduction) => onChange({ weightReduction })}
              />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">Body Paint & Finish</div>
                <div className="flex flex-wrap items-center gap-2 mb-2.5">
                  {PAINT_SWATCHES.map((sw) => {
                    const active = design.paintHex.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        onClick={() => onChange({ paintHex: sw.hex })}
                        title={sw.name}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          active ? 'border-white scale-110' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['metallic', 'gloss', 'matte'] as PaintFinish[]).map((fin) => (
                    <button
                      key={fin}
                      onClick={() => onChange({ paintFinish: fin })}
                      className={`py-1 rounded text-[10px] capitalize font-semibold cursor-pointer border ${
                        (design.paintFinish ?? 'metallic') === fin
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                      }`}
                    >
                      {fin}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'engine' && (
            <div className="space-y-4">
              <SliderField
                label="Engine Power (P)"
                value={design.enginePower}
                min={180}
                max={720}
                step={10}
                unit="kW"
                formulaHint={`Torque: ${stats.peakTorqueNm} Nm · ${stats.powerToWeight} W/kg`}
                onChange={(enginePower) => onChange({ enginePower })}
              />
              <SliderField
                label="Fuel Tank (V)"
                value={design.fuelTank}
                min={15}
                max={95}
                step={1}
                unit="L"
                formulaHint={`+${stats.fuelMass} kg · Range ~${stats.rangeKm} km`}
                onChange={(fuelTank) => onChange({ fuelTank })}
              />
              <div className="bg-[#050e20]/85 border border-sky-400/20 rounded-lg p-2.5">
                <div className="text-[10px] text-sky-200/80 mb-1">Torque Curve τ(RPM)</div>
                <svg viewBox="0 0 200 70" className="w-full h-16">
                  <line x1="10" y1="62" x2="190" y2="62" stroke="#1e3a5f" strokeWidth="1" />
                  <polyline points={torquePts} fill="none" stroke="#38bdf8" strokeWidth="2.5" />
                </svg>
              </div>
            </div>
          )}

          {tab === 'gear' && (
            <div className="space-y-4">
              <SliderField
                label="Final Gear Ratio (G)"
                value={design.gearRatio}
                min={2.4}
                max={5.2}
                step={0.05}
                unit=":1"
                formulaHint={`1st Force: ${stats.wheelForce1st.toLocaleString()} N`}
                onChange={(gearRatio) => onChange({ gearRatio })}
              />
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-[#050e20] border border-sky-400/20 rounded-md p-2">
                  <div className="text-[9px] text-slate-400 uppercase">Gear Top</div>
                  <div className="font-mono-num text-white font-semibold mt-0.5">{stats.gearLimitedTopKmh} km/h</div>
                </div>
                <div className="bg-[#050e20] border border-sky-400/20 rounded-md p-2">
                  <div className="text-[9px] text-slate-400 uppercase">0–100 Sprint</div>
                  <div className="font-mono-num text-sky-300 font-semibold mt-0.5">{stats.zeroTo100s} s</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'wheels' && (
            <div className="space-y-4">
              <SliderField
                label="Wheel Radius (r)"
                value={design.wheelRadius}
                min={0.24}
                max={0.44}
                step={0.01}
                unit="m"
                formulaHint={`C = 2πr = ${stats.wheelCircumference.toFixed(3)} m/rev`}
                onChange={(wheelRadius) => onChange({ wheelRadius })}
              />
              <SliderField
                label="Tire Grip (μ)"
                value={design.tireGrip}
                min={0.9}
                max={1.55}
                step={0.01}
                unit="μ"
                formulaHint={`R60 Corner Limit: ${stats.cornerSpeedR60Kmh} km/h`}
                onChange={(tireGrip) => onChange({ tireGrip })}
              />
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Rim Design</div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'forged', label: 'Forged' },
                    { id: 'star', label: 'Star' },
                    { id: 'aero', label: 'Aero' },
                  ] as { id: RimStyle; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ rimStyle: opt.id })}
                      className={`py-1.5 rounded-md text-[10px] font-semibold cursor-pointer border ${
                        (design.rimStyle ?? 'forged') === opt.id
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'suspension' && (
            <div className="space-y-4">
              <SliderField
                label="Spring & Damper Stiffness"
                value={design.suspensionStiffness ?? 1.0}
                min={0.6}
                max={1.6}
                step={0.05}
                unit="k"
                formulaHint={`Corner Limit: ${stats.cornerSpeedR60Kmh} km/h`}
                onChange={(suspensionStiffness) => onChange({ suspensionStiffness })}
              />
              <SliderField
                label="Ride Height Offset"
                value={design.rideHeightOffset ?? 0}
                min={-0.05}
                max={0.07}
                step={0.01}
                unit="m"
                formulaHint={`Lower ride increases ground-effect downforce`}
                onChange={(rideHeightOffset) => onChange({ rideHeightOffset })}
              />
            </div>
          )}

          {tab === 'steering' && (
            <div className="space-y-4">
              <SliderField
                label="Steering Rack Ratio"
                value={design.steeringRatio ?? 13}
                min={10}
                max={18}
                step={0.5}
                unit=":1"
                formulaHint={`Lower ratio = quicker turn-in response`}
                onChange={(steeringRatio) => onChange({ steeringRatio })}
              />
              <div className="bg-[#050e20] border border-sky-400/20 rounded-lg p-3 text-xs text-slate-300">
                Ackermann steering geometry scales wheel lock angle dynamically with velocity in Test Track and Open World.
              </div>
            </div>
          )}

          {tab === 'brakes' && (
            <div className="space-y-4">
              <SliderField
                label="Brake Rotor & Caliper Stage"
                value={design.brakeLevel ?? 3}
                min={1}
                max={5}
                step={1}
                unit="Stg"
                formulaHint={`100→0 Stop Distance: ${stats.braking100To0m} m`}
                onChange={(brakeLevel) => onChange({ brakeLevel })}
              />
              <div className="bg-[#050e20] border border-sky-400/20 rounded-lg p-3 text-xs space-y-1">
                <div className="text-[10px] uppercase text-slate-400">Stopping Equation</div>
                <div className="font-mono-num text-amber-300">d = v² / (2 · μ · η_brake · g)</div>
              </div>
            </div>
          )}

          {tab === 'exhaust' && (
            <div className="space-y-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Exhaust Architecture</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'dual', label: 'Dual Center' },
                  { id: 'quad', label: 'Quad GT' },
                  { id: 'side', label: 'Side-Exit' },
                ] as { id: ExhaustStyle; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => onChange({ exhaustStyle: opt.id })}
                    className={`py-2 px-1 rounded-lg text-[10px] font-semibold cursor-pointer border ${
                      (design.exhaustStyle ?? 'dual') === opt.id
                        ? 'bg-orange-500 text-white border-orange-300'
                        : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-300">
                Quad GT adds +2.5% exhaust scavenging power; Side-Exit Race pipes add +4.0% peak output.
              </p>
            </div>
          )}

          {tab === 'aero' && (
            <div className="space-y-4">
              <SliderField
                label="Spoiler Angle (θ)"
                value={design.spoilerAngle}
                min={0}
                max={45}
                step={1}
                unit="°"
                formulaHint={stalled ? `Stall >32° · Cd ${stats.effectiveCd}` : `C_L ${stats.spoilerLiftCl} · ${stats.downforceAt200} N`}
                onChange={(spoilerAngle) => onChange({ spoilerAngle })}
              />
              <div className="grid grid-cols-4 gap-1">
                {([
                  { id: 'swan-neck', label: 'Swan' },
                  { id: 'gt-dual', label: 'Dual' },
                  { id: 'lip', label: 'Lip' },
                  { id: 'none', label: 'None' },
                ] as { id: SpoilerStyle; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ spoilerStyle: opt.id })}
                    className={`py-1.5 rounded-md text-[10px] font-semibold cursor-pointer border ${
                      (design.spoilerStyle ?? 'swan-neck') === opt.id
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <SliderField
                label="Aero Drag (Cd)"
                value={design.aeroDragCd}
                min={0.22}
                max={0.52}
                step={0.01}
                unit="Cd"
                formulaHint={`Drag @200 km/h: ${stats.dragForceAt200} N`}
                onChange={(aeroDragCd) => onChange({ aeroDragCd })}
              />
              <div className="bg-[#050e20] border border-sky-400/20 rounded-lg p-2.5">
                <div className="text-[10px] text-sky-200/80 mb-1">
                  Wing Lift C_L(θ) {stalled ? '· Stall!' : ''}
                </div>
                <svg viewBox="0 0 200 70" className="w-full h-16">
                  <line x1="10" y1="62" x2="190" y2="62" stroke="#1e3a5f" strokeWidth="1" />
                  <polyline points={aeroPts.poly} fill="none" stroke="#818cf8" strokeWidth="2.5" />
                  <circle cx={aeroPts.curX} cy={aeroPts.curY} r="4" fill={stalled ? '#f43f5e' : '#38bdf8'} />
                </svg>
              </div>
            </div>
          )}

          {tab === 'lights' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Headlight Projector Tint</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'xenon', label: 'Xenon White' },
                    { id: 'laser-blue', label: 'Laser Blue' },
                    { id: 'amber', label: 'GT Amber' },
                    { id: 'violet', label: 'Plasma Violet' },
                  ] as { id: HeadlightTint; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onChange({ headlightTint: opt.id })}
                      className={`py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer border ${
                        (design.headlightTint ?? 'xenon') === opt.id
                          ? 'bg-purple-500 text-white border-purple-300'
                          : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Interior & Bucket Seat Trim</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'carbon', label: 'Stealth Carbon' },
                    { id: 'crimson', label: 'Crimson Alcantara' },
                    { id: 'cobalt', label: 'Cobalt Race' },
                    { id: 'tan', label: 'Heritage Tan' },
                  ] as { id: InteriorTrim; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onChange({ interiorTrim: opt.id })}
                      className={`py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer border ${
                        (design.interiorTrim ?? 'carbon') === opt.id
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-[#050e20] text-slate-300 border-sky-400/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'math' && (() => {
            const env = ENV_CONDITIONS[envCondition];
            const thetaRad = (design.spoilerAngle * Math.PI) / 180;
            const rho = env.airDensity;
            const equations = [
              { name: 'Wheel Circumference', formula: 'C = 2πr', sub: `2π × ${design.wheelRadius.toFixed(2)} m`, result: `${stats.wheelCircumference.toFixed(3)} m`, color: 'text-white' },
              { name: '1st-Gear Tractive Force', formula: 'F = (τ · G_1 · G · η) / r', sub: `${stats.peakTorqueNm} Nm · ${design.gearRatio.toFixed(2)}:1`, result: `${stats.wheelForce1st.toLocaleString()} N`, color: 'text-sky-300' },
              { name: 'Aero Drag (@200 km/h)', formula: 'F_d = ½ρv² · Cd · A', sub: `ρ=${rho} · Cd=${stats.effectiveCd}`, result: `${stats.dragForceAt200.toLocaleString()} N`, color: 'text-rose-300' },
              { name: 'Wing Downforce (@200 km/h)', formula: 'F↓ = ½ρv² · C_L(θ) · A', sub: `θ=${design.spoilerAngle}° (${thetaRad.toFixed(2)} rad)`, result: `${stats.downforceAt200.toLocaleString()} N`, color: 'text-sky-300' },
              { name: 'Cornering Speed (R = 60m)', formula: 'v = √(μ · N · R / m)', sub: `μ=${design.tireGrip.toFixed(2)} · m=${stats.totalMass} kg`, result: `${stats.cornerSpeedR60Kmh} km/h`, color: 'text-emerald-300' },
              { name: 'Braking Distance (100→0)', formula: 'd = v² / (2 · a_brake)', sub: `Stage ${design.brakeLevel ?? 3} calipers`, result: `${stats.braking100To0m} m`, color: 'text-amber-300' },
            ];
            return (
              <div className="space-y-2">
                {equations.map((eq) => (
                  <div key={eq.name} className="bg-[#050e20] border border-sky-400/20 rounded-lg px-2.5 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[10px] font-semibold text-slate-200 truncate">{eq.name}</span>
                      <span className={`font-mono-num text-[11px] font-bold shrink-0 ${eq.color}`}>{eq.result}</span>
                    </div>
                    <div className="font-mono-num text-[10px] text-sky-300/90 mt-0.5">{eq.formula}</div>
                    <div className="font-mono-num text-[9px] text-slate-400 mt-0.5 truncate">{eq.sub}</div>
                  </div>
                ))}
              </div>
            );
          })()}

          {tab === 'maps' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {miniPreviews.map((mp) => {
                  const cfg = TRACK_MAPS[mp.trackId];
                  const active = trackId === mp.trackId;
                  return (
                    <button
                      key={mp.trackId}
                      onClick={() => onTrackChange(mp.trackId)}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        active ? 'bg-sky-500/20 border-sky-400 text-white' : 'bg-[#050e20] border-sky-400/15 text-slate-300'
                      }`}
                    >
                      <svg viewBox="0 0 100 100" className="w-full h-11 mb-1">
                        <polygon points={mp.pathPoints.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke={active ? '#38bdf8' : '#64748b'} strokeWidth="7" strokeLinejoin="round" />
                      </svg>
                      <div className="text-[10px] font-semibold truncate">{cfg.name}</div>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['dry', 'wet', 'desert'] as EnvConditionId[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => onEnvChange(id)}
                    className={`py-1.5 text-[11px] font-medium rounded-md capitalize cursor-pointer ${
                      envCondition === id ? 'bg-sky-500 text-slate-950 font-semibold' : 'bg-[#0c1d3d] text-slate-300'
                    }`}
                  >
                    {ENV_CONDITIONS[id].label.split(' ')[0]}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[1, 2, 3, 5].map((l) => (
                  <button
                    key={l}
                    onClick={() => onLapsChange(l)}
                    className={`py-1 text-xs font-mono-num rounded-md cursor-pointer ${
                      totalLaps === l ? 'bg-sky-500/35 text-white border border-sky-400/50 font-semibold' : 'bg-[#0c1d3d] text-slate-300'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'blueprints' && (
            <div className="space-y-2">
              {Object.entries(CAR_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  onClick={() => onLoadPreset(preset)}
                  className="w-full px-3 py-2 rounded-lg bg-[#050e20] border border-sky-400/20 hover:border-sky-400 text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold text-white">{preset.name}</div>
                  <div className="text-[10px] font-mono-num text-slate-400">
                    {preset.enginePower} kW · θ {preset.spoilerAngle}° · r {preset.wheelRadius}m
                  </div>
                </button>
              ))}
              {blueprints.map((bp) => (
                <div key={bp.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#050e20] border border-sky-400/20">
                  <button onClick={() => onLoadPreset(bp.design)} className="text-left min-w-0 cursor-pointer">
                    <div className="text-xs font-semibold text-sky-300 truncate">{bp.label}</div>
                    <div className="text-[10px] font-mono-num text-slate-400">{bp.design.enginePower} kW</div>
                  </button>
                  <button onClick={() => onDeleteBlueprint(bp.id)} className="text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-sky-400/20 flex items-center justify-between gap-2">
            <div className="space-y-1 text-[11px]">
              <div className="text-[10px] uppercase tracking-wider text-sky-300/80 font-semibold">Prediction</div>
              <div className="flex justify-between gap-3"><span className="text-slate-400">Top</span><span className="font-mono-num text-white font-semibold">{stats.topSpeedKmh} km/h</span></div>
              <div className="flex justify-between gap-3"><span className="text-slate-400">0–100</span><span className="font-mono-num text-sky-300 font-semibold">{stats.zeroTo100s} s</span></div>
              <div className="flex justify-between gap-3"><span className="text-slate-400">Stop</span><span className="font-mono-num text-amber-300 font-semibold">{stats.braking100To0m} m</span></div>
            </div>
            <PerformanceRadar stats={stats} />
          </div>
        </div>

        <div className="p-3 border-t border-sky-400/20 bg-[#050e20]/80">
          <button
            onClick={() => {
              onSaveBlueprint();
              if (onDriveMyCar) onDriveMyCar();
            }}
            className="w-full py-2 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold cursor-pointer"
          >
            Done — Drive My Car
          </button>
        </div>
      </aside>

      {/* BOTTOM-CENTER CAMERA & INSPECTION BAR */}
      <div className="absolute bottom-3 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 sm:max-w-[calc(100vw-16px)] overflow-x-auto flex items-center justify-start sm:justify-center gap-1 sm:gap-1.5 mv-hud rounded-xl p-1">
        {(['hero', 'wheel', 'aero', 'top'] as GarageCameraPreset[]).map((p) => (
          <button
            key={p}
            onClick={() => onCameraPreset(p)}
            className={`px-2.5 sm:px-3 py-1.5 text-[11px] font-medium rounded-lg capitalize cursor-pointer shrink-0 ${
              cameraPreset === p ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            {p}
          </button>
        ))}
        <div className="w-px h-5 bg-sky-400/20 mx-0.5 shrink-0" />
        <button
          onClick={onToggleAirflow}
          className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] font-medium rounded-lg cursor-pointer shrink-0 ${
            showAirflow ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Wind className="w-3 h-3" /> Airflow
        </button>
        <button
          onClick={onToggleCutaway}
          className={`px-2 sm:px-2.5 py-1.5 text-[11px] font-medium rounded-lg cursor-pointer shrink-0 ${
            showCutaway ? 'bg-sky-400/30 text-white border border-sky-300/50' : 'text-slate-300 hover:text-white'
          }`}
        >
          X-Ray
        </button>
        <button
          onClick={onToggleExploded}
          className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] font-medium rounded-lg cursor-pointer shrink-0 ${
            showExploded ? 'bg-purple-500/35 text-purple-100 border border-purple-400/60' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Layers className="w-3 h-3" /> Explode
        </button>
        {onOpenMathAssembly && (
          <button
            onClick={onOpenMathAssembly}
            className="px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[#a855f7]/25 border border-[#a855f7]/50 text-[#e9d5ff] hover:text-white cursor-pointer shrink-0"
          >
            Math Join
          </button>
        )}
        {!inspectorOpen && (
          <button
            onClick={() => setInspectorOpen(true)}
            className="lg:hidden px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-sky-500 text-slate-950 cursor-pointer shrink-0"
          >
            Tune
          </button>
        )}
      </div>
    </>
  );
};
