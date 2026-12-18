import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  CheckCircle2,
  Compass,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { FocusLens } from './FocusLens';
import { CarDesign } from '../math/carPhysics';
import {
  ASSEMBLY_PARTS,
  AssemblyPartId,
  AssemblyPartSpec,
  computeAssemblyCompletionPct,
  gradeAssemblyPartAnswer,
} from '../math/carAssembly';

interface MathCarAssemblyViewProps {
  design: CarDesign;
  joinedPartIds: AssemblyPartId[];
  onJoinPart: (part: AssemblyPartSpec) => void;
  onResetAssembly: () => void;
  onDriveCar: () => void;
  onOpenWorkshop: () => void;
}

interface PartGroupHandle {
  id: AssemblyPartId;
  group: THREE.Group;
  targetPos: THREE.Vector3;
  explodedPos: THREE.Vector3;
  guideLine: THREE.Line;
  ringMesh: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
}

export const MathCarAssemblyView: React.FC<MathCarAssemblyViewProps> = ({
  design,
  joinedPartIds,
  onJoinPart,
  onResetAssembly,
  onDriveCar,
  onOpenWorkshop,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<AssemblyPartId>('chassis');
  const [customInput, setCustomInput] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [lensActive, setLensActive] = useState(false);
  const [lensSrc, setLensSrc] = useState<string | null>(null);
  const captureSnapshotRef = useRef<(() => string | null) | null>(null);

  const joinedRef = useRef<Set<AssemblyPartId>>(new Set(joinedPartIds));
  joinedRef.current = new Set(joinedPartIds);
  const selectedRef = useRef<AssemblyPartId>(selectedId);
  selectedRef.current = selectedId;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const paintHexRef = useRef(design.paintHex);
  paintHexRef.current = design.paintHex;

  const activePart = useMemo(
    () => ASSEMBLY_PARTS.find((p) => p.id === selectedId) ?? ASSEMBLY_PARTS[0],
    [selectedId]
  );
  const completionPct = useMemo(() => computeAssemblyCompletionPct(joinedPartIds), [joinedPartIds]);
  const allJoined = joinedPartIds.length >= ASSEMBLY_PARTS.length;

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
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 540);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x061024);
    scene.fog = new THREE.Fog(0x061024, 15, 38);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 800) / (container.clientHeight || 540),
      0.1,
      100
    );
    camera.position.set(4.8, 2.75, 5.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(0, 0.65, 0);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    const key = new THREE.DirectionalLight(0xfffbeb, 1.9);
    key.position.set(6, 9, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rim.position.set(-6, 4, -5);
    scene.add(hemi, key, rim);

    // Engineering Assembly Floor & Jig Alignment Ring
    const grid = new THREE.GridHelper(20, 40, 0x38bdf8, 0x162f54);
    scene.add(grid);

    const ringMeshBase = new THREE.Mesh(
      new THREE.RingGeometry(2.65, 2.74, 72),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ringMeshBase.rotation.x = -Math.PI / 2;
    ringMeshBase.position.y = 0.015;
    scene.add(ringMeshBase);

    const carPivot = new THREE.Group();
    scene.add(carPivot);

    // Central Spaceframe Jig Spine (always visible anchor)
    const jigMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.78,
      roughness: 0.3,
    });
    const jigSpine = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 3.6), jigMat);
    jigSpine.position.y = 0.24;
    carPivot.add(jigSpine);

    // Shared disposal lists
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [jigMat];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const partHandles: PartGroupHandle[] = [];
    const clickTargets: THREE.Object3D[] = [];

    const createPartGroup = (spec: AssemblyPartSpec): PartGroupHandle => {
      const grp = new THREE.Group();
      const partMats: THREE.MeshStandardMaterial[] = [];
      const makeMat = (color: number, metal = 0.5, rough = 0.35) => {
        const m = trackMat(new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough }));
        partMats.push(m);
        return m;
      };

      if (spec.id === 'chassis') {
        const bodyMat = makeMat(new THREE.Color(paintHexRef.current).getHex(), 0.45, 0.24);
        const carbonMat = makeMat(0x111827, 0.35, 0.5);
        const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.34, 4.18)), bodyMat);
        lower.position.y = 0.45;
        const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.38, 1.9)), carbonMat);
        cabin.position.set(0, 0.78, -0.08);
        const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.18, 0.9)), bodyMat);
        nose.position.set(0, 0.46, -1.78);
        nose.rotation.x = 0.16;
        grp.add(lower, cabin, nose);
      } else if (spec.id === 'engine') {
        const blockMat = makeMat(0x94a3b8, 0.85, 0.25);
        const plenumMat = makeMat(0xf97316, 0.5, 0.32);
        const block = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.42, 0.84)), blockMat);
        block.position.set(0, 0.56, 0.85);
        const plenumL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.74, 16)), plenumMat);
        plenumL.rotation.x = Math.PI / 2;
        plenumL.position.set(-0.22, 0.8, 0.85);
        const plenumR = plenumL.clone();
        plenumR.position.x = 0.22;
        grp.add(block, plenumL, plenumR);
      } else if (spec.id === 'transmission') {
        const gMat = makeMat(0x64748b, 0.88, 0.22);
        const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.62, 18)), gMat);
        housing.rotation.x = Math.PI / 2;
        housing.position.set(0, 0.38, 1.52);
        const axle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.72, 12)), gMat);
        axle.rotation.z = Math.PI / 2;
        axle.position.set(0, 0.35, 1.42);
        grp.add(housing, axle);
      } else if (spec.id === 'wheels') {
        const tireMat = makeMat(0x111827, 0.08, 0.85);
        const rimMat = makeMat(0x38bdf8, 0.85, 0.2);
        const wGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 28));
        wGeo.rotateZ(Math.PI / 2);
        const rGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 18));
        rGeo.rotateZ(Math.PI / 2);
        for (const [wx, wz] of [
          [-0.94, -1.42],
          [0.94, -1.42],
          [-0.94, 1.42],
          [0.94, 1.42],
        ]) {
          const tire = new THREE.Mesh(wGeo, tireMat);
          tire.position.set(wx, 0.35, wz);
          const rim = new THREE.Mesh(rGeo, rimMat);
          rim.position.set(wx, 0.35, wz);
          grp.add(tire, rim);
        }
      } else if (spec.id === 'suspension') {
        const springMat = makeMat(0xa855f7, 0.45, 0.3);
        const armMat = makeMat(0x94a3b8, 0.8, 0.25);
        for (const [sx, sz] of [
          [-0.74, -1.42],
          [0.74, -1.42],
          [-0.74, 1.42],
          [0.74, 1.42],
        ]) {
          const strut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 14)), springMat);
          strut.position.set(sx, 0.54, sz);
          strut.rotation.z = sx > 0 ? 0.28 : -0.28;
          const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.04, 0.08)), armMat);
          arm.position.set(sx * 0.85, 0.35, sz);
          grp.add(strut, arm);
        }
      } else if (spec.id === 'brakes') {
        const rotorMat = makeMat(0xcbd5e1, 0.85, 0.28);
        const calMat = makeMat(0xef4444, 0.35, 0.3);
        const dGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 22));
        dGeo.rotateZ(Math.PI / 2);
        const cGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.14, 0.12));
        for (const [bx, bz] of [
          [-0.84, -1.42],
          [0.84, -1.42],
          [-0.84, 1.42],
          [0.84, 1.42],
        ]) {
          const disc = new THREE.Mesh(dGeo, rotorMat);
          disc.position.set(bx, 0.35, bz);
          const cal = new THREE.Mesh(cGeo, calMat);
          cal.position.set(bx, 0.41, bz - 0.09);
          grp.add(disc, cal);
        }
      } else if (spec.id === 'wing') {
        const wingMat = makeMat(0x111827, 0.45, 0.35);
        const endMat = makeMat(0xf97316, 0.4, 0.3);
        const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.05, 0.34)), wingMat);
        blade.position.set(0, 1.15, 2.02);
        blade.rotation.x = -0.22;
        const pL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.44, 0.16)), endMat);
        pL.position.set(-0.46, 0.9, 1.98);
        const pR = pL.clone();
        pR.position.x = 0.46;
        grp.add(blade, pL, pR);
      } else {
        const diffMat = makeMat(0x1e293b, 0.4, 0.45);
        const tipMat = makeMat(0x38bdf8, 0.85, 0.18);
        const tray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.14, 0.48)), diffMat);
        tray.position.set(0, 0.22, 2.12);
        const tGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 16));
        tGeo.rotateX(Math.PI / 2);
        for (const tx of [-0.42, -0.26, 0.26, 0.42]) {
          const tip = new THREE.Mesh(tGeo, tipMat);
          tip.position.set(tx, 0.24, 2.26);
          grp.add(tip);
        }
        grp.add(tray);
      }

      grp.userData.partId = spec.id;
      grp.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.partId = spec.id;
          clickTargets.push(child);
        }
      });

      const targetPos = new THREE.Vector3(0, 0, 0);
      const explodedPos = new THREE.Vector3(...spec.explodedOffset);
      const startPos = joinedRef.current.has(spec.id) ? targetPos : explodedPos;
      grp.position.copy(startPos);
      carPivot.add(grp);

      // Vector Guide Line from Exploded Coordinate to Target Bolt Coordinate
      const lineGeo = trackGeo(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(...spec.explodedOffset).add(new THREE.Vector3(0, 0.45, 0)),
          new THREE.Vector3(0, 0.45, 0),
        ])
      );
      const lineMat = trackMat(
        new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.18, gapSize: 0.12 })
      );
      const guideLine = new THREE.Line(lineGeo, lineMat);
      guideLine.computeLineDistances();
      guideLine.visible = !joinedRef.current.has(spec.id);
      carPivot.add(guideLine);

      // Bolt Flash Ring
      const ringMesh = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(0.45, 0.56, 32)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
          })
        )
      );
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.04;
      carPivot.add(ringMesh);

      return {
        id: spec.id,
        group: grp,
        targetPos,
        explodedPos,
        guideLine,
        ringMesh,
        materials: partMats,
      };
    };

    for (const part of ASSEMBLY_PARTS) {
      partHandles.push(createPartGroup(part));
    }

    // Raycaster for direct 3D part clicking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickTargets, false);
      if (hits.length > 0) {
        const pid = hits[0].object.userData.partId as AssemblyPartId | undefined;
        if (pid) {
          setSelectedId(pid);
          setFeedback(null);
          setCustomInput('');
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();
    let simTime = 0;
    const prevJoinedState = new Set<AssemblyPartId>(joinedRef.current);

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
      simTime += dt;

      if (autoRotateRef.current) {
        carPivot.rotation.y += dt * 0.25;
      }

      for (const h of partHandles) {
        const isJoined = joinedRef.current.has(h.id);
        const isSelected = selectedRef.current === h.id;
        h.guideLine.visible = !isJoined;

        if (isJoined && !prevJoinedState.has(h.id)) {
          prevJoinedState.add(h.id);
          (h.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
          h.ringMesh.scale.setScalar(1);
        } else if (!isJoined && prevJoinedState.has(h.id)) {
          prevJoinedState.delete(h.id);
        }

        const floatBob = isJoined ? 0 : Math.sin(simTime * 2.1 + h.explodedPos.x + h.explodedPos.z) * 0.08;
        const goalX = isJoined ? h.targetPos.x : h.explodedPos.x;
        const goalY = (isJoined ? h.targetPos.y : h.explodedPos.y) + floatBob;
        const goalZ = isJoined ? h.targetPos.z : h.explodedPos.z;

        h.group.position.x = THREE.MathUtils.damp(h.group.position.x, goalX, 6.5, dt);
        h.group.position.y = THREE.MathUtils.damp(h.group.position.y, goalY, 6.5, dt);
        h.group.position.z = THREE.MathUtils.damp(h.group.position.z, goalZ, 6.5, dt);

        // Highlight selected part subtly with emissive rim
        for (const m of h.materials) {
          m.emissive.setHex(isSelected ? (isJoined ? 0x0ea5e9 : 0xf97316) : 0x000000);
          m.emissiveIntensity = isSelected ? 0.38 : 0;
        }

        // Fade weld flash ring
        const rMat = h.ringMesh.material as THREE.MeshBasicMaterial;
        if (rMat.opacity > 0.01) {
          rMat.opacity = THREE.MathUtils.damp(rMat.opacity, 0, 3.2, dt);
          h.ringMesh.scale.setScalar(h.ringMesh.scale.x + dt * 2.4);
        }
      }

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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      ringMeshBase.geometry.dispose();
      (ringMeshBase.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleAttemptJoin = (val: string | number) => {
    const ok = gradeAssemblyPartAnswer(activePart, val);
    if (ok) {
      const already = joinedPartIds.includes(activePart.id);
      onJoinPart(activePart);
      setFeedback({
        correct: true,
        text: already
          ? `Verified! ${activePart.joinSummary}`
          : `Joined (+$${activePart.rewardCredits} & +${activePart.rewardXp} XP)! ${activePart.joinSummary}`,
      });
      // Advance selection smoothly to next unjoined part if any
      const nextPart = ASSEMBLY_PARTS.find(
        (p) => p.id !== activePart.id && !joinedPartIds.includes(p.id)
      );
      if (nextPart && !already) {
        window.setTimeout(() => {
          setSelectedId(nextPart.id);
          setCustomInput('');
        }, 700);
      }
    } else {
      setFeedback({
        correct: false,
        text: `Incorrect calculation for ${activePart.name}. Check the equation hint and re-calculate.`,
      });
    }
  };

  return (
    <div className="relative w-full h-full bg-[#061024] overflow-hidden select-none">
      {/* Isolated Full-Stage WebGL Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Optional FocusLens Magnifier Overlay (only active when user turns Lens ON) */}
      {lensActive && lensSrc && (
        <div className="absolute inset-0 z-10 bg-[#061024]">
          <FocusLens src={lensSrc} alt="Magnified 3D car assembly" diameter={176} zoom={2.5} />
        </div>
      )}

      {/* Top Progress & Actions Bar */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="mv-hud rounded-xl px-4 py-2.5 flex items-center gap-4 pointer-events-auto">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7dd3fc]">
              Build Car with Math
            </div>
            <div className="font-display text-sm sm:text-base font-bold text-white">
              {joinedPartIds.length} / {ASSEMBLY_PARTS.length} Parts Joined ({completionPct}%)
            </div>
          </div>
          <div className="w-24 sm:w-28 h-2 rounded-full bg-[#050e20] overflow-hidden border border-[#2a548e]">
            <div
              className="h-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#f97316] transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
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
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
              lensActive
                ? 'bg-[#38bdf8] text-slate-950 border-[#bae6fd]'
                : 'mv-hud text-[#e2e8f0] hover:text-white border-[#2a548e]'
            }`}
          >
            {lensActive ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5 text-[#38bdf8]" />}
            {lensActive ? 'Lens: On (Close)' : 'Lens: Off'}
          </button>
          {lensActive && (
            <button
              onClick={() => {
                const snap = captureSnapshotRef.current?.();
                if (snap) setLensSrc(snap);
              }}
              className="mv-hud px-3 py-2 rounded-xl text-xs font-semibold text-[#7dd3fc] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> Refresh Lens
            </button>
          )}
          <button
            onClick={() => setAutoRotate((v) => !v)}
            className="mv-hud px-3 py-2 rounded-xl text-xs font-semibold text-[#bae6fd] hover:text-white cursor-pointer"
          >
            {autoRotate ? 'Spin: On' : 'Spin: Off'}
          </button>
          <button
            onClick={() => {
              onResetAssembly();
              setSelectedId('chassis');
              setFeedback(null);
            }}
            className="mv-hud px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Explode Parts
          </button>
          {allJoined ? (
            <button
              onClick={onDriveCar}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#f97316] text-white text-xs font-bold shadow-[0_0_20px_rgba(56,189,248,0.45)] flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Drive Assembled Car
            </button>
          ) : (
            <button
              onClick={onOpenWorkshop}
              className="mv-hud px-3 py-2 rounded-xl text-xs font-semibold text-[#c084fc] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" /> Workshop
            </button>
          )}
        </div>
      </div>

      {/* Bottom Compact Unified Math-Join Dock */}
      <div className="absolute bottom-3 left-3 right-3 z-20 mv-hud rounded-2xl p-3 sm:p-4 max-w-[1160px] mx-auto space-y-3">
        {/* Horizontal 8-Part Progress Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {ASSEMBLY_PARTS.map((part) => {
            const joined = joinedPartIds.includes(part.id);
            const active = selectedId === part.id;
            return (
              <button
                key={part.id}
                onClick={() => {
                  setSelectedId(part.id);
                  setFeedback(null);
                  setCustomInput('');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 transition-all ${
                  active
                    ? 'bg-[#0f2952] border-[#38bdf8] text-white'
                    : joined
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                    : 'bg-[#07132b] border-[#1d3f6e] text-slate-300 hover:border-[#38bdf8]/60'
                }`}
              >
                {joined ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <span className="font-mono-num text-[10px] text-[#f97316]">#{part.order}</span>
                )}
                <span>{part.name.split(' ')[0]} {part.name.split(' ')[1] ?? ''}</span>
              </button>
            );
          })}
        </div>

        {/* Active Part Math Equation & Join Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-6 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span className="text-[#a855f7]">{activePart.mathTopic}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-[#38bdf8] flex items-center gap-1">
                <Compass className="w-3 h-3" /> {activePart.targetCoordLabel}
              </span>
            </div>
            <div className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span>{activePart.name}</span>
              <span className="font-mono-num text-xs text-[#fb923c]">({activePart.equationTitle})</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{activePart.prompt}</p>
            <div className="text-[11px] font-mono-num text-sky-300">Hint: {activePart.formulaHint}</div>
          </div>

          <div className="lg:col-span-6 space-y-2">
            {feedback && (
              <div
                className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                  feedback.correct
                    ? 'bg-emerald-950/70 border-emerald-400/50 text-emerald-100'
                    : 'bg-rose-950/70 border-rose-400/50 text-rose-100'
                }`}
              >
                {feedback.correct ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {activePart.choices.map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => handleAttemptJoin(opt.value)}
                  className="px-2.5 py-2 rounded-lg bg-[#0a1b3a] hover:bg-[#133266] border border-[#24497a] hover:border-[#38bdf8] font-mono-num text-xs font-bold text-white cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAttemptJoin(customInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder={`Or compute value (${activePart.unit}) & join part`}
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#050d1f] border border-[#1d3f6e] text-xs font-mono-num text-white focus:outline-none focus:border-[#38bdf8]"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#38bdf8] to-[#a855f7] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" /> Solve & Join
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
