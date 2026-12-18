import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  Box,
  Camera,
  Clipboard,
  Combine,
  Copy,
  Download,
  FlipHorizontal2,
  FolderOpen,
  Grid,
  Group,
  Minus,
  Move,
  Redo2,
  RotateCw,
  Save,
  Scale,
  Sparkles,
  Trash2,
  Undo2,
  Ungroup,
  Upload,
} from 'lucide-react';
import {
  alignObjects,
  createCadObjectFromCatalog,
  mirrorObjects,
} from '../../math/cadMath';
import {
  deleteCadAsset,
  deleteCadProject,
  getActiveProjectId,
  listCadProjects,
  listSavedCadAssets,
  saveCadAsset,
  saveCadProject,
} from '../../math/cadStorage';
import {
  BooleanOpType,
  CadAlignAxis,
  CadAlignMode,
  CadCameraMode,
  CadCameraPreset,
  CadGroup,
  CadHistorySnapshot,
  CadObject,
  CadProjectRecord,
  CadSavedAsset,
  CadShapeKind,
  CadTransformMode,
  CadWorkshopId,
} from '../../math/cadTypes';
import { CAD_WORKSHOP_KITS } from '../../math/cadWorkshops';
import { runCadBooleanOperation } from '../../three/cadCsg';
import { importModelFile } from '../../three/cadExporters';
import { buildCadGeometry, serializeBufferGeometry } from '../../three/cadGeometries';
import { CreatorBottomBar } from './CreatorBottomBar';
import { CreatorLeftSidebar } from './CreatorLeftSidebar';
import { ExportModal, ProjectsModal, SketchModal } from './CreatorModals';
import { CreatorRightSidebar } from './CreatorRightSidebar';
import { CreatorViewport } from './CreatorViewport';
import * as THREE from 'three';

function createInitialProject(): CadProjectRecord {
  const starterBox = createCadObjectFromCatalog('cube', 1, [-1.6, 1, 0]);
  const starterCyl = createCadObjectFromCatalog('cylinder', 2, [1.6, 1.25, 0]);
  return {
    id: `proj_${Date.now()}`,
    name: 'Untitled 3D Design',
    workshop: 'freeform',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    objects: [starterBox, starterCyl],
    groups: [],
    history: [],
  };
}

interface UndoEntry {
  objects: CadObject[];
  groups: CadGroup[];
}

export const CreatorStudioView: React.FC = () => {
  const [projects, setProjects] = useState<CadProjectRecord[]>([]);
  const [project, setProject] = useState<CadProjectRecord>(() => createInitialProject());
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    project.objects[0] ? [project.objects[0].id] : []
  );
  const [clipboard, setClipboard] = useState<CadObject[]>([]);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);
  const [savedAssets, setSavedAssets] = useState<CadSavedAsset[]>([]);

  const [transformMode, setTransformMode] = useState<CadTransformMode>('translate');
  const [cameraMode, setCameraMode] = useState<CadCameraMode>('perspective');
  const [cameraSignal, setCameraSignal] = useState<{ preset: CadCameraPreset; seq: number }>({
    preset: 'iso',
    seq: 0,
  });
  const [snapStep, setSnapStep] = useState<number>(0.5);
  const [showWireframe, setShowWireframe] = useState(false);
  const [vertexEditMode, setVertexEditMode] = useState(false);
  const [selectedVertexIndex, setSelectedVertexIndex] = useState<number | null>(null);
  const [selectedVertexCoords, setSelectedVertexCoords] = useState<[number, number, number] | null>(null);

  const [alignOpen, setAlignOpen] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'shapes' | 'inspector'>('none');
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [sketchModal, setSketchModal] = useState<{ open: boolean; mode: 'extrude' | 'revolve' }>({
    open: false,
    mode: 'extrude',
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastSavedText, setLastSavedText] = useState('Auto-save ready');
  const [meshStatsById, setMeshStatsById] = useState<
    Record<string, { volume: number; surfaceArea: number; triangleCount: number }>
  >({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  // Load projects & saved custom assets from IndexedDB on mount
  useEffect(() => {
    Promise.all([listCadProjects(), listSavedCadAssets()]).then(([loadedProjs, loadedAssets]) => {
      setSavedAssets(loadedAssets);
      if (loadedProjs.length > 0) {
        const activeId = getActiveProjectId();
        const found = loadedProjs.find((p) => p.id === activeId) ?? loadedProjs[0];
        setProjects(loadedProjs);
        setProject(found);
        setSelectedIds(found.objects[0] ? [found.objects[0].id] : []);
      } else {
        const init = createInitialProject();
        setProjects([init]);
        setProject(init);
        setSelectedIds(init.objects[0] ? [init.objects[0].id] : []);
        void saveCadProject(init);
      }
    });
  }, []);

  // Auto-save active project to IndexedDB cleanly when objects/name change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void saveCadProject(project).then(() => {
        setLastSavedText(`Saved · ${new Date().toLocaleTimeString()}`);
        setProjects((prev) => {
          const others = prev.filter((p) => p.id !== project.id);
          return [project, ...others].sort((a, b) => b.updatedAt - a.updatedAt);
        });
      });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [project]);

  const commitSceneChange = useCallback(
    (
      nextObjects: CadObject[],
      nextGroups: CadGroup[] = project.groups,
      historyLabel?: string
    ) => {
      setUndoStack((prev) => [...prev.slice(-24), { objects: project.objects, groups: project.groups }]);
      setRedoStack([]);
      setProject((prev) => {
        const nextHistory = historyLabel
          ? [
              {
                id: `hist_${Date.now()}`,
                label: historyLabel,
                timestamp: Date.now(),
                objects: nextObjects,
                groups: nextGroups,
              },
              ...prev.history,
            ].slice(0, 16)
          : prev.history;
        return {
          ...prev,
          objects: nextObjects,
          groups: nextGroups,
          history: nextHistory,
          updatedAt: Date.now(),
        };
      });
    },
    [project.objects, project.groups]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, { objects: project.objects, groups: project.groups }]);
      setProject((cur) => ({ ...cur, objects: last.objects, groups: last.groups, updatedAt: Date.now() }));
      return prev.slice(0, -1);
    });
  }, [project.objects, project.groups]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u, { objects: project.objects, groups: project.groups }]);
      setProject((cur) => ({ ...cur, objects: next.objects, groups: next.groups, updatedAt: Date.now() }));
      return prev.slice(0, -1);
    });
  }, [project.objects, project.groups]);

  const selectedObjects = useMemo(
    () => project.objects.filter((o) => selectedIds.includes(o.id)),
    [project.objects, selectedIds]
  );

  const handleAddShape = useCallback(
    (kind: CadShapeKind, worldPos?: [number, number, number]) => {
      const offset = (project.objects.length % 5) * 0.45;
      const created = createCadObjectFromCatalog(
        kind,
        project.objects.length + 1,
        worldPos ?? [offset, 0, offset]
      );
      commitSceneChange([...project.objects, created], project.groups, `Added ${created.name}`);
      setSelectedIds([created.id]);
      setVertexEditMode(false);
    },
    [project.objects, project.groups, commitSceneChange]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const removable = new Set(
      project.objects.filter((o) => selectedIds.includes(o.id) && !o.locked).map((o) => o.id)
    );
    if (removable.size === 0) {
      notify('Selected objects are locked.');
      return;
    }
    const next = project.objects.filter((o) => !removable.has(o.id));
    commitSceneChange(next, project.groups, `Deleted ${removable.size} object(s)`);
    setSelectedIds([]);
  }, [selectedIds, project.objects, project.groups, commitSceneChange, notify]);

  const handleCopy = useCallback(() => {
    if (selectedObjects.length === 0) return;
    setClipboard(selectedObjects.map((o) => JSON.parse(JSON.stringify(o)) as CadObject));
    notify(`Copied ${selectedObjects.length} object(s)`);
  }, [selectedObjects, notify]);

  const handlePaste = useCallback(() => {
    if (clipboard.length === 0) return;
    const pasted = clipboard.map((o, idx) => ({
      ...JSON.parse(JSON.stringify(o)),
      id: `obj_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${o.name} Copy`,
      position: [o.position[0] + 1, o.position[1], o.position[2] + 1] as [number, number, number],
      locked: false,
    })) as CadObject[];
    commitSceneChange([...project.objects, ...pasted], project.groups, `Pasted ${pasted.length} object(s)`);
    setSelectedIds(pasted.map((p) => p.id));
  }, [clipboard, project.objects, project.groups, commitSceneChange]);

  const handleDuplicate = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const dupes = selectedObjects.map((o, idx) => ({
      ...JSON.parse(JSON.stringify(o)),
      id: `obj_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${o.name} Copy`,
      position: [o.position[0] + 1.2, o.position[1], o.position[2] + 1.2] as [number, number, number],
      locked: false,
    })) as CadObject[];
    commitSceneChange([...project.objects, ...dupes], project.groups, `Duplicated ${dupes.length} object(s)`);
    setSelectedIds(dupes.map((d) => d.id));
  }, [selectedObjects, project.objects, project.groups, commitSceneChange]);

  const handleGroup = useCallback(() => {
    if (selectedIds.length < 2) {
      notify('Select 2+ objects to group.');
      return;
    }
    const gid = `grp_${Date.now()}`;
    const newGroup: CadGroup = { id: gid, name: `Group ${project.groups.length + 1}`, color: '#a855f7' };
    const nextObjs = project.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, groupId: gid } : o));
    commitSceneChange(nextObjs, [...project.groups, newGroup], 'Grouped objects');
    notify('Objects grouped together');
  }, [selectedIds, project.objects, project.groups, commitSceneChange, notify]);

  const handleUngroup = useCallback(() => {
    if (selectedIds.length === 0) return;
    const nextObjs = project.objects.map((o) => (selectedIds.includes(o.id) ? { ...o, groupId: null } : o));
    commitSceneChange(nextObjs, project.groups, 'Ungrouped objects');
    notify('Ungrouped selection');
  }, [selectedIds, project.objects, project.groups, commitSceneChange, notify]);

  const handleBooleanOp = useCallback(
    (op: BooleanOpType) => {
      if (selectedObjects.length < 2) {
        notify('Select at least 2 overlapping objects for CSG Boolean operations.');
        return;
      }
      const res = runCadBooleanOperation(selectedObjects, op);
      if (!res.ok) {
        notify(res.error);
        return;
      }
      const selectedSet = new Set(selectedObjects.map((o) => o.id));
      const remaining = project.objects.filter((o) => !selectedSet.has(o.id));
      const next = [...remaining, res.resultObject];
      commitSceneChange(next, project.groups, `CSG ${op.toUpperCase()}`);
      setSelectedIds([res.resultObject.id]);
      notify(`CSG ${op.toUpperCase()} complete!`);
    },
    [selectedObjects, project.objects, project.groups, commitSceneChange, notify]
  );

  const handleAlign = useCallback(
    (axis: CadAlignAxis, mode: CadAlignMode) => {
      if (selectedIds.length < 2) {
        notify('Select 2+ objects to align.');
        return;
      }
      const next = alignObjects(project.objects, selectedIds, axis, mode);
      commitSceneChange(next, project.groups, `Aligned ${axis.toUpperCase()} (${mode})`);
      setAlignOpen(false);
    },
    [selectedIds, project.objects, project.groups, commitSceneChange, notify]
  );

  const handleMirror = useCallback(
    (axis: CadAlignAxis) => {
      if (selectedIds.length === 0) return;
      const next = mirrorObjects(project.objects, selectedIds, axis);
      commitSceneChange(next, project.groups, `Mirrored on ${axis.toUpperCase()}`);
    },
    [selectedIds, project.objects, project.groups, commitSceneChange]
  );

  const handleUpdateObject = useCallback(
    (id: string, patch: Partial<CadObject>) => {
      const next = project.objects.map((o) => (o.id === id ? { ...o, ...patch } : o));
      commitSceneChange(next, project.groups);
    },
    [project.objects, project.groups, commitSceneChange]
  );

  const handleUpdateParams = useCallback(
    (id: string, patch: Partial<CadObject['params']>) => {
      const next = project.objects.map((o) =>
        o.id === id ? { ...o, params: { ...o.params, ...patch } } : o
      );
      commitSceneChange(next, project.groups);
    },
    [project.objects, project.groups, commitSceneChange]
  );

  const handleNudgeVertex = useCallback(
    (dx: number, dy: number, dz: number) => {
      if (selectedIds.length !== 1 || selectedVertexIndex === null) return;
      const target = project.objects.find((o) => o.id === selectedIds[0]);
      if (!target || target.locked) return;

      const geo = buildCadGeometry(target);
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      if (!posAttr || selectedVertexIndex >= posAttr.count) {
        geo.dispose();
        return;
      }

      const ox = posAttr.getX(selectedVertexIndex);
      const oy = posAttr.getY(selectedVertexIndex);
      const oz = posAttr.getZ(selectedVertexIndex);
      const nx = Number((ox + dx).toFixed(3));
      const ny = Number((oy + dy).toFixed(3));
      const nz = Number((oz + dz).toFixed(3));

      // Move all coincident vertices sharing the exact corner so watertight triangles stay connected!
      for (let i = 0; i < posAttr.count; i++) {
        if (
          Math.abs(posAttr.getX(i) - ox) < 1e-4 &&
          Math.abs(posAttr.getY(i) - oy) < 1e-4 &&
          Math.abs(posAttr.getZ(i) - oz) < 1e-4
        ) {
          posAttr.setXYZ(i, nx, ny, nz);
        }
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
      const serialized = serializeBufferGeometry(geo);
      geo.dispose();

      setSelectedVertexCoords([nx, ny, nz]);
      const next = project.objects.map((o) =>
        o.id === target.id ? { ...o, customMesh: serialized } : o
      );
      commitSceneChange(next, project.groups, 'Edited mesh vertex');
    },
    [selectedIds, selectedVertexIndex, project.objects, project.groups, commitSceneChange]
  );

  const handleLoadWorkshop = useCallback(
    (workshopId: CadWorkshopId) => {
      const kit = CAD_WORKSHOP_KITS.find((k) => k.id === workshopId);
      if (!kit) return;
      const kitObjects = kit.createObjects();
      commitSceneChange(kitObjects, [], `Loaded ${kit.name} Workshop`);
      setProject((p) => ({ ...p, workshop: workshopId, name: `${kit.name} Studio` }));
      setSelectedIds(kitObjects[0] ? [kitObjects[0].id] : []);
      setCameraSignal((s) => ({ preset: 'iso', seq: s.seq + 1 }));
      notify(`Loaded ${kit.name} kit (${kitObjects.length} parts)`);
    },
    [commitSceneChange, notify]
  );

  const handleCreateSketch = useCallback(
    (mode: 'extrude' | 'revolve', points: [number, number][], depthOrSegs: number) => {
      const base = createCadObjectFromCatalog(
        mode === 'extrude' ? 'custom_poly' : 'revolve_mesh',
        project.objects.length + 1,
        [0, 1, 0]
      );
      base.name = mode === 'extrude' ? `Custom Extrude ${project.objects.length + 1}` : `Revolve Solid ${project.objects.length + 1}`;
      base.params = {
        ...base.params,
        height: mode === 'extrude' ? depthOrSegs : 2.6,
        segments: mode === 'revolve' ? Math.round(depthOrSegs) : 24,
        profilePoints: points,
      };
      commitSceneChange([...project.objects, base], project.groups, `Created ${base.name}`);
      setSelectedIds([base.id]);
    },
    [project.objects, project.groups, commitSceneChange]
  );

  const handleImportFiles = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          const text = await file.text();
          const parsed = JSON.parse(text) as CadProjectRecord;
          if (parsed && Array.isArray(parsed.objects)) {
            const loaded: CadProjectRecord = {
              ...parsed,
              id: `proj_${Date.now()}`,
              updatedAt: Date.now(),
            };
            await saveCadProject(loaded);
            setProject(loaded);
            setSelectedIds(loaded.objects[0] ? [loaded.objects[0].id] : []);
            notify(`Imported project "${loaded.name}"`);
            return;
          }
        }
        const imported = await importModelFile(file);
        commitSceneChange([...project.objects, ...imported], project.groups, `Imported ${file.name}`);
        setSelectedIds(imported.map((i) => i.id));
        notify(`Imported ${file.name} onto workplane`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import 3D file');
      }
    },
    [project.objects, project.groups, commitSceneChange, notify]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopy();
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePaste();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicate();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if (e.key.toLowerCase() === 'g') {
        setTransformMode('translate');
      } else if (e.key.toLowerCase() === 'r') {
        setTransformMode('rotate');
      } else if (e.key.toLowerCase() === 's' && !mod) {
        setTransformMode('scale');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleCopy, handlePaste, handleDuplicate, handleDeleteSelected]);

  const handleSelectFromBottom = useCallback(
    (id: string, multi: boolean) => {
      const clicked = project.objects.find((o) => o.id === id);
      if (multi) {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
      } else if (clicked?.groupId) {
        const groupMembers = project.objects.filter((o) => o.groupId === clicked.groupId).map((o) => o.id);
        setSelectedIds(groupMembers);
      } else {
        setSelectedIds([id]);
      }
      setSelectedVertexIndex(null);
    },
    [project.objects]
  );

  const toolbarBtn = (
    onClick: () => void,
    icon: React.ReactNode,
    label: string,
    active = false,
    disabled = false,
    compactOnLg = false
  ) => (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 ${
        active
          ? 'bg-[#38bdf8] text-slate-950 font-bold'
          : 'bg-[#0b1f3b] hover:bg-[#143460] text-slate-200 border border-[#1d3f6e]'
      }`}
    >
      {icon}
      <span className={compactOnLg ? 'hidden 2xl:inline' : 'hidden lg:inline'}>{label}</span>
    </button>
  );

  return (
    <div className="w-full h-full flex flex-col bg-[#050c1d] text-[#eaf4ff] overflow-hidden">
      {/* Top CAD Toolbar */}
      <div className="min-h-11 shrink-0 px-2.5 py-1.5 bg-[#071326] border-b border-[#183653] flex items-center md:flex-wrap gap-1 overflow-x-auto md:overflow-visible mv-scroll">
        {toolbarBtn(() => setProjectsOpen(true), <FolderOpen className="w-3.5 h-3.5" />, 'Projects')}
        {toolbarBtn(
          () => {
            void saveCadProject(project).then(() => {
              setLastSavedText(`Saved · ${new Date().toLocaleTimeString()}`);
              notify('Project saved to IndexedDB');
            });
          },
          <Save className="w-3.5 h-3.5" />,
          'Save'
        )}

        <div className="w-px h-5 bg-[#183653] mx-0.5 shrink-0" />

        {toolbarBtn(handleUndo, <Undo2 className="w-3.5 h-3.5" />, 'Undo', false, undoStack.length === 0, true)}
        {toolbarBtn(handleRedo, <Redo2 className="w-3.5 h-3.5" />, 'Redo', false, redoStack.length === 0, true)}

        <div className="w-px h-5 bg-[#183653] mx-0.5 shrink-0" />

        {toolbarBtn(handleCopy, <Copy className="w-3.5 h-3.5" />, 'Copy', false, selectedIds.length === 0, true)}
        {toolbarBtn(handlePaste, <Clipboard className="w-3.5 h-3.5" />, 'Paste', false, clipboard.length === 0, true)}
        {toolbarBtn(handleDuplicate, <Copy className="w-3.5 h-3.5 text-sky-300" />, 'Duplicate', false, selectedIds.length === 0, true)}
        {toolbarBtn(handleDeleteSelected, <Trash2 className="w-3.5 h-3.5 text-rose-400" />, 'Delete', false, selectedIds.length === 0, true)}

        <div className="w-px h-5 bg-[#183653] mx-0.5 shrink-0" />

        {toolbarBtn(handleGroup, <Group className="w-3.5 h-3.5" />, 'Group', false, selectedIds.length < 2, true)}
        {toolbarBtn(handleUngroup, <Ungroup className="w-3.5 h-3.5" />, 'Ungroup', false, selectedIds.length === 0, true)}
        {toolbarBtn(() => setAlignOpen((v) => !v), <AlignCenter className="w-3.5 h-3.5" />, 'Align', alignOpen, selectedIds.length < 2, true)}
        {toolbarBtn(() => handleMirror('x'), <FlipHorizontal2 className="w-3.5 h-3.5" />, 'Mirror X', false, selectedIds.length === 0, true)}

        <div className="w-px h-5 bg-[#183653] mx-0.5 shrink-0" />

        {toolbarBtn(() => handleBooleanOp('union'), <Combine className="w-3.5 h-3.5 text-emerald-300" />, 'Union', false, selectedIds.length < 2)}
        {toolbarBtn(() => handleBooleanOp('subtract'), <Minus className="w-3.5 h-3.5 text-rose-300" />, 'Subtract', false, selectedIds.length < 2)}
        {toolbarBtn(() => handleBooleanOp('intersect'), <Sparkles className="w-3.5 h-3.5 text-purple-300" />, 'Intersect', false, selectedIds.length < 2)}

        <div className="w-px h-5 bg-[#183653] mx-0.5 shrink-0" />

        {toolbarBtn(() => setTransformMode('translate'), <Move className="w-3.5 h-3.5" />, 'Move', transformMode === 'translate')}
        {toolbarBtn(() => setTransformMode('rotate'), <RotateCw className="w-3.5 h-3.5" />, 'Rotate', transformMode === 'rotate')}
        {toolbarBtn(() => setTransformMode('scale'), <Scale className="w-3.5 h-3.5" />, 'Scale', transformMode === 'scale')}

        <div className="w-px h-5 bg-[#183653] mx-0.5 shrink-0" />

        <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b1f3b] border border-[#1d3f6e] text-[11px] shrink-0">
          <Grid className="w-3.5 h-3.5 text-[#38bdf8]" />
          <select
            value={snapStep}
            onChange={(e) => setSnapStep(Number(e.target.value))}
            className="bg-transparent text-white text-[11px] focus:outline-none cursor-pointer"
            aria-label="Snap Grid Step"
          >
            <option value={0} className="bg-[#081529]">Snap Off</option>
            <option value={0.25} className="bg-[#081529]">Snap 0.25</option>
            <option value={0.5} className="bg-[#081529]">Snap 0.5</option>
            <option value={1} className="bg-[#081529]">Snap 1.0</option>
          </select>
        </label>

        {toolbarBtn(
          () => setCameraMode((m) => (m === 'perspective' ? 'orthographic' : 'perspective')),
          <Camera className="w-3.5 h-3.5" />,
          cameraMode === 'perspective' ? 'Persp' : 'Ortho',
          cameraMode === 'orthographic'
        )}

        {toolbarBtn(() => setShowWireframe((v) => !v), <Box className="w-3.5 h-3.5" />, 'Wire', showWireframe)}

        <div className="flex-1 min-w-1" />

        <input
          ref={fileInputRef}
          type="file"
          accept=".stl,.obj,.glb,.gltf,.json"
          onChange={(e) => void handleImportFiles(e)}
          className="hidden"
        />
        {toolbarBtn(() => fileInputRef.current?.click(), <Upload className="w-3.5 h-3.5 text-sky-300" />, 'Import')}
        <button
          onClick={() => setExportOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#38bdf8] to-[#0284c7] text-slate-950 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export 3D</span>
        </button>
      </div>

      {/* Align Popover Strip */}
      {alignOpen && (
        <div className="px-4 py-2 bg-[#0b1c36] border-b border-[#38bdf8]/40 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#38bdf8]">Align / Distribute Selection:</span>
          {(['x', 'y', 'z'] as CadAlignAxis[]).map((axis) => (
            <div key={axis} className="flex items-center gap-1 bg-[#050e1f] px-2 py-1 rounded-lg border border-[#1d3f6e]">
              <span className="uppercase font-bold text-slate-400 mr-1">{axis}:</span>
              {(['min', 'center', 'max', 'distribute'] as CadAlignMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => handleAlign(axis, mode)}
                  className="px-1.5 py-0.5 rounded hover:bg-[#103456] text-slate-200 capitalize cursor-pointer"
                >
                  {mode}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Main 3-Column Studio */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        <CreatorLeftSidebar
          savedAssets={savedAssets}
          mobileOpen={mobileDrawer === 'shapes'}
          onCloseMobile={() => setMobileDrawer('none')}
          onAddShape={(kind) => {
            handleAddShape(kind);
            setMobileDrawer('none');
          }}
          onLoadWorkshop={(id) => {
            handleLoadWorkshop(id);
            setMobileDrawer('none');
          }}
          onInsertSavedAsset={(asset) => {
            const copy: CadObject = {
              ...JSON.parse(JSON.stringify(asset.object)),
              id: `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              position: [0, asset.object.params.height * 0.5, 0],
            };
            commitSceneChange([...project.objects, copy], project.groups, `Inserted ${copy.name}`);
            setSelectedIds([copy.id]);
            setMobileDrawer('none');
          }}
          onDeleteSavedAsset={(id) => {
            void deleteCadAsset(id).then(() => setSavedAssets((prev) => prev.filter((a) => a.id !== id)));
          }}
          onOpenSketchModal={(mode) => {
            setMobileDrawer('none');
            setSketchModal({ open: true, mode });
          }}
        />

        {/* Center 3D Viewport + Camera View Cube Controls */}
        <div className="relative flex-1 min-w-0 min-h-0">
          <CreatorViewport
            objects={project.objects}
            selectedIds={selectedIds}
            transformMode={transformMode}
            cameraMode={cameraMode}
            cameraSignal={cameraSignal}
            snapStep={snapStep}
            showWireframe={showWireframe}
            vertexEditMode={vertexEditMode}
            selectedVertexIndex={selectedVertexIndex}
            onSelectIds={(ids) => {
              setSelectedIds(ids);
              setSelectedVertexIndex(null);
            }}
            onSelectVertex={(idx, coords) => {
              setSelectedVertexIndex(idx);
              setSelectedVertexCoords(coords);
            }}
            onTransformCommit={(id, patch) => handleUpdateObject(id, patch)}
            onDropCatalogShape={(kind, pos) => handleAddShape(kind, pos)}
            onUpdateMeshStats={setMeshStatsById}
          />

          {/* Compact Camera View Preset Bar + Mobile Drawers */}
          <div className="absolute top-3 left-3 z-10 flex items-center gap-1 bg-[#081529]/90 border border-[#1d3f6e] rounded-lg p-1">
            <button
              onClick={() => setMobileDrawer((d) => (d === 'shapes' ? 'none' : 'shapes'))}
              className="md:hidden px-2 py-1 rounded text-[10px] font-bold bg-[#103456] text-[#38bdf8] cursor-pointer"
            >
              Shapes
            </button>
            {(['iso', 'top', 'front', 'right'] as CadCameraPreset[]).map((preset) => (
              <button
                key={preset}
                onClick={() => setCameraSignal((s) => ({ preset, seq: s.seq + 1 }))}
                className="px-2 py-1 rounded text-[10px] font-bold uppercase text-slate-200 hover:bg-[#103456] hover:text-[#38bdf8] cursor-pointer"
              >
                {preset}
              </button>
            ))}
            <button
              onClick={() => setMobileDrawer((d) => (d === 'inspector' ? 'none' : 'inspector'))}
              className="md:hidden px-2 py-1 rounded text-[10px] font-bold bg-[#103456] text-[#c084fc] cursor-pointer"
            >
              Inspect
            </button>
          </div>

          {toastMsg && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#081529] border border-[#38bdf8] text-xs font-semibold text-white shadow-xl">
              {toastMsg}
            </div>
          )}
        </div>

        <CreatorRightSidebar
          selectedObjects={selectedObjects}
          meshStatsById={meshStatsById}
          vertexEditMode={vertexEditMode}
          selectedVertexIndex={selectedVertexIndex}
          selectedVertexCoords={selectedVertexCoords}
          mobileOpen={mobileDrawer === 'inspector'}
          onCloseMobile={() => setMobileDrawer('none')}
          onUpdateObject={handleUpdateObject}
          onUpdateParams={handleUpdateParams}
          onBooleanOp={handleBooleanOp}
          onMirror={handleMirror}
          onToggleVertexEdit={() => {
            setVertexEditMode((v) => !v);
            setSelectedVertexIndex(null);
          }}
          onNudgeVertex={handleNudgeVertex}
          onSaveAsAsset={(obj) => {
            const asset: CadSavedAsset = {
              id: `asset_${Date.now()}`,
              name: obj.name,
              savedAt: Date.now(),
              object: JSON.parse(JSON.stringify(obj)),
            };
            void saveCadAsset(asset).then(() => {
              setSavedAssets((prev) => [asset, ...prev]);
              notify(`Saved "${obj.name}" to Saved Parts`);
            });
          }}
          onOpenSketchModal={(mode) => {
            setMobileDrawer('none');
            setSketchModal({ open: true, mode });
          }}
        />
      </div>

      <CreatorBottomBar
        objects={project.objects}
        selectedIds={selectedIds}
        meshStatsById={meshStatsById}
        projectName={project.name}
        lastSavedText={lastSavedText}
        onSelectId={handleSelectFromBottom}
        onToggleVisible={(id) => {
          const target = project.objects.find((o) => o.id === id);
          if (target) handleUpdateObject(id, { visible: !target.visible });
        }}
        onToggleLock={(id) => {
          const target = project.objects.find((o) => o.id === id);
          if (target) handleUpdateObject(id, { locked: !target.locked });
        }}
      />

      <ProjectsModal
        open={projectsOpen}
        currentProject={project}
        projects={projects}
        onClose={() => setProjectsOpen(false)}
        onNewProject={() => {
          const fresh = createInitialProject();
          setProject(fresh);
          setSelectedIds(fresh.objects[0] ? [fresh.objects[0].id] : []);
          setUndoStack([]);
          setRedoStack([]);
        }}
        onSaveAs={(name) => {
          const copy: CadProjectRecord = {
            ...JSON.parse(JSON.stringify(project)),
            id: `proj_${Date.now()}`,
            name,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          void saveCadProject(copy).then(() => {
            setProject(copy);
            notify(`Saved copy "${name}"`);
          });
        }}
        onRenameCurrent={(name) => setProject((p) => ({ ...p, name, updatedAt: Date.now() }))}
        onOpenProject={(proj) => {
          setProject(proj);
          setSelectedIds(proj.objects[0] ? [proj.objects[0].id] : []);
          setUndoStack([]);
          setRedoStack([]);
        }}
        onDuplicateProject={(proj) => {
          const copy: CadProjectRecord = {
            ...JSON.parse(JSON.stringify(proj)),
            id: `proj_${Date.now()}`,
            name: `${proj.name} Copy`,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          void saveCadProject(copy).then(() => {
            setProjects((prev) => [copy, ...prev]);
            notify(`Duplicated "${proj.name}"`);
          });
        }}
        onDeleteProject={(id) => {
          void deleteCadProject(id).then(() => {
            setProjects((prev) => {
              const remaining = prev.filter((p) => p.id !== id);
              if (project.id === id && remaining[0]) {
                setProject(remaining[0]);
              }
              return remaining;
            });
          });
        }}
        onRestoreHistory={(snap: CadHistorySnapshot) => {
          commitSceneChange(snap.objects, snap.groups, `Restored: ${snap.label}`);
          notify(`Restored snapshot "${snap.label}"`);
        }}
      />

      <ExportModal
        open={exportOpen}
        objects={project.objects}
        projectName={project.name}
        onClose={() => setExportOpen(false)}
      />

      <SketchModal
        open={sketchModal.open}
        initialMode={sketchModal.mode}
        onClose={() => setSketchModal((s) => ({ ...s, open: false }))}
        onCreateShape={handleCreateSketch}
      />
    </div>
  );
};
