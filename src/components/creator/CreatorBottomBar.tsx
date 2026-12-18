import React from 'react';
import { Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import { computeObjectMathMetrics } from '../../math/cadMath';
import { CadObject } from '../../math/cadTypes';

interface CreatorBottomBarProps {
  objects: CadObject[];
  selectedIds: string[];
  meshStatsById: Record<string, { volume: number; surfaceArea: number; triangleCount: number }>;
  projectName: string;
  lastSavedText: string;
  onSelectId: (id: string, multi: boolean) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
}

export const CreatorBottomBar: React.FC<CreatorBottomBarProps> = ({
  objects,
  selectedIds,
  meshStatsById,
  projectName,
  lastSavedText,
  onSelectId,
  onToggleVisible,
  onToggleLock,
}) => {
  const primary = objects.find((o) => o.id === selectedIds[0]) ?? null;
  const metrics = primary ? computeObjectMathMetrics(primary, meshStatsById[primary.id]) : null;
  const totalTriangles = Object.values(meshStatsById).reduce((acc, s) => acc + s.triangleCount, 0);

  return (
    <div className="h-24 shrink-0 bg-[#071326] border-t border-[#183653] flex items-stretch divide-x divide-[#183653] text-xs">
      {/* Object Hierarchy List */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="px-3 py-1 border-b border-[#183653] flex items-center justify-between text-[10px] text-slate-400">
          <span className="font-semibold text-sky-300">Scene Objects ({objects.length})</span>
          <span>Click to select · Ctrl/Shift+Click to multi-select</span>
        </div>
        <div className="flex-1 overflow-x-auto mv-scroll px-2 py-1.5 flex items-center gap-1.5">
          {objects.length === 0 ? (
            <span className="text-[11px] text-slate-500 px-2">Workplane empty — add a shape from the left library.</span>
          ) : (
            objects.map((obj) => {
              const isSel = selectedIds.includes(obj.id);
              return (
                <div
                  key={obj.id}
                  className={`shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-lg border ${
                    isSel
                      ? 'bg-[#103456] border-[#38bdf8] text-white'
                      : 'bg-[#0b1c36] border-[#1d3f6e] text-slate-300 hover:border-[#38bdf8]/60'
                  }`}
                >
                  <button
                    onClick={(e) => onSelectId(obj.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                    className="flex items-center gap-1.5 cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-sm border border-white/30"
                      style={{ backgroundColor: obj.isHole ? '#f43f5e' : obj.color }}
                    />
                    <span className="text-[11px] font-medium max-w-[110px] truncate">{obj.name}</span>
                    {obj.isHole && <span className="text-[9px] text-rose-300 font-bold">HOLE</span>}
                    {obj.groupId && <span className="text-[9px] text-purple-300 font-bold">GRP</span>}
                  </button>
                  <button
                    onClick={() => onToggleVisible(obj.id)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label={`Toggle visibility for ${obj.name}`}
                  >
                    {obj.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-500" />}
                  </button>
                  <button
                    onClick={() => onToggleLock(obj.id)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label={`Toggle lock for ${obj.name}`}
                  >
                    {obj.locked ? <Lock className="w-3 h-3 text-amber-300" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Live Coordinates & Dimensions */}
      <div className="hidden md:flex w-72 shrink-0 flex-col justify-center px-3 gap-1 font-mono-num text-[11px]">
        {metrics ? (
          <>
            <div className="flex justify-between">
              <span className="text-slate-400">Coords (X,Y,Z):</span>
              <span className="text-sky-300">
                {metrics.coordinates[0]}, {metrics.coordinates[1]}, {metrics.coordinates[2]}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Size (W×H×D):</span>
              <span className="text-white">
                {metrics.width} × {metrics.height} × {metrics.depth}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Volume / Area:</span>
              <span className="text-emerald-300">
                {metrics.volume} u³ · {metrics.surfaceArea} u²
              </span>
            </div>
          </>
        ) : (
          <div className="text-slate-400 text-center">Select an object for live dimensions</div>
        )}
      </div>

      {/* Design Status */}
      <div className="hidden lg:flex w-52 shrink-0 flex-col justify-center px-3 gap-1 text-[11px]">
        <div className="font-semibold text-white truncate">{projectName}</div>
        <div className="text-slate-400 font-mono-num">Scene Tris: {totalTriangles.toLocaleString()}</div>
        <div className="text-emerald-300 text-[10px]">{lastSavedText}</div>
      </div>
    </div>
  );
};
