import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { computePolygonAreaAndPerimeter } from '../../math/cadMath';
import {
  CadHistorySnapshot,
  CadObject,
  CadProjectRecord,
  StlValidationReport,
} from '../../math/cadTypes';
import { validateMeshInWorker } from '../../math/cadWorkerClient';
import {
  collectCombinedWorldMeshData,
  exportSceneToGltf,
  exportSceneToObj,
  exportSceneToStl,
} from '../../three/cadExporters';
import { exportProjectJsonFile } from '../../math/cadStorage';

export const ProjectsModal: React.FC<{
  open: boolean;
  currentProject: CadProjectRecord;
  projects: CadProjectRecord[];
  onClose: () => void;
  onNewProject: () => void;
  onSaveAs: (name: string) => void;
  onRenameCurrent: (name: string) => void;
  onOpenProject: (project: CadProjectRecord) => void;
  onDuplicateProject: (project: CadProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onRestoreHistory: (snap: CadHistorySnapshot) => void;
}> = ({
  open,
  currentProject,
  projects,
  onClose,
  onNewProject,
  onSaveAs,
  onRenameCurrent,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onRestoreHistory,
}) => {
  const [tab, setTab] = useState<'gallery' | 'history'>('gallery');
  const [nameDraft, setNameDraft] = useState(currentProject.name);
  const [saveAsDraft, setSaveAsDraft] = useState(`${currentProject.name} Copy`);

  useEffect(() => {
    setNameDraft(currentProject.name);
    setSaveAsDraft(`${currentProject.name} Copy`);
  }, [currentProject.name, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[85vh] bg-[#081529] border border-[#38bdf8]/45 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#183653] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FolderOpen className="w-5 h-5 text-[#38bdf8]" />
            <h2 className="font-display text-lg font-bold text-white">Projects & Design History</h2>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label="Close modal">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 bg-[#050e1f] border-b border-[#183653] flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('gallery')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              tab === 'gallery' ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-300 hover:bg-[#0d2142]'
            }`}
          >
            Project Gallery ({projects.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
              tab === 'history' ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-300 hover:bg-[#0d2142]'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Design History ({currentProject.history.length})
          </button>
          <div className="flex-1" />
          <button
            onClick={() => {
              onNewProject();
              onClose();
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> New Design
          </button>
          <button
            onClick={() => exportProjectJsonFile(currentProject)}
            className="px-3 py-1.5 rounded-lg bg-[#103456] hover:bg-[#174875] text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>

        <div className="flex-1 overflow-y-auto mv-scroll p-5 space-y-4">
          {tab === 'gallery' ? (
            <>
              <div className="grid sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#0b1c36] border border-[#1d3f6e]">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#050e1f] border border-[#1d3f6e] text-xs text-white"
                    placeholder="Rename current design..."
                  />
                  <button
                    onClick={() => onRenameCurrent(nameDraft.trim() || 'Untitled Design')}
                    className="px-3 py-1.5 rounded-lg bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" /> Rename
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={saveAsDraft}
                    onChange={(e) => setSaveAsDraft(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#050e1f] border border-[#1d3f6e] text-xs text-white"
                    placeholder="Save copy as..."
                  />
                  <button
                    onClick={() => onSaveAs(saveAsDraft.trim() || 'Design Copy')}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Save As
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {projects.map((proj) => {
                  const isCurrent = proj.id === currentProject.id;
                  return (
                    <div
                      key={proj.id}
                      className={`p-3.5 rounded-xl border space-y-2 ${
                        isCurrent
                          ? 'bg-[#103456] border-[#38bdf8]'
                          : 'bg-[#0b1c36] border-[#1d3f6e]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{proj.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {proj.objects.length} object(s) · {new Date(proj.updatedAt).toLocaleString()}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="text-[10px] font-bold text-[#38bdf8] shrink-0">ACTIVE</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        {!isCurrent && (
                          <button
                            onClick={() => {
                              onOpenProject(proj);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-xs font-semibold cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                        <button
                          onClick={() => onDuplicateProject(proj)}
                          className="px-2.5 py-1 rounded bg-[#103456] hover:bg-[#174875] text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Duplicate
                        </button>
                        {projects.length > 1 && (
                          <button
                            onClick={() => onDeleteProject(proj.id)}
                            className="px-2.5 py-1 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-200 text-xs font-semibold flex items-center gap-1 cursor-pointer ml-auto"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-2">
              {currentProject.history.length === 0 ? (
                <div className="text-xs text-slate-400 py-8 text-center">
                  Save checkpoints or make edits to build recoverable design history snapshots.
                </div>
              ) : (
                currentProject.history.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-3 rounded-xl bg-[#0b1c36] border border-[#1d3f6e] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{snap.label}</div>
                      <div className="text-[11px] text-slate-400">
                        {snap.objects.length} object(s) · {new Date(snap.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        onRestoreHistory(snap);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ExportModal: React.FC<{
  open: boolean;
  objects: CadObject[];
  projectName: string;
  onClose: () => void;
}> = ({ open, objects, projectName, onClose }) => {
  const [report, setReport] = useState<StlValidationReport | null>(null);
  const [validating, setValidating] = useState(false);
  const [busyFormat, setBusyFormat] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidating(true);
    setStatusMsg(null);
    const meshData = collectCombinedWorldMeshData(objects);
    validateMeshInWorker(meshData)
      .then((res) => setReport(res))
      .finally(() => setValidating(false));
  }, [open, objects]);

  if (!open) return null;

  const baseName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mathverse-model';

  const handleExport = async (fmt: 'stl' | 'obj' | 'glb' | 'gltf') => {
    setBusyFormat(fmt);
    try {
      if (fmt === 'stl') exportSceneToStl(objects, `${baseName}.stl`);
      else if (fmt === 'obj') exportSceneToObj(objects, `${baseName}.obj`);
      else if (fmt === 'glb') await exportSceneToGltf(objects, true, `${baseName}.glb`);
      else await exportSceneToGltf(objects, false, `${baseName}.gltf`);
      setStatusMsg(`Downloaded ${baseName}.${fmt}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#081529] border border-[#38bdf8]/45 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#183653] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Download className="w-5 h-5 text-[#38bdf8]" />
            <h2 className="font-display text-lg font-bold text-white">Export 3D Model & STL Mesh Check</h2>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label="Close export modal">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mesh Validation Report */}
          <div className="p-3.5 rounded-xl bg-[#0b1c36] border border-[#1d3f6e] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-300">Pre-Export STL Mesh Validator (Web Worker)</span>
              {validating ? (
                <span className="text-[11px] text-slate-400">Checking geometry...</span>
              ) : report?.isManifold ? (
                <span className="flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" /> Watertight Manifold
                </span>
              ) : report?.isValid ? (
                <span className="flex items-center gap-1 text-xs font-bold text-amber-300">
                  <AlertTriangle className="w-4 h-4" /> Printable with Warnings
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs font-bold text-rose-400">
                  <AlertTriangle className="w-4 h-4" /> Invalid / Empty Mesh
                </span>
              )}
            </div>

            {report && (
              <>
                <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-mono-num">
                  <div className="p-1.5 rounded bg-[#050e1f]">
                    <div className="text-slate-400">Triangles</div>
                    <div className="text-white font-bold">{report.triangleCount.toLocaleString()}</div>
                  </div>
                  <div className="p-1.5 rounded bg-[#050e1f]">
                    <div className="text-slate-400">Vertices</div>
                    <div className="text-white font-bold">{report.vertexCount.toLocaleString()}</div>
                  </div>
                  <div className="p-1.5 rounded bg-[#050e1f]">
                    <div className="text-slate-400">Open Edges</div>
                    <div className={report.boundaryEdges > 0 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                      {report.boundaryEdges}
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-[#050e1f]">
                    <div className="text-slate-400">Non-Manifold</div>
                    <div className={report.nonManifoldEdges > 0 ? 'text-rose-400 font-bold' : 'text-emerald-300 font-bold'}>
                      {report.nonManifoldEdges}
                    </div>
                  </div>
                </div>
                {report.issues.length > 0 && (
                  <ul className="text-[11px] text-amber-200 space-y-0.5 pt-1">
                    {report.issues.map((iss, i) => (
                      <li key={i}>• {iss}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* Export Format Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: 'stl', title: 'Export .STL', desc: 'Binary mesh for 3D printing & slicers' },
                { id: 'obj', title: 'Export .OBJ', desc: 'Wavefront 3D mesh for CAD & Blender' },
                { id: 'glb', title: 'Export .GLB', desc: 'Binary glTF with PBR materials & colors' },
                { id: 'gltf', title: 'Export .GLTF', desc: 'JSON glTF scene specification' },
              ] as const
            ).map((fmt) => (
              <button
                key={fmt.id}
                disabled={!report?.isValid || busyFormat !== null}
                onClick={() => void handleExport(fmt.id)}
                className="p-3 rounded-xl bg-[#0b1c36] hover:bg-[#133262] disabled:opacity-45 border border-[#1d3f6e] hover:border-[#38bdf8] text-left space-y-1 cursor-pointer"
              >
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  <span>{fmt.title}</span>
                  <Download className="w-3.5 h-3.5 text-[#38bdf8]" />
                </div>
                <div className="text-[11px] text-slate-400">{fmt.desc}</div>
              </button>
            ))}
          </div>

          {statusMsg && (
            <div className="text-xs font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 rounded-lg px-3 py-2">
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SketchModal: React.FC<{
  open: boolean;
  initialMode: 'extrude' | 'revolve';
  onClose: () => void;
  onCreateShape: (mode: 'extrude' | 'revolve', points: [number, number][], depthOrSegs: number) => void;
}> = ({ open, initialMode, onClose, onCreateShape }) => {
  const [mode, setMode] = useState<'extrude' | 'revolve'>(initialMode);
  const [points, setPoints] = useState<[number, number][]>([
    [-1.2, -1],
    [1.2, -1],
    [1.4, 0.4],
    [0, 1.3],
    [-1.4, 0.4],
  ]);
  const [depthOrSegs, setDepthOrSegs] = useState(initialMode === 'revolve' ? 32 : 1.4);

  useEffect(() => {
    setMode(initialMode);
    if (initialMode === 'revolve') {
      setPoints([
        [0, -0.5],
        [0.45, -0.5],
        [0.5, -0.05],
        [0.24, 0.25],
        [0.32, 0.5],
        [0, 0.5],
      ]);
      setDepthOrSegs(32);
    } else {
      setPoints([
        [-1.2, -1],
        [1.2, -1],
        [1.4, 0.4],
        [0, 1.3],
        [-1.4, 0.4],
      ]);
      setDepthOrSegs(1.4);
    }
  }, [initialMode, open]);

  const polyStats = useMemo(() => computePolygonAreaAndPerimeter(points), [points]);

  if (!open) return null;

  const toSvg = (x: number, y: number) => ({
    sx: 130 + x * 55,
    sy: 130 - y * 55,
  });

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 260;
    const sy = ((e.clientY - rect.top) / rect.height) * 260;
    const x = Number(((sx - 130) / 55).toFixed(2));
    const y = Number(((130 - sy) / 55).toFixed(2));
    setPoints((prev) => [...prev, mode === 'revolve' ? [Math.max(0.05, Math.abs(x)), y] : [x, y]]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#081529] border border-[#38bdf8]/45 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#183653] flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">
            {mode === 'extrude' ? '2D Sketch & Extrude Builder' : 'Lathe Revolve 3D Profile'}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label="Close sketch modal">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid sm:grid-cols-2 gap-4 items-center">
          <div className="space-y-2">
            <svg
              viewBox="0 0 260 260"
              onClick={handleCanvasClick}
              className="w-full aspect-square rounded-xl bg-[#050e1f] border border-[#1d3f6e] cursor-crosshair"
            >
              <line x1="130" y1="0" x2="130" y2="260" stroke="#1e3a5f" strokeWidth="1" />
              <line x1="0" y1="130" x2="260" y2="130" stroke="#1e3a5f" strokeWidth="1" />
              {mode === 'revolve' && (
                <line x1="130" y1="10" x2="130" y2="250" stroke="#a855f7" strokeDasharray="4 4" strokeWidth="1.5" />
              )}
              {points.length >= 2 && (
                <polygon
                  points={points.map(([x, y]) => {
                    const p = toSvg(x, y);
                    return `${p.sx},${p.sy}`;
                  }).join(' ')}
                  fill="rgba(56,189,248,0.22)"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
              )}
              {points.map(([x, y], idx) => {
                const p = toSvg(x, y);
                return <circle key={idx} cx={p.sx} cy={p.sy} r="4.5" fill="#f97316" stroke="#fff" strokeWidth="1" />;
              })}
            </svg>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Click grid to append vertex</span>
              <button
                onClick={() => setPoints((prev) => prev.slice(0, Math.max(0, prev.length - 1)))}
                className="text-rose-300 hover:underline cursor-pointer"
              >
                Undo Point
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 bg-[#050e1f] p-1 rounded-lg">
              <button
                onClick={() => setMode('extrude')}
                className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                  mode === 'extrude' ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-300'
                }`}
              >
                Extrude 2D
              </button>
              <button
                onClick={() => setMode('revolve')}
                className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                  mode === 'revolve' ? 'bg-[#a855f7] text-white' : 'text-slate-300'
                }`}
              >
                Revolve 360°
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#0b1c36] border border-[#1d3f6e] space-y-1 text-xs">
              <div className="font-semibold text-sky-300">2D Profile Math</div>
              <div className="font-mono-num text-white">Vertices: {points.length}</div>
              <div className="font-mono-num text-emerald-300">Area: {polyStats.area.toFixed(2)} u²</div>
              <div className="font-mono-num text-slate-300">Perimeter: {polyStats.perimeter.toFixed(2)} u</div>
            </div>

            <label className="grid gap-1 text-xs">
              <span className="text-slate-300">
                {mode === 'extrude' ? 'Extrusion Height (Y)' : 'Lathe Segments'}
              </span>
              <input
                type="number"
                step={mode === 'extrude' ? 0.2 : 4}
                min={mode === 'extrude' ? 0.2 : 8}
                value={depthOrSegs}
                onChange={(e) => setDepthOrSegs(Math.max(0.2, Number(e.target.value) || 1))}
                className="px-2.5 py-1.5 rounded-lg bg-[#050e1f] border border-[#1d3f6e] text-white font-mono-num"
              />
            </label>

            <button
              disabled={points.length < 3}
              onClick={() => {
                onCreateShape(mode, points, depthOrSegs);
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#0284c7] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Plus className="w-4 h-4" /> Create 3D {mode === 'extrude' ? 'Extrusion' : 'Revolved Solid'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
