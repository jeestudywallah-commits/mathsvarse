import React, { useState } from 'react';
import {
  BookmarkPlus,
  Calculator,
  Combine,
  Cpu,
  Eye,
  FlipHorizontal2,
  Lock,
  Minus,
  Palette,
  Sliders,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { computeDistanceBetweenPoints, computeObjectMathMetrics } from '../../math/cadMath';
import {
  BooleanOpType,
  CadAlignAxis,
  CadMaterialPreset,
  CadObject,
} from '../../math/cadTypes';
import { getPresetMaterialProps } from '../../three/cadGeometries';

interface CreatorRightSidebarProps {
  selectedObjects: CadObject[];
  meshStatsById: Record<string, { volume: number; surfaceArea: number; triangleCount: number }>;
  vertexEditMode: boolean;
  selectedVertexIndex: number | null;
  selectedVertexCoords: [number, number, number] | null;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onUpdateObject: (id: string, patch: Partial<CadObject>) => void;
  onUpdateParams: (id: string, patch: Partial<CadObject['params']>) => void;
  onBooleanOp: (op: BooleanOpType) => void;
  onMirror: (axis: CadAlignAxis) => void;
  onToggleVertexEdit: () => void;
  onNudgeVertex: (dx: number, dy: number, dz: number) => void;
  onSaveAsAsset: (obj: CadObject) => void;
  onOpenSketchModal: (mode: 'extrude' | 'revolve') => void;
}

type InspectorTab = 'props' | 'mat' | 'math' | 'mesh';

const COLOR_SWATCHES = [
  '#38bdf8',
  '#f97316',
  '#a855f7',
  '#10b981',
  '#f43f5e',
  '#eab308',
  '#e2e8f0',
  '#334155',
  '#ec4899',
  '#b45309',
];

const MATERIAL_PRESETS: { id: CadMaterialPreset; label: string }[] = [
  { id: 'plastic', label: 'Plastic' },
  { id: 'metallic', label: 'Metallic' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'glass', label: 'Glass' },
  { id: 'wood', label: 'Wood' },
  { id: 'rubber', label: 'Rubber' },
  { id: 'concrete', label: 'Concrete' },
];

export const CreatorRightSidebar: React.FC<CreatorRightSidebarProps> = ({
  selectedObjects,
  meshStatsById,
  vertexEditMode,
  selectedVertexIndex,
  selectedVertexCoords,
  mobileOpen = false,
  onCloseMobile,
  onUpdateObject,
  onUpdateParams,
  onBooleanOp,
  onMirror,
  onToggleVertexEdit,
  onNudgeVertex,
  onSaveAsAsset,
  onOpenSketchModal,
}) => {
  const [tab, setTab] = useState<InspectorTab>('props');
  const primary = selectedObjects[0] ?? null;
  const second = selectedObjects[1] ?? null;

  const numInput = (
    label: string,
    val: number,
    step: number,
    min: number | undefined,
    onChange: (n: number) => void
  ) => (
    <label className="grid gap-0.5">
      <span className="text-[10px] text-slate-400">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        value={Number.isFinite(val) ? Number(val.toFixed(2)) : 0}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) onChange(min !== undefined ? Math.max(min, parsed) : parsed);
        }}
        className="w-full px-2 py-1 rounded bg-[#050e1f] border border-[#1d3f6e] text-xs font-mono-num text-white focus:outline-none focus:border-[#38bdf8]"
      />
    </label>
  );

  return (
    <aside
      className={`${
        mobileOpen
          ? 'flex fixed inset-y-0 right-0 top-[106px] z-30 shadow-2xl'
          : 'hidden md:flex'
      } w-72 xl:w-80 shrink-0 bg-[#081529] border-l border-[#183653] flex-col min-h-0`}
    >
      {mobileOpen && onCloseMobile && (
        <div className="md:hidden px-3 py-1.5 border-b border-[#183653] flex justify-start">
          <button onClick={onCloseMobile} className="text-[11px] font-semibold text-sky-300 cursor-pointer">
            Close Inspector
          </button>
        </div>
      )}
      <div className="p-2.5 border-b border-[#183653] grid grid-cols-4 gap-1 bg-[#050e1f]">
        {(
          [
            { id: 'props', label: 'Props', icon: Sliders },
            { id: 'mat', label: 'Material', icon: Palette },
            { id: 'math', label: 'Math', icon: Calculator },
            { id: 'mesh', label: 'Model', icon: Cpu },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-col items-center py-1 rounded text-[10px] font-semibold cursor-pointer ${
              tab === id
                ? 'bg-[#38bdf8] text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white hover:bg-[#0d2142]'
            }`}
          >
            <Icon className="w-3 h-3 mb-0.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {!primary ? (
        <div className="flex-1 p-4 flex flex-col justify-center items-center text-center gap-2 text-slate-400">
          <Sliders className="w-7 h-7 text-[#38bdf8]/60" />
          <p className="text-xs font-semibold text-white">No Object Selected</p>
          <p className="text-[11px] leading-relaxed">
            Click any 3D object on the workplane (hold Shift to multi-select) or drag a shape from the left library.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto mv-scroll p-3 space-y-3">
          {/* Header summary */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#183653]">
            <input
              type="text"
              value={primary.name}
              onChange={(e) => onUpdateObject(primary.id, { name: e.target.value })}
              className="flex-1 min-w-0 px-2 py-1 rounded bg-[#050e1f] border border-[#1d3f6e] text-xs font-bold text-white"
            />
            <button
              onClick={() => onUpdateObject(primary.id, { locked: !primary.locked })}
              className={`p-1.5 rounded border cursor-pointer ${
                primary.locked
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-[#0b1c36] border-[#1d3f6e] text-slate-300'
              }`}
              title={primary.locked ? 'Unlock object' : 'Lock object'}
            >
              {primary.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => onUpdateObject(primary.id, { visible: !primary.visible })}
              className="p-1.5 rounded bg-[#0b1c36] border border-[#1d3f6e] text-slate-300 hover:text-white cursor-pointer"
              title="Toggle visibility"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Solid vs Hole Toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-[#050e1f] p-1 rounded-lg">
            <button
              onClick={() => onUpdateObject(primary.id, { isHole: false })}
              className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                !primary.isHole ? 'bg-[#078bdc] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Solid
            </button>
            <button
              onClick={() => onUpdateObject(primary.id, { isHole: true })}
              className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                primary.isHole ? 'bg-rose-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Hole (Cutter)
            </button>
          </div>

          {selectedObjects.length >= 2 && (
            <div className="p-2.5 rounded-lg bg-[#0d2142] border border-[#38bdf8]/40 space-y-2">
              <div className="text-[11px] font-bold text-[#38bdf8]">
                {selectedObjects.length} Objects Selected — CSG Booleans
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => onBooleanOp('union')}
                  className="py-1.5 px-2 rounded bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-[11px] font-semibold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Combine className="w-3 h-3" /> Union
                </button>
                <button
                  onClick={() => onBooleanOp('subtract')}
                  className="py-1.5 px-2 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Minus className="w-3 h-3" /> Subtract
                </button>
                <button
                  onClick={() => onBooleanOp('intersect')}
                  className="py-1.5 px-2 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Sparkles className="w-3 h-3" /> Intersect
                </button>
              </div>
            </div>
          )}

          {tab === 'props' && (
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-sky-300 mb-1.5">Dimensions (W × H × D)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {numInput('Width', primary.params.width, 0.2, 0.15, (v) =>
                    onUpdateParams(primary.id, { width: v })
                  )}
                  {numInput('Height', primary.params.height, 0.2, 0.15, (v) =>
                    onUpdateParams(primary.id, { height: v })
                  )}
                  {numInput('Depth', primary.params.depth, 0.2, 0.15, (v) =>
                    onUpdateParams(primary.id, { depth: v })
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-sky-300">Position (X, Y, Z)</span>
                  <button
                    onClick={() =>
                      onUpdateObject(primary.id, {
                        position: [
                          primary.position[0],
                          Number(((primary.params.height * primary.scale[1]) * 0.5).toFixed(3)),
                          primary.position[2],
                        ],
                      })
                    }
                    className="text-[10px] text-emerald-300 hover:underline cursor-pointer"
                  >
                    Drop to Grid
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {numInput('X', primary.position[0], 0.25, undefined, (v) =>
                    onUpdateObject(primary.id, { position: [v, primary.position[1], primary.position[2]] })
                  )}
                  {numInput('Y', primary.position[1], 0.25, undefined, (v) =>
                    onUpdateObject(primary.id, { position: [primary.position[0], v, primary.position[2]] })
                  )}
                  {numInput('Z', primary.position[2], 0.25, undefined, (v) =>
                    onUpdateObject(primary.id, { position: [primary.position[0], primary.position[1], v] })
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-sky-300 mb-1.5">Rotation (°)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {numInput('Rot X', primary.rotation[0], 15, undefined, (v) =>
                    onUpdateObject(primary.id, { rotation: [v, primary.rotation[1], primary.rotation[2]] })
                  )}
                  {numInput('Rot Y', primary.rotation[1], 15, undefined, (v) =>
                    onUpdateObject(primary.id, { rotation: [primary.rotation[0], v, primary.rotation[2]] })
                  )}
                  {numInput('Rot Z', primary.rotation[2], 15, undefined, (v) =>
                    onUpdateObject(primary.id, { rotation: [primary.rotation[0], primary.rotation[1], v] })
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-sky-300 mb-1.5">Scale Multiplier</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {numInput('Scale X', primary.scale[0], 0.1, 0.1, (v) =>
                    onUpdateObject(primary.id, { scale: [v, primary.scale[1], primary.scale[2]] })
                  )}
                  {numInput('Scale Y', primary.scale[1], 0.1, 0.1, (v) =>
                    onUpdateObject(primary.id, { scale: [primary.scale[0], v, primary.scale[2]] })
                  )}
                  {numInput('Scale Z', primary.scale[2], 0.1, 0.1, (v) =>
                    onUpdateObject(primary.id, { scale: [primary.scale[0], primary.scale[1], v] })
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-[#183653] space-y-2">
                <div className="text-[11px] font-semibold text-sky-300">Geometry Parameters</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {numInput('Segments', primary.params.segments, 2, 6, (v) =>
                    onUpdateParams(primary.id, { segments: Math.min(64, Math.round(v)) })
                  )}
                  {numInput('Corner Radius', primary.params.cornerRadius, 0.05, 0, (v) =>
                    onUpdateParams(primary.id, { cornerRadius: v })
                  )}
                  {numInput('Bevel / Chamfer', primary.params.bevelSize, 0.02, 0, (v) =>
                    onUpdateParams(primary.id, { bevelSize: v })
                  )}
                  {numInput('Wall / Tube', primary.params.tubeThickness, 0.05, 0.05, (v) =>
                    onUpdateParams(primary.id, { tubeThickness: v })
                  )}
                </div>

                {primary.kind === 'gear' &&
                  numInput('Teeth Count', primary.params.teethCount, 1, 6, (v) =>
                    onUpdateParams(primary.id, { teethCount: Math.round(v) })
                  )}
                {primary.kind === 'spring' &&
                  numInput('Coil Turns', primary.params.coilTurns, 1, 2, (v) =>
                    onUpdateParams(primary.id, { coilTurns: Math.round(v) })
                  )}
                {(primary.kind === 'polygon' || primary.kind === 'stairs' || primary.kind === 'pyramid') &&
                  numInput(primary.kind === 'stairs' ? 'Step Count' : 'Polygon Sides', primary.params.sides, 1, 3, (v) =>
                    onUpdateParams(primary.id, { sides: Math.round(v) })
                  )}
                {primary.kind === 'text' && (
                  <label className="grid gap-0.5">
                    <span className="text-[10px] text-slate-400">3D Text String</span>
                    <input
                      type="text"
                      maxLength={10}
                      value={primary.params.textValue}
                      onChange={(e) => onUpdateParams(primary.id, { textValue: e.target.value })}
                      className="px-2 py-1 rounded bg-[#050e1f] border border-[#1d3f6e] text-xs text-white"
                    />
                  </label>
                )}
              </div>

              <button
                onClick={() => onSaveAsAsset(primary)}
                className="w-full py-2 px-3 rounded-lg bg-[#103456] hover:bg-[#174875] border border-[#38bdf8]/40 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-[#38bdf8]" /> Save Part to Library
              </button>
            </div>
          )}

          {tab === 'mat' && (
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-sky-300 mb-1.5">Color Swatches</div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => onUpdateObject(primary.id, { color: hex, isHole: false })}
                      className={`w-6 h-6 rounded-md border cursor-pointer ${
                        primary.color.toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Set color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={primary.color}
                    onChange={(e) => onUpdateObject(primary.id, { color: e.target.value, isHole: false })}
                    className="w-7 h-6 rounded bg-transparent border border-[#1d3f6e] cursor-pointer"
                    aria-label="Custom color picker"
                  />
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-sky-300 mb-1.5">Surface Material</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MATERIAL_PRESETS.map((mat) => (
                    <button
                      key={mat.id}
                      onClick={() => {
                        const presetProps = getPresetMaterialProps(mat.id);
                        onUpdateObject(primary.id, {
                          material: mat.id,
                          roughness: presetProps.roughness,
                          metalness: presetProps.metalness,
                          opacity: presetProps.opacity,
                        });
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        primary.material === mat.id
                          ? 'bg-[#38bdf8] text-slate-950 border-[#7dd3fc] font-bold'
                          : 'bg-[#0b1c36] border-[#1d3f6e] text-slate-200 hover:border-[#38bdf8]'
                      }`}
                    >
                      {mat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#183653]">
                <label className="grid gap-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300">Roughness</span>
                    <span className="font-mono-num text-sky-300">{primary.roughness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={primary.roughness}
                    onChange={(e) => onUpdateObject(primary.id, { roughness: Number(e.target.value) })}
                    className="accent-[#38bdf8]"
                  />
                </label>

                <label className="grid gap-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300">Metallic Intensity</span>
                    <span className="font-mono-num text-sky-300">{primary.metalness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={primary.metalness}
                    onChange={(e) => onUpdateObject(primary.id, { metalness: Number(e.target.value) })}
                    className="accent-[#38bdf8]"
                  />
                </label>

                <label className="grid gap-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300">Opacity (Transparency)</span>
                    <span className="font-mono-num text-sky-300">{Math.round(primary.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={primary.opacity}
                    onChange={(e) => onUpdateObject(primary.id, { opacity: Number(e.target.value) })}
                    className="accent-[#38bdf8]"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'math' && (() => {
            const metrics = computeObjectMathMetrics(primary, meshStatsById[primary.id]);
            const distInfo = second
              ? computeDistanceBetweenPoints(primary.position, second.position)
              : null;
            return (
              <div className="space-y-3">
                <div className="p-2.5 rounded-lg bg-[#0b1c36] border border-[#1d3f6e] space-y-1.5">
                  <div className="text-xs font-bold text-[#38bdf8]">{metrics.formulaTitle}</div>
                  <div className="text-[11px] font-mono-num text-white bg-[#050e1f] px-2 py-1.5 rounded">
                    {metrics.formulaText}
                  </div>
                  <div className="text-[11px] text-emerald-300 font-mono-num">
                    {metrics.substitutionText}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 rounded-lg bg-[#0b1c36] border border-[#1d3f6e]">
                    <div className="text-[10px] text-slate-400">Volume (V)</div>
                    <div className="text-sm font-bold font-mono-num text-white">{metrics.volume} u³</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#0b1c36] border border-[#1d3f6e]">
                    <div className="text-[10px] text-slate-400">Surface Area (A)</div>
                    <div className="text-sm font-bold font-mono-num text-white">{metrics.surfaceArea} u²</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#0b1c36] border border-[#1d3f6e]">
                    <div className="text-[10px] text-slate-400">Base Perimeter</div>
                    <div className="text-sm font-bold font-mono-num text-white">
                      {metrics.perimeter !== null ? `${metrics.perimeter} u` : '—'}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#0b1c36] border border-[#1d3f6e]">
                    <div className="text-[10px] text-slate-400">Triangles</div>
                    <div className="text-sm font-bold font-mono-num text-sky-300">{metrics.triangleCount}</div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#0b1c36] border border-[#1d3f6e] space-y-1 text-[11px]">
                  <div className="text-sky-300 font-semibold">3D Coordinates & Ratios</div>
                  <div className="font-mono-num text-slate-200">
                    Center (X, Y, Z): ({metrics.coordinates.join(', ')})
                  </div>
                  <div className="font-mono-num text-slate-300">
                    Aspect W:H:D = 1 : {(metrics.height / Math.max(0.01, metrics.width)).toFixed(2)} :{' '}
                    {(metrics.depth / Math.max(0.01, metrics.width)).toFixed(2)}
                  </div>
                </div>

                {distInfo && second && (
                  <div className="p-2.5 rounded-lg bg-[#0d2142] border border-[#a855f7]/50 space-y-1 text-[11px]">
                    <div className="text-[#c084fc] font-bold">
                      Point-to-Point Vector ({primary.name} → {second.name})
                    </div>
                    <div className="font-mono-num text-white">
                      d = √(Δx²+Δy²+Δz²) = {distInfo.distance} u
                    </div>
                    <div className="font-mono-num text-slate-300">
                      Δ = ({distInfo.dx}, {distInfo.dy}, {distInfo.dz}) · Elevation {distInfo.angleDegXY}°
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {tab === 'mesh' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-sky-300">Mirror & Symmetry</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['x', 'y', 'z'] as CadAlignAxis[]).map((axis) => (
                    <button
                      key={axis}
                      onClick={() => onMirror(axis)}
                      className="py-1.5 rounded bg-[#0b1c36] hover:bg-[#133262] border border-[#1d3f6e] text-xs font-semibold text-white uppercase flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <FlipHorizontal2 className="w-3 h-3 text-[#38bdf8]" /> {axis}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#183653]">
                <div className="text-[11px] font-semibold text-sky-300">Surface Subdivision</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[0, 1, 2].map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => onUpdateParams(primary.id, { subdivisionLevel: lvl })}
                      className={`py-1.5 rounded text-xs font-semibold border cursor-pointer ${
                        primary.params.subdivisionLevel === lvl
                          ? 'bg-[#38bdf8] text-slate-950 border-[#7dd3fc] font-bold'
                          : 'bg-[#0b1c36] border-[#1d3f6e] text-slate-200'
                      }`}
                    >
                      Level {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#183653]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-sky-300">Vertex & Mesh Editing</span>
                  <button
                    onClick={onToggleVertexEdit}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      vertexEditMode
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#103456] text-sky-200 border border-[#38bdf8]/40'
                    }`}
                  >
                    {vertexEditMode ? 'Exit Vertex Mode' : 'Edit Vertices'}
                  </button>
                </div>
                {vertexEditMode && (
                  <div className="p-2.5 rounded-lg bg-[#0b1c36] border border-amber-400/40 space-y-2 text-[11px]">
                    {selectedVertexIndex === null ? (
                      <p className="text-slate-300">
                        Click directly on any yellow vertex on the selected mesh in the 3D viewport to select and sculpt it.
                      </p>
                    ) : (
                      <>
                        <div className="font-mono-num text-amber-300 font-semibold">
                          Vertex #{selectedVertexIndex}: ({selectedVertexCoords?.join(', ')})
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          <button onClick={() => onNudgeVertex(-0.15, 0, 0)} className="py-1 rounded bg-[#103456] hover:bg-[#1a4975] text-white cursor-pointer">−X</button>
                          <button onClick={() => onNudgeVertex(0, 0.15, 0)} className="py-1 rounded bg-[#103456] hover:bg-[#1a4975] text-white cursor-pointer">+Y</button>
                          <button onClick={() => onNudgeVertex(0.15, 0, 0)} className="py-1 rounded bg-[#103456] hover:bg-[#1a4975] text-white cursor-pointer">+X</button>
                          <button onClick={() => onNudgeVertex(0, 0, -0.15)} className="py-1 rounded bg-[#103456] hover:bg-[#1a4975] text-white cursor-pointer">−Z</button>
                          <button onClick={() => onNudgeVertex(0, -0.15, 0)} className="py-1 rounded bg-[#103456] hover:bg-[#1a4975] text-white cursor-pointer">−Y</button>
                          <button onClick={() => onNudgeVertex(0, 0, 0.15)} className="py-1 rounded bg-[#103456] hover:bg-[#1a4975] text-white cursor-pointer">+Z</button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#183653]">
                <button
                  onClick={() => onOpenSketchModal('extrude')}
                  className="py-1.5 px-2 rounded bg-[#0b1c36] hover:bg-[#133262] border border-[#1d3f6e] text-xs font-semibold text-[#38bdf8] cursor-pointer"
                >
                  2D Sketch Extrude
                </button>
                <button
                  onClick={() => onOpenSketchModal('revolve')}
                  className="py-1.5 px-2 rounded bg-[#0b1c36] hover:bg-[#133262] border border-[#1d3f6e] text-xs font-semibold text-[#c084fc] cursor-pointer"
                >
                  Lathe Revolve
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
