import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, Eye, Pause, Play, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { FocusLens } from './FocusLens';
import {
  computeEulerRotationMatrix,
  computeGeometryMetrics,
  GEOMETRY_SHAPES,
  GeometryParams,
  GeometryShapeId,
} from '../math/geometry3d';

type SpinAxisMode = 'y' | 'x' | 'z' | 'xyz';

function buildSolidGeometry(shape: GeometryShapeId, params: GeometryParams): THREE.BufferGeometry {
  const r = Math.max(0.25, params.radius);
  const h = Math.max(0.3, params.height);
  const w = Math.max(0.3, params.width);
  const d = Math.max(0.3, params.depth);
  const tube = Math.max(0.1, Math.min(r * 0.72, params.tube));

  switch (shape) {
    case 'cone':
      return new THREE.ConeGeometry(r, h, 36, 1, false);
    case 'cube':
      return new THREE.BoxGeometry(w, w, w, 2, 2, 2);
    case 'cuboid':
      return new THREE.BoxGeometry(w, h, d, 2, 2, 2);
    case 'cylinder':
      return new THREE.CylinderGeometry(r, r, h, 36, 1, false);
    case 'sphere':
      return new THREE.SphereGeometry(r, 36, 24);
    case 'pyramid':
      return new THREE.ConeGeometry(r, h, 4, 1, false);
    case 'prism':
      return new THREE.CylinderGeometry(r, r, h, 3, 1, false);
    case 'torus':
      return new THREE.TorusGeometry(r, tube, 24, 64);
  }
}

export const Geometry3DLab: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [shapeId, setShapeId] = useState<GeometryShapeId>('cone');
  const [params, setParams] = useState<GeometryParams>(GEOMETRY_SHAPES[0].defaultParams);
  const [autoSpin, setAutoSpin] = useState(true);
  const [spinSpeedDeg, setSpinSpeedDeg] = useState(38);
  const [spinAxis, setSpinAxis] = useState<SpinAxisMode>('y');
  const [showEdges, setShowEdges] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [lensActive, setLensActive] = useState(false);
  const [lensSrc, setLensSrc] = useState<string | null>(null);
  const captureSnapshotRef = useRef<(() => string | null) | null>(null);
  const [eulerDeg, setEulerDeg] = useState<{ x: number; y: number; z: number }>({
    x: 15,
    y: 32,
    z: 0,
  });

  const shapeSpec = useMemo(
    () => GEOMETRY_SHAPES.find((s) => s.id === shapeId) ?? GEOMETRY_SHAPES[0],
    [shapeId]
  );
  const metrics = useMemo(() => computeGeometryMetrics(shapeId, params), [shapeId, params]);
  const matrix = useMemo(
    () => computeEulerRotationMatrix(eulerDeg.x, eulerDeg.y, eulerDeg.z),
    [eulerDeg.x, eulerDeg.y, eulerDeg.z]
  );

  // Refs for syncing React state with WebGL loop without recreating renderer
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const spinSpeedRef = useRef(spinSpeedDeg);
  spinSpeedRef.current = spinSpeedDeg;
  const spinAxisRef = useRef(spinAxis);
  spinAxisRef.current = spinAxis;
  const eulerRef = useRef(eulerDeg);
  eulerRef.current = eulerDeg;
  const rebuildSolidRef = useRef<
    ((shape: GeometryShapeId, p: GeometryParams, edges: boolean, wf: boolean) => void) | null
  >(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x061024);
    scene.fog = new THREE.Fog(0x061024, 14, 34);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 640) / (container.clientHeight || 420),
      0.1,
      100
    );
    camera.position.set(4.6, 3.2, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 12;
    controls.target.set(0, 0.4, 0);

    // Three-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    const key = new THREE.DirectionalLight(0xfffbeb, 1.9);
    key.position.set(6, 9, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight(0xa855f7, 0.9);
    rim.position.set(-5, 4, -5);
    scene.add(hemi, key, rim);

    // Ground Grid & Contact Shadow Disc
    const grid = new THREE.GridHelper(14, 28, 0x38bdf8, 0x173056);
    grid.position.y = -1.65;
    scene.add(grid);

    const floorShadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 40),
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = -1.63;
    scene.add(floorShadow);

    // Solid Pivot Group with attached Local Rotating Axes (X=Orange, Y=Emerald, Z=Cyan)
    const solidPivot = new THREE.Group();
    solidPivot.position.set(0, 0.4, 0);
    scene.add(solidPivot);

    const axisHelper = new THREE.AxesHelper(2.25);
    solidPivot.add(axisHelper);

    const solidMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      metalness: 0.32,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xbae6fd });

    let solidMesh: THREE.Mesh | null = null;
    let edgeLines: THREE.LineSegments | null = null;

    const rebuildSolid = (
      nextShape: GeometryShapeId,
      nextParams: GeometryParams,
      edgesOn: boolean,
      wfOn: boolean
    ) => {
      if (solidMesh) {
        solidPivot.remove(solidMesh);
        solidMesh.geometry.dispose();
      }
      if (edgeLines) {
        solidPivot.remove(edgeLines);
        edgeLines.geometry.dispose();
      }

      const geo = buildSolidGeometry(nextShape, nextParams);
      if (nextShape === 'pyramid') {
        geo.rotateY(Math.PI / 4);
      }
      solidMat.wireframe = wfOn;
      solidMat.opacity = wfOn ? 1 : 0.9;
      solidMesh = new THREE.Mesh(geo, solidMat);
      solidMesh.castShadow = !isSoftwareGl;
      solidPivot.add(solidMesh);

      const eGeo = new THREE.EdgesGeometry(geo, 16);
      edgeLines = new THREE.LineSegments(eGeo, edgeMat);
      edgeLines.visible = edgesOn && !wfOn;
      solidPivot.add(edgeLines);
    };

    rebuildSolidRef.current = rebuildSolid;
    rebuildSolid(shapeId, params, showEdges, wireframe);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();
    let syncTimer = 0;

    const afterDraw = (cb: () => void) => {
      const gl2 = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) return;
            const st = gl2.clientWaitSync(sync, 0, 0);
            if (st === gl2.UNSIGNALED) {
              frameId = window.setTimeout(poll, 8);
            } else {
              gl2.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 8);
          return;
        }
      }
      frameId = window.setTimeout(cb, 85);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      if (autoSpinRef.current) {
        const deltaDeg = spinSpeedRef.current * dt;
        const next = { ...eulerRef.current };
        const ax = spinAxisRef.current;
        if (ax === 'x' || ax === 'xyz') next.x = (next.x + deltaDeg) % 360;
        if (ax === 'y' || ax === 'xyz') next.y = (next.y + deltaDeg) % 360;
        if (ax === 'z' || ax === 'xyz') next.z = (next.z + deltaDeg * 0.75) % 360;
        eulerRef.current = next;
        syncTimer += dt;
        if (syncTimer >= 0.09) {
          syncTimer = 0;
          setEulerDeg({
            x: Math.round(next.x),
            y: Math.round(next.y),
            z: Math.round(next.z),
          });
        }
      }

      solidPivot.rotation.set(
        (eulerRef.current.x * Math.PI) / 180,
        (eulerRef.current.y * Math.PI) / 180,
        (eulerRef.current.z * Math.PI) / 180,
        'XYZ'
      );

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    captureSnapshotRef.current = () => {
      try {
        controls.update();
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };

    return () => {
      captureSnapshotRef.current = null;
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      if (solidMesh) solidMesh.geometry.dispose();
      if (edgeLines) edgeLines.geometry.dispose();
      solidMat.dispose();
      edgeMat.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      floorShadow.geometry.dispose();
      (floorShadow.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    rebuildSolidRef.current?.(shapeId, params, showEdges, wireframe);
  }, [shapeId, params, showEdges, wireframe]);

  const selectShape = (id: GeometryShapeId) => {
    const spec = GEOMETRY_SHAPES.find((s) => s.id === id);
    setShapeId(id);
    if (spec) setParams({ ...spec.defaultParams });
  };

  return (
    <div className="space-y-5">
      {/* Shape Selector Strip: Cone, Cube, Cuboid, Cylinder, Sphere, Pyramid, Prism, Torus */}
      <div className="flex flex-wrap gap-2">
        {GEOMETRY_SHAPES.map((s) => {
          const active = s.id === shapeId;
          return (
            <button
              key={s.id}
              onClick={() => selectShape(s.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#38bdf8] to-[#0284c7] text-slate-950 border-[#7dd3fc] shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                  : 'bg-[#08162d] text-slate-300 border-[#1e3a5f] hover:border-[#38bdf8] hover:text-white'
              }`}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center Live 3D WebGL Rotating Geometry Stage */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative h-[370px] sm:h-[420px] rounded-2xl overflow-hidden border border-[#2a7fc1] bg-[#061024] shadow-[0_14px_40px_rgba(2,8,23,0.75)]">
            <div ref={mountRef} className="w-full h-full" />

            {lensActive && lensSrc && (
              <div className="absolute inset-0 z-10 bg-[#061024]">
                <FocusLens src={lensSrc} alt={`Magnified ${shapeSpec.name}`} diameter={168} zoom={2.4} />
              </div>
            )}

            {/* Top-Left Formula Badge */}
            <div className="absolute top-3 left-3 z-10 mv-hud rounded-xl px-3.5 py-2 pointer-events-none">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc]">
                {shapeSpec.name} · Live Rotation
              </div>
              <div className="font-mono-num text-xs text-white mt-0.5">{shapeSpec.formulaVolume}</div>
              <div className="font-mono-num text-[11px] text-[#e9d5ff]">{shapeSpec.formulaArea}</div>
            </div>

            {/* Top-Right Optional Magnifier Lens Toggle */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
              {lensActive && (
                <button
                  onClick={() => {
                    const snap = captureSnapshotRef.current?.();
                    if (snap) setLensSrc(snap);
                  }}
                  className="mv-hud px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#7dd3fc] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Refresh
                </button>
              )}
              <button
                onClick={() => {
                  if (!lensActive) {
                    const snap = captureSnapshotRef.current?.();
                    if (snap) {
                      setLensSrc(snap);
                      setLensActive(true);
                    }
                  } else {
                    setLensActive(false);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer border ${
                  lensActive
                    ? 'bg-[#38bdf8] text-slate-950 border-[#bae6fd]'
                    : 'mv-hud text-[#f1f5f9] hover:text-white border-[#2a548e]'
                }`}
              >
                {lensActive ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5 text-[#38bdf8]" />}
                {lensActive ? 'Lens: On' : 'Lens: Off'}
              </button>
            </div>

            {/* Bottom Dock Controls inside Viewport */}
            <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 mv-hud rounded-xl px-3 py-2">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setAutoSpin((v) => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {autoSpin ? 'Pause Spin' : 'Start Spin'}
                </button>
                <button
                  onClick={() => {
                    setAutoSpin(false);
                    setEulerDeg({ x: 0, y: 0, z: 0 });
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0d2240] text-slate-100 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset 0°
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {(['y', 'x', 'z', 'xyz'] as SpinAxisMode[]).map((ax) => (
                  <button
                    key={ax}
                    onClick={() => {
                      setSpinAxis(ax);
                      setAutoSpin(true);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono-num uppercase font-bold cursor-pointer ${
                      spinAxis === ax
                        ? 'bg-[#a855f7] text-white'
                        : 'bg-[#0b1b36] text-slate-200 hover:text-white'
                    }`}
                  >
                    {ax === 'xyz' ? '3D' : `${ax}-Axis`}
                  </button>
                ))}
                <button
                  onClick={() => setWireframe((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer flex items-center gap-1 ${
                    wireframe ? 'bg-[#f97316] text-white' : 'bg-[#0b1b36] text-slate-200'
                  }`}
                >
                  <Eye className="w-3 h-3" /> Wire
                </button>
              </div>
            </div>
          </div>

          {/* Automotive Engineering Connection Card */}
          <div className="mv-glass rounded-xl p-4 flex items-center justify-between gap-3 border border-[#38bdf8]/25">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#f97316] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Automotive Engineering Role
              </div>
              <div className="text-xs sm:text-sm text-white font-medium mt-0.5">
                {shapeSpec.carEngineeringUse}
              </div>
            </div>
            <button
              onClick={() => setShowEdges((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-[#0d2240] border border-[#38bdf8]/35 text-xs font-semibold text-[#7dd3fc] shrink-0 cursor-pointer"
            >
              Edges {showEdges ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Right Controls: Dimensions, Live Practical Rotation Angles & 3x3 Matrix */}
        <div className="lg:col-span-5 mv-glass rounded-2xl p-5 space-y-5">
          {/* Computed Volume & Surface Area Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#050e20] border border-[#1d3f6e]">
              <div className="text-[10px] uppercase tracking-wider text-slate-200">Volume (V)</div>
              <div className="font-display text-xl font-bold font-mono-num text-[#38bdf8] mt-0.5">
                {metrics.volume.toFixed(2)} m³
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#050e20] border border-[#1d3f6e]">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Surface Area (A)</div>
              <div className="font-display text-xl font-bold font-mono-num text-[#c084fc] mt-0.5">
                {metrics.surfaceArea.toFixed(2)} m²
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#050e20] border border-[#1d3f6e]">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Lateral Area</div>
              <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                {metrics.lateralArea.toFixed(2)} m²
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#050e20] border border-[#1d3f6e]">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">{metrics.extraLabel}</div>
              <div className="font-mono-num text-sm font-bold text-[#fb923c] mt-0.5">
                {metrics.extraValue}
              </div>
            </div>
          </div>

          {/* Shape Dimension Sliders */}
          <div className="space-y-3 pt-1 border-t border-[#1d3f6e]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
              Solid Dimensions
            </div>
            {shapeSpec.activeSliders.includes('radius') && (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Radius (r)</span>
                  <span className="font-mono-num text-[#38bdf8]">{params.radius.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  className="mv-slider"
                  min={0.5}
                  max={2.2}
                  step={0.05}
                  value={params.radius}
                  onChange={(e) => setParams((p) => ({ ...p, radius: Number(e.target.value) }))}
                />
              </label>
            )}
            {shapeSpec.activeSliders.includes('width') && (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">
                    {shapeId === 'cube' ? 'Side Edge (a)' : 'Width (w)'}
                  </span>
                  <span className="font-mono-num text-[#38bdf8]">{params.width.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  className="mv-slider"
                  min={0.8}
                  max={3.0}
                  step={0.05}
                  value={params.width}
                  onChange={(e) => setParams((p) => ({ ...p, width: Number(e.target.value) }))}
                />
              </label>
            )}
            {shapeSpec.activeSliders.includes('height') && (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Height (h)</span>
                  <span className="font-mono-num text-[#38bdf8]">{params.height.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  className="mv-slider"
                  min={0.6}
                  max={3.2}
                  step={0.05}
                  value={params.height}
                  onChange={(e) => setParams((p) => ({ ...p, height: Number(e.target.value) }))}
                />
              </label>
            )}
            {shapeSpec.activeSliders.includes('depth') && (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Depth (d)</span>
                  <span className="font-mono-num text-[#38bdf8]">{params.depth.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  className="mv-slider"
                  min={0.6}
                  max={3.0}
                  step={0.05}
                  value={params.depth}
                  onChange={(e) => setParams((p) => ({ ...p, depth: Number(e.target.value) }))}
                />
              </label>
            )}
            {shapeSpec.activeSliders.includes('tube') && (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Tube Radius (r_tube)</span>
                  <span className="font-mono-num text-[#38bdf8]">{params.tube.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  className="mv-slider"
                  min={0.18}
                  max={0.8}
                  step={0.02}
                  value={params.tube}
                  onChange={(e) => setParams((p) => ({ ...p, tube: Number(e.target.value) }))}
                />
              </label>
            )}
          </div>

          {/* Live Practical Rotation Controls */}
          <div className="space-y-2.5 pt-2 border-t border-[#1d3f6e]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#c084fc]">
                Live Rotation Angles & Angular Speed (ω)
              </span>
              <span className="font-mono-num text-[11px] text-[#fb923c]">{spinSpeedDeg}°/s</span>
            </div>
            <input
              type="range"
              className="mv-slider"
              min={5}
              max={140}
              step={1}
              value={spinSpeedDeg}
              onChange={(e) => setSpinSpeedDeg(Number(e.target.value))}
            />
            <div className="grid grid-cols-3 gap-2">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <label key={axis} className="block space-y-1">
                  <div className="flex justify-between text-[11px] font-mono-num">
                    <span className="uppercase text-slate-400">R{axis}</span>
                    <span className="text-white">{Math.round(eulerDeg[axis])}°</span>
                  </div>
                  <input
                    type="range"
                    className="mv-slider"
                    min={0}
                    max={360}
                    step={1}
                    value={Math.round(eulerDeg[axis])}
                    onChange={(e) => {
                      setAutoSpin(false);
                      const v = Number(e.target.value);
                      setEulerDeg((prev) => ({ ...prev, [axis]: v }));
                    }}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Real-Time 3x3 Rotation Matrix R */}
          <div className="rounded-xl bg-[#050e20] border border-[#1d3f6e] p-3 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Live 3×3 Rotation Matrix R(Rx, Ry, Rz)
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono-num text-xs text-center">
              {matrix.flatMap((row, rIdx) =>
                row.map((val, cIdx) => (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    className="py-1 rounded bg-[#091830] text-sky-200 border border-[#173056]"
                  >
                    {val >= 0 ? ` ${val.toFixed(2)}` : val.toFixed(2)}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
