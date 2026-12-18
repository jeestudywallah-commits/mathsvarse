import React, { useMemo, useState } from 'react';
import {
  Box,
  Cog,
  FolderHeart,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { CAD_SHAPE_CATALOG } from '../../math/cadMath';
import { CadSavedAsset, CadShapeKind, CadWorkshopId } from '../../math/cadTypes';
import { CAD_WORKSHOP_KITS } from '../../math/cadWorkshops';

interface CreatorLeftSidebarProps {
  savedAssets: CadSavedAsset[];
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onAddShape: (kind: CadShapeKind) => void;
  onLoadWorkshop: (id: CadWorkshopId) => void;
  onInsertSavedAsset: (asset: CadSavedAsset) => void;
  onDeleteSavedAsset: (id: string) => void;
  onOpenSketchModal: (mode: 'extrude' | 'revolve') => void;
}

type LibraryTab = 'basic' | 'advanced' | 'workshops' | 'saved';

export const CreatorLeftSidebar: React.FC<CreatorLeftSidebarProps> = ({
  savedAssets,
  mobileOpen = false,
  onCloseMobile,
  onAddShape,
  onLoadWorkshop,
  onInsertSavedAsset,
  onDeleteSavedAsset,
  onOpenSketchModal,
}) => {
  const [tab, setTab] = useState<LibraryTab>('basic');
  const [query, setQuery] = useState('');

  const filteredShapes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CAD_SHAPE_CATALOG.filter((item) => {
      if (q) {
        return (
          item.label.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.kind.toLowerCase().includes(q)
        );
      }
      return item.category === (tab === 'advanced' ? 'advanced' : 'basic');
    });
  }, [query, tab]);

  return (
    <aside
      className={`${
        mobileOpen
          ? 'flex fixed inset-y-0 left-0 top-[106px] z-30 shadow-2xl'
          : 'hidden md:flex'
      } w-60 xl:w-64 shrink-0 bg-[#081529] border-r border-[#183653] flex-col min-h-0`}
    >
      {mobileOpen && onCloseMobile && (
        <div className="md:hidden px-3 py-1.5 border-b border-[#183653] flex justify-end">
          <button onClick={onCloseMobile} className="text-[11px] font-semibold text-sky-300 cursor-pointer">
            Close Library
          </button>
        </div>
      )}
      <div className="p-2.5 border-b border-[#183653] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#eaf4ff] tracking-wide">Shape Library</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onOpenSketchModal('extrude')}
              className="px-2 py-1 rounded bg-[#103456] hover:bg-[#174875] text-[10px] font-semibold text-[#38bdf8] cursor-pointer whitespace-nowrap"
              title="Draw 2D polygon and extrude to 3D"
            >
              + Extrude
            </button>
            <button
              onClick={() => onOpenSketchModal('revolve')}
              className="px-2 py-1 rounded bg-[#103456] hover:bg-[#174875] text-[10px] font-semibold text-[#c084fc] cursor-pointer whitespace-nowrap"
              title="Lathe 2D profile into 3D solid of revolution"
            >
              + Revolve
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shapes, gears, bridge..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#050e1f] border border-[#1d3f6e] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38bdf8]"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 bg-[#050e1f] p-1 rounded-lg">
          {(
            [
              { id: 'basic', label: 'Basic', icon: Box },
              { id: 'advanced', label: 'Mech', icon: Cog },
              { id: 'workshops', label: 'Kits', icon: Wrench },
              { id: 'saved', label: 'Saved', icon: FolderHeart },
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
      </div>

      <div className="flex-1 overflow-y-auto mv-scroll p-2.5 space-y-2">
        {(tab === 'basic' || tab === 'advanced' || query.trim().length > 0) && (
          <>
            <p className="text-[10px] text-slate-400 px-0.5">
              Click or drag onto the 3D grid workplane
            </p>
            <div className="grid grid-cols-2 gap-2">
              {filteredShapes.map((shape) => (
                <button
                  key={shape.kind}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-mathverse-shape', shape.kind);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => onAddShape(shape.kind)}
                  className="group p-2 rounded-lg bg-[#0b1c36] hover:bg-[#122b52] border border-[#1d3f6e] hover:border-[#38bdf8] text-left flex flex-col gap-1 transition-colors cursor-pointer"
                  title={`${shape.summary} (${shape.formulaHint})`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                      style={{ backgroundColor: shape.defaultColor }}
                    />
                    <Plus className="w-3 h-3 text-slate-400 group-hover:text-[#38bdf8]" />
                  </div>
                  <span className="text-[11px] font-semibold text-white leading-tight truncate w-full">
                    {shape.label}
                  </span>
                  <span className="text-[9px] text-slate-400 leading-tight line-clamp-1">
                    {shape.formulaHint}
                  </span>
                </button>
              ))}
            </div>
            {filteredShapes.length === 0 && (
              <div className="text-xs text-slate-400 text-center py-6">No matching shapes found.</div>
            )}
          </>
        )}

        {tab === 'workshops' && !query.trim() && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] text-[#38bdf8] font-semibold px-0.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Engineering Workshops</span>
            </div>
            {CAD_WORKSHOP_KITS.map((kit) => (
              <div
                key={kit.id}
                className="p-2.5 rounded-lg bg-[#0b1c36] border border-[#1d3f6e] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{kit.name}</span>
                  <button
                    onClick={() => onLoadWorkshop(kit.id)}
                    className="px-2 py-1 rounded bg-[#078bdc] hover:bg-[#1aa0f0] text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    Load Kit
                  </button>
                </div>
                <p className="text-[10px] text-slate-300 leading-snug">{kit.subtitle}</p>
                <p className="text-[9px] text-sky-300/90 font-mono-num">{kit.mathFocus}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'saved' && !query.trim() && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-semibold px-0.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Saved Custom Parts ({savedAssets.length})</span>
            </div>
            {savedAssets.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#0b1c36] border border-[#1d3f6e] text-[11px] text-slate-400 leading-relaxed">
                Select any model (or Boolean cutout) in the 3D viewport and click <strong className="text-white">Save Part</strong> in the right inspector to reuse it here.
              </div>
            ) : (
              savedAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="p-2 rounded-lg bg-[#0b1c36] border border-[#1d3f6e] flex items-center justify-between gap-2"
                >
                  <button
                    onClick={() => onInsertSavedAsset(asset)}
                    className="flex-1 text-left cursor-pointer min-w-0"
                  >
                    <div className="text-xs font-semibold text-white truncate">{asset.name}</div>
                    <div className="text-[9px] text-slate-400">
                      {asset.object.params.width.toFixed(1)}×{asset.object.params.height.toFixed(1)}×{asset.object.params.depth.toFixed(1)}
                    </div>
                  </button>
                  <button
                    onClick={() => onDeleteSavedAsset(asset.id)}
                    aria-label={`Delete ${asset.name}`}
                    className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
