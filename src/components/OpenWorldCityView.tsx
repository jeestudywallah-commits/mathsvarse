import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  Car,
  Flame,
  Lock,
  Moon,
  Paintbrush,
  RotateCcw,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { EngineAudioSynth } from '../audio/engineAudio';
import { PAINT_SWATCHES, RimStyle, SpoilerStyle, TrackId } from '../math/carPhysics';
import {
  buildCarDesignFromCustomization,
  CarCustomization,
  computeEffectiveCarStats,
  getCarSpec,
  loadOpenWorldState,
  OPEN_WORLD_CARS,
  OpenWorldCarId,
  OpenWorldSaveState,
  PAINT_FINISHES,
  PaintFinish,
  saveOpenWorldState,
  UNDERGLOW_OPTIONS,
  UPGRADE_COST_PER_LEVEL,
  UpgradeLevels,
} from '../math/openWorldState';
import { buildProceduralCar, CarModelRig } from '../three/carBuilder';
import { buildSupercarCircuit } from '../three/supercarCircuit';
import { createAsphaltTexture, createContactShadowTexture } from '../three/proceduralTextures';

type CityViewMode = 'map' | 'garage';
type CityCamMode = 'chase' | 'hood' | 'orbit';
type GarageSubTab = 'cars' | 'paint' | 'parts' | 'upgrades';

interface CircuitMinimapData {
  points: { x: number; z: number }[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

interface CityHudData {
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number;
  isDrifting: boolean;
  driftScore: number;
  driftCombo: number;
  lap: number;
  totalLaps: number;
  position: number;
  raceTimeS: number;
  finished: boolean;
  finishPos: number | null;
  x: number;
  z: number;
  heading: number;
  rivals: { x: number; z: number; color: string }[];
}

const INITIAL_HUD: CityHudData = {
  speedKmh: 0,
  rpm: 1000,
  gear: 1,
  nitro: 100,
  isDrifting: false,
  driftScore: 0,
  driftCombo: 1,
  lap: 1,
  totalLaps: 3,
  position: 1,
  raceTimeS: 0,
  finished: false,
  finishPos: null,
  x: 0,
  z: -145,
  heading: Math.PI / 2,
  rivals: [],
};

function createSmokeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(226, 232, 240, 0.72)');
  grad.addColorStop(0.5, 'rgba(203, 213, 225, 0.38)');
  grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function CircuitMinimap({
  data,
  hud,
}: {
  data: CircuitMinimapData | null;
  hud: CityHudData;
}) {
  if (!data || data.points.length === 0) return null;
  const size = 148;
  const pad = 12;
  const spanX = Math.max(1, data.bounds.maxX - data.bounds.minX);
  const spanZ = Math.max(1, data.bounds.maxZ - data.bounds.minZ);
  const scale = (size - pad * 2) / Math.max(spanX, spanZ);
  const offX = (size - spanX * scale) / 2;
  const offZ = (size - spanZ * scale) / 2;
  const toX = (x: number) => (x - data.bounds.minX) * scale + offX;
  const toZ = (z: number) => (z - data.bounds.minZ) * scale + offZ;

  const pathD = data.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.x).toFixed(1)} ${toZ(p.z).toFixed(1)}`)
    .join(' ') + ' Z';
  const start = data.points[0];
  const px = toX(hud.x);
  const pz = toZ(hud.z);
  const deg = (hud.heading * 180) / Math.PI;

  return (
    <div className="mv-glass rounded-xl p-1.5 border border-sky-400/35 shadow-xl pointer-events-none">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rounded-lg bg-[#081224] block">
        <path d={pathD} fill="none" stroke="#1e293b" strokeWidth="10" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#64748b" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx={toX(start.x)} cy={toZ(start.z)} r={3.5} fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
        {hud.rivals.map((r, i) => (
          <circle key={i} cx={toX(r.x)} cy={toZ(r.z)} r={3.5} fill={r.color} stroke="#020617" strokeWidth="0.9" />
        ))}
        <g transform={`translate(${px}, ${pz}) rotate(${deg})`}>
          <polygon points="0,6 4,-4 0,-1.8 -4,-4" fill="#38bdf8" stroke="#ffffff" strokeWidth="0.9" />
        </g>
      </svg>
      <div className="flex items-center justify-between text-[9px] text-slate-300 px-1 pt-1 font-mono-num">
        <span className="text-sky-300">● You</span>
        <span className="text-rose-300">● Rivals</span>
        <span className="text-white">○ Start</span>
      </div>
    </div>
  );
}

export interface OpenWorldCityViewProps {
  embeddedInRaceArena?: boolean;
  onSelectTrack?: (id: TrackId) => void;
}

export const OpenWorldCityView: React.FC<OpenWorldCityViewProps> = ({
  embeddedInRaceArena = false,
  onSelectTrack,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<EngineAudioSynth | null>(null);

  const [save, setSave] = useState<OpenWorldSaveState>(() => loadOpenWorldState());
  const [viewMode, setViewMode] = useState<CityViewMode>('map');
  const [camMode, setCamMode] = useState<CityCamMode>('chase');
  const [isNight, setIsNight] = useState(true);
  const [muted, setMuted] = useState(false);
  const [garageTab, setGarageTab] = useState<GarageSubTab>('cars');
  const [hud, setHud] = useState<CityHudData>(INITIAL_HUD);
  const [toast, setToast] = useState<string | null>(null);
  const [minimapData, setMinimapData] = useState<CircuitMinimapData | null>(null);

  const saveRef = useRef(save);
  const viewModeRef = useRef(viewMode);
  const camModeRef = useRef(camMode);
  const isNightRef = useRef(isNight);
  const touchRef = useRef({ up: false, down: false, left: false, right: false, brake: false, nitro: false });
  const resetCarRef = useRef<(() => void) | null>(null);
  const applyCarVisualsRef = useRef<(() => void) | null>(null);
  const updateNightRef = useRef<((night: boolean) => void) | null>(null);

  saveRef.current = save;
  viewModeRef.current = viewMode;
  camModeRef.current = camMode;
  isNightRef.current = isNight;

  const activeSpec = useMemo(() => getCarSpec(save.selectedCarId), [save.selectedCarId]);
  const activeCustom = save.customizations[save.selectedCarId];
  const effectiveStats = useMemo(
    () => computeEffectiveCarStats(activeSpec, activeCustom),
    [activeSpec, activeCustom]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const persistSave = useCallback((updater: (prev: OpenWorldSaveState) => OpenWorldSaveState) => {
    setSave((prev) => {
      const next = updater(prev);
      saveOpenWorldState(next);
      return next;
    });
  }, []);

  const updateCustom = useCallback(
    (patch: Partial<CarCustomization>) => {
      persistSave((prev) => ({
        ...prev,
        customizations: {
          ...prev.customizations,
          [prev.selectedCarId]: {
            ...prev.customizations[prev.selectedCarId],
            ...patch,
          },
        },
      }));
    },
    [persistSave]
  );

  const handleBuyOrSelectCar = (carId: OpenWorldCarId) => {
    const spec = getCarSpec(carId);
    if (save.unlockedCars.includes(carId)) {
      persistSave((prev) => ({ ...prev, selectedCarId: carId }));
      showToast(`Selected ${spec.name}`);
      return;
    }
    if (save.cash < spec.price) {
      showToast(`Need $${(spec.price - save.cash).toLocaleString()} more cash`);
      return;
    }
    persistSave((prev) => ({
      ...prev,
      cash: prev.cash - spec.price,
      unlockedCars: [...prev.unlockedCars, carId],
      selectedCarId: carId,
    }));
    showToast(`Unlocked ${spec.name}!`);
  };

  const handleUpgrade = (key: keyof UpgradeLevels) => {
    const curLvl = activeCustom.upgrades[key];
    if (curLvl >= 5) return;
    const cost = UPGRADE_COST_PER_LEVEL[curLvl];
    if (save.cash < cost) {
      showToast(`Need $${cost.toLocaleString()} to upgrade ${key}`);
      return;
    }
    persistSave((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      customizations: {
        ...prev.customizations,
        [prev.selectedCarId]: {
          ...prev.customizations[prev.selectedCarId],
          upgrades: {
            ...prev.customizations[prev.selectedCarId].upgrades,
            [key]: curLvl + 1,
          },
        },
      },
    }));
    showToast(`${key.toUpperCase()} upgraded to Lv ${curLvl + 1}`);
  };

  useEffect(() => {
    applyCarVisualsRef.current?.();
  }, [save.selectedCarId, activeCustom]);

  useEffect(() => {
    updateNightRef.current?.(isNight);
  }, [isNight]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  // Global hotkeys [C] camera, [R] reset, [G] toggle garage
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'c' || e.key === 'C') {
        const order: CityCamMode[] = ['chase', 'hood', 'orbit'];
        setCamMode((cur) => order[(order.indexOf(cur) + 1) % order.length]);
      } else if (e.key === 'r' || e.key === 'R') {
        resetCarRef.current?.();
      } else if (e.key === 'g' || e.key === 'G') {
        setViewMode((cur) => (cur === 'map' ? 'garage' : 'map'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new EngineAudioSynth();
    audio.setMuted(muted);
    audioRef.current = audio;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const asphaltTex = createAsphaltTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture();
    const smokeTex = createSmokeTexture();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      52,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      900
    );

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = !isSoftwareGl;
    orbitControls.dampingFactor = 0.08;
    orbitControls.maxPolarAngle = Math.PI * 0.485;
    orbitControls.minPolarAngle = 0.16;
    orbitControls.minDistance = 3.2;
    orbitControls.maxDistance = 16;

    // -------------------------------------------------------------------------
    // SCENE 1: Open-World City
    // -------------------------------------------------------------------------
    const cityScene = new THREE.Scene();
    cityScene.environment = envTex;
    const cityKeyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    cityKeyLight.position.set(120, 180, 90);
    cityKeyLight.castShadow = !isSoftwareGl;
    cityKeyLight.shadow.mapSize.set(1024, 1024);
    cityKeyLight.shadow.camera.left = -220;
    cityKeyLight.shadow.camera.right = 220;
    cityKeyLight.shadow.camera.top = 220;
    cityKeyLight.shadow.camera.bottom = -220;
    cityKeyLight.shadow.bias = -0.0005;
    cityScene.add(cityKeyLight);

    const cityHemi = new THREE.HemisphereLight(0x60a5fa, 0x1e293b, 1.0);
    cityScene.add(cityHemi);

    const circuitRig = buildSupercarCircuit(asphaltTex);
    cityScene.add(circuitRig.group);
    setMinimapData({
      points: circuitRig.minimapPoints,
      bounds: circuitRig.bounds,
    });

    const initialSpec = getCarSpec(saveRef.current.selectedCarId);
    const initialCustom = saveRef.current.customizations[saveRef.current.selectedCarId];
    const cityCar: CarModelRig = buildProceduralCar(
      buildCarDesignFromCustomization(initialSpec, initialCustom),
      contactShadowTex
    );
    cityCar.setVisualOptions({
      paintFinish: initialCustom.paintFinish,
      underglowHex: initialCustom.underglowHex,
      windowTint: initialCustom.windowTint,
    });
    cityScene.add(cityCar.root);

    // 3 AI Supercar Rivals racing on the circuit
    const rivalConfigs = [
      { name: 'Crimson GT', color: '#dc2626', lat: 3.2, back: 12, speed: 56 },
      { name: 'Cyan Aero', color: '#06b6d4', lat: -3.2, back: 17, speed: 52 },
      { name: 'Goldline RS', color: '#f59e0b', lat: 3.2, back: 22, speed: 48 },
    ];
    const rivals = rivalConfigs.map((rc) => {
      const rig = buildProceduralCar(
        {
          ...initialSpec.baseDesign,
          name: rc.name,
          paintHex: rc.color,
          bodyStyle: 'supercar',
          rimStyle: 'forged',
          spoilerStyle: 'gt-dual',
        },
        contactShadowTex
      );
      rig.setVisualOptions({
        paintFinish: 'metallic',
        underglowHex: rc.color,
        windowTint: 0.85,
      });
      cityScene.add(rig.root);
      return {
        ...rc,
        rig,
        s: circuitRig.totalLength - rc.back,
        progressS: -rc.back,
        speedCur: 0,
        wheelAngle: 0,
      };
    });

    // Tire Skid Mark Pool
    const SKID_MAX = 180;
    const skidGeo = new THREE.PlaneGeometry(0.42, 1.15);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const skidPool: THREE.Mesh[] = [];
    for (let i = 0; i < SKID_MAX; i++) {
      const m = new THREE.Mesh(skidGeo, skidMat);
      m.visible = false;
      m.position.y = 0.036;
      cityScene.add(m);
      skidPool.push(m);
    }
    let skidCursor = 0;

    // Tire Smoke Particle Pool
    const SMOKE_MAX = 56;
    interface SmokeParticle {
      mesh: THREE.Sprite;
      life: number;
      maxLife: number;
      vx: number;
      vy: number;
      vz: number;
    }
    const smokePool: SmokeParticle[] = [];
    for (let i = 0; i < SMOKE_MAX; i++) {
      const sMat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sMat);
      sp.visible = false;
      cityScene.add(sp);
      smokePool.push({ mesh: sp, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
    }
    let smokeCursor = 0;

    // -------------------------------------------------------------------------
    // SCENE 2: Dedicated 3D Car Garage Showroom (Turntable + Reflective Floor)
    // -------------------------------------------------------------------------
    const garageScene = new THREE.Scene();
    garageScene.background = new THREE.Color(0x0b1526);
    garageScene.fog = new THREE.Fog(0x0b1526, 16, 46);
    garageScene.environment = envTex;

    const gKey = new THREE.DirectionalLight(0xffffff, 2.8);
    gKey.position.set(6, 11, -5);
    gKey.castShadow = !isSoftwareGl;
    garageScene.add(gKey);
    const gRim = new THREE.DirectionalLight(0x38bdf8, 2.1);
    gRim.position.set(-7, 5, 7);
    garageScene.add(gRim);
    garageScene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.3));

    const gFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x0f1a2b, roughness: 0.18, metalness: 0.65 })
    );
    gFloor.rotation.x = -Math.PI / 2;
    gFloor.receiveShadow = true;
    garageScene.add(gFloor);

    const turntable = new THREE.Group();
    const ttBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.65, 0.14, 64),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.78 })
    );
    ttBase.position.y = 0.07;
    ttBase.receiveShadow = true;
    turntable.add(ttBase);
    const ttRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.045, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ttRing.rotation.x = Math.PI / 2;
    ttRing.position.y = 0.14;
    turntable.add(ttRing);
    garageScene.add(turntable);

    // Overhead LED softbox bars
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    for (const lx of [-2.5, 0, 2.5]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 7.6), ledMat);
      bar.position.set(lx, 4.9, 0);
      garageScene.add(bar);
    }

    const garageCar: CarModelRig = buildProceduralCar(
      buildCarDesignFromCustomization(initialSpec, initialCustom),
      contactShadowTex
    );
    garageCar.root.position.y = 0.14;
    garageCar.setVisualOptions({
      paintFinish: initialCustom.paintFinish,
      underglowHex: initialCustom.underglowHex,
      windowTint: initialCustom.windowTint,
    });
    turntable.add(garageCar.root);

    applyCarVisualsRef.current = () => {
      const s = getCarSpec(saveRef.current.selectedCarId);
      const c = saveRef.current.customizations[saveRef.current.selectedCarId];
      const design = buildCarDesignFromCustomization(s, c);
      cityCar.updateFromDesign(design);
      cityCar.setVisualOptions({
        paintFinish: c.paintFinish,
        underglowHex: c.underglowHex,
        windowTint: c.windowTint,
      });
      garageCar.updateFromDesign(design);
      garageCar.setVisualOptions({
        paintFinish: c.paintFinish,
        underglowHex: c.underglowHex,
        windowTint: c.windowTint,
      });
    };

    const updateNight = (night: boolean) => {
      circuitRig.updateLights(night, 0);
      if (night) {
        cityScene.background = new THREE.Color(0x060d1c);
        cityScene.fog = new THREE.FogExp2(0x060d1c, 0.0028);
        cityKeyLight.intensity = 0.9;
        cityKeyLight.color.setHex(0x93c5fd);
        cityHemi.intensity = 0.65;
      } else {
        cityScene.background = new THREE.Color(0x7fb5e6);
        cityScene.fog = new THREE.FogExp2(0x9cc7ec, 0.0022);
        cityKeyLight.intensity = 2.6;
        cityKeyLight.color.setHex(0xfff4e0);
        cityHemi.intensity = 1.25;
      }
    };
    updateNightRef.current = updateNight;
    updateNight(isNightRef.current);

    // -------------------------------------------------------------------------
    // Vehicle Rigid-Body Physics State
    // -------------------------------------------------------------------------
    const TOTAL_LAPS = 3;
    const startSmp = circuitRig.samples[0];
    let carX = startSmp.x - startSmp.tx * 7 + startSmp.nx * -3.2;
    let carZ = startSmp.z - startSmp.tz * 7 + startSmp.nz * -3.2;
    let heading = Math.atan2(startSmp.tx, startSmp.tz);
    let vx = 0;
    let vz = 0;
    let wheelAngle = 0;
    let smoothSteer = 0;
    let nitro = 100;
    let pitch = 0;
    let roll = 0;
    let driftScore = 0;
    let driftCombo = 1;
    let driftBankTimer = 0;
    let raceTimeS = 0;
    let lap = 1;
    let prevT = 0.99;
    let passedHalf = false;
    let playerTotalS = -7;
    let finished = false;
    let finishPos: number | null = null;

    const resetCar = () => {
      const s0 = circuitRig.samples[0];
      carX = s0.x - s0.tx * 7 + s0.nx * -3.2;
      carZ = s0.z - s0.tz * 7 + s0.nz * -3.2;
      heading = Math.atan2(s0.tx, s0.tz);
      vx = 0;
      vz = 0;
      pitch = 0;
      roll = 0;
      nitro = 100;
      raceTimeS = 0;
      lap = 1;
      prevT = 0.99;
      passedHalf = false;
      playerTotalS = -7;
      finished = false;
      finishPos = null;
      driftScore = 0;
      driftCombo = 1;
      driftBankTimer = 0;
      rivals.forEach((rv) => {
        rv.s = circuitRig.totalLength - rv.back;
        rv.progressS = -rv.back;
        rv.speedCur = 0;
      });
    };
    resetCarRef.current = resetCar;

    // Keyboard Controls
    const keys = { up: false, down: false, left: false, right: false, brake: false, nitro: false };
    const clearKeys = () => {
      keys.up = keys.down = keys.left = keys.right = keys.brake = keys.nitro = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      audio.unlock();
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { keys.up = true; e.preventDefault(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { keys.down = true; e.preventDefault(); }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.left = true; e.preventDefault(); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.right = true; e.preventDefault(); }
      if (e.code === 'Space') { keys.brake = true; e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.nitro = true; }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'Space') keys.brake = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.nitro = false;
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);

    const onResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Reusable scratch vectors
    const camDesired = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    let lastTime = performance.now();
    let elapsed = 0;
    let lastHudPush = 0;
    let lastSkidDist = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (viewModeRef.current === 'garage') {
        turntable.rotation.y += dt * 0.25;
        garageCar.setWheelRotation(0, 0.22);
        orbitControls.target.set(0, 0.65, 0);
        if (camera.position.distanceTo(orbitControls.target) > 14 || camera.position.y < 0.3) {
          camera.position.set(5.2, 2.0, -5.0);
        }
        orbitControls.update();
        camera.fov = THREE.MathUtils.damp(camera.fov, 44, 6, dt);
        camera.updateProjectionMatrix();
        audio.silence();
        renderer.render(garageScene, camera);
      } else {
        // City Free-Roam Driving Simulation
        const spec = getCarSpec(saveRef.current.selectedCarId);
        const custom = saveRef.current.customizations[saveRef.current.selectedCarId];
        const eff = computeEffectiveCarStats(spec, custom);

        const touch = touchRef.current;
        const throttle = keys.up || touch.up ? 1 : 0;
        const reverseOrBrake = keys.down || touch.down ? 1 : 0;
        const steerIn = (keys.left || touch.left ? 1 : 0) - (keys.right || touch.right ? 1 : 0);
        const handbrake = keys.brake || touch.brake;
        const wantNitro = keys.nitro || touch.nitro;
        const nitroActive = wantNitro && nitro > 2 && throttle > 0;

        if (nitroActive) {
          nitro = Math.max(0, nitro - eff.nitroDrainPerS * dt);
        } else {
          nitro = Math.min(100, nitro + eff.nitroRegenPerS * dt);
        }

        // Forward & Right unit vectors from heading (heading=0 => +Z)
        const fwdX = Math.sin(heading);
        const fwdZ = Math.cos(heading);
        const rightX = Math.cos(heading);
        const rightZ = -Math.sin(heading);

        let vFwd = vx * fwdX + vz * fwdZ;
        let vLat = vx * rightX + vz * rightZ;

        // Longitudinal acceleration / braking / reverse
        if (throttle > 0) {
          vFwd += (eff.accelForce + (nitroActive ? eff.nitroBoostAccel : 0)) * dt;
        }
        if (reverseOrBrake > 0) {
          if (vFwd > 1.2) {
            vFwd -= eff.brakeForce * dt;
          } else {
            vFwd -= 16 * dt; // reverse gear
          }
        }
        if (handbrake) {
          vFwd *= Math.max(0, 1 - 1.65 * dt);
        }

        // Speed cap & rolling drag
        const maxSpd = nitroActive ? eff.maxSpeedMs * 1.22 : eff.maxSpeedMs;
        vFwd = THREE.MathUtils.clamp(vFwd, -18, maxSpd);
        vFwd *= Math.max(0, 1 - 0.36 * dt);

        // Speed-sensitive steering
        smoothSteer = THREE.MathUtils.damp(smoothSteer, steerIn, 10, dt);
        const speedAbs = Math.abs(vFwd);
        const steerScale = Math.min(1, speedAbs / 6.5) * (1 / (1 + speedAbs * 0.014));
        const revSign = vFwd >= -0.2 ? 1 : -1;
        heading += smoothSteer * eff.turnRate * steerScale * (handbrake ? 1.48 : 1.0) * revSign * dt;

        // Lateral traction vs drifting slip
        const grip = handbrake ? eff.driftGrip : eff.normalGrip;
        vLat *= Math.max(0, 1 - grip * dt);

        // Reconstruct world velocity
        const nFwdX = Math.sin(heading);
        const nFwdZ = Math.cos(heading);
        const nRightX = Math.cos(heading);
        const nRightZ = -Math.sin(heading);
        vx = nFwdX * vFwd + nRightX * vLat;
        vz = nFwdZ * vFwd + nRightZ * vLat;

        carX += vx * dt;
        carZ += vz * dt;

        // Smooth circuit barrier wall containment (keeps all supercars cleanly on the track)
        const maxLat = circuitRig.trackHalfWidth + 1.8;
        const closest = circuitRig.getClosestPoint(carX, carZ);
        if (Math.abs(closest.signedDist) > maxLat) {
          const sign = Math.sign(closest.signedDist) || 1;
          carX = closest.sample.x + closest.sample.nx * sign * maxLat;
          carZ = closest.sample.z + closest.sample.nz * sign * maxLat;
          const wallNx = -closest.sample.nx * sign;
          const wallNz = -closest.sample.nz * sign;
          const dot = vx * wallNx + vz * wallNz;
          if (dot < 0) {
            vx -= 1.25 * dot * wallNx;
            vz -= 1.25 * dot * wallNz;
            vx *= 0.85;
            vz *= 0.85;
          }
        }

        // Update 3D car transform (local -Z is car front, so rotate Y by heading + PI)
        cityCar.root.position.set(carX, 0.04, carZ);
        cityCar.root.rotation.y = heading + Math.PI;
        wheelAngle += (vFwd / spec.baseDesign.wheelRadius) * dt;
        cityCar.setWheelRotation(wheelAngle, smoothSteer * 0.36);
        cityCar.setBraking(reverseOrBrake > 0 && vFwd > 0.5 ? 1 : handbrake ? 0.9 : 0);

        const targetPitch = (reverseOrBrake > 0 && vFwd > 0.5 ? 0.04 : 0) - (throttle > 0 ? 0.025 : 0);
        const targetRoll = -smoothSteer * Math.min(0.065, speedAbs * 0.0015);
        pitch = THREE.MathUtils.damp(pitch, targetPitch, 9, dt);
        roll = THREE.MathUtils.damp(roll, targetRoll, 9, dt);
        cityCar.setSuspension(pitch, roll, speedAbs > 1 ? Math.sin(elapsed * 18) * Math.min(0.01, speedAbs * 0.00025) : 0);

        // Drift detection, skid marks & smoke particles
        const driftMag = Math.abs(vLat) / Math.max(4, speedAbs);
        const isDrifting = speedAbs > 7.5 && (handbrake || driftMag > 0.24);
        lastSkidDist += speedAbs * dt;

        if (isDrifting) {
          driftScore += Math.round(speedAbs * (handbrake ? 4.5 : 3.2) * driftCombo * dt);
          driftCombo = Math.min(5, driftCombo + dt * 0.35);
          driftBankTimer = 1.6;

          if (lastSkidDist > 0.55) {
            lastSkidDist = 0;
            for (const side of [-0.88, 0.88]) {
              const rx = carX - nFwdX * 1.25 + nRightX * side;
              const rz = carZ - nFwdZ * 1.25 + nRightZ * side;
              const skid = skidPool[skidCursor % SKID_MAX];
              skidCursor++;
              skid.visible = true;
              skid.position.set(rx, 0.036, rz);
              skid.rotation.y = heading;

              const sp = smokePool[smokeCursor % SMOKE_MAX];
              smokeCursor++;
              sp.mesh.visible = true;
              sp.mesh.position.set(rx, 0.32, rz);
              sp.mesh.scale.set(0.75, 0.75, 0.75);
              sp.life = 0;
              sp.maxLife = 0.65 + Math.random() * 0.35;
              sp.vx = (Math.random() - 0.5) * 1.2;
              sp.vy = 1.4 + Math.random() * 0.8;
              sp.vz = (Math.random() - 0.5) * 1.2;
            }
          }
        } else if (driftBankTimer > 0) {
          driftBankTimer -= dt;
          if (driftBankTimer <= 0 && driftScore > 0) {
            const reward = Math.max(25, Math.round(driftScore * 0.6));
            const banked = driftScore;
            driftScore = 0;
            driftCombo = 1;
            persistSave((prev) => ({
              ...prev,
              cash: prev.cash + reward,
              bestDriftScore: Math.max(prev.bestDriftScore, banked),
            }));
            showToast(`Drift Banked! +$${reward.toLocaleString()}`);
          }
        }

        // Animate smoke puffs
        for (const sp of smokePool) {
          if (!sp.mesh.visible) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sp.mesh.visible = false;
            continue;
          }
          const t = sp.life / sp.maxLife;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          const sc = 0.8 + t * 2.2;
          sp.mesh.scale.set(sc, sc, sc);
          (sp.mesh.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.55;
        }

        // Update circuit lights
        circuitRig.updateLights(isNightRef.current, elapsed);

        // Advance race timer & lap progress
        if (!finished) {
          raceTimeS += dt;
        }
        const curT = closest.sample.t;
        if (curT > 0.35 && curT < 0.75) passedHalf = true;
        if (passedHalf && prevT > 0.8 && curT < 0.2) {
          passedHalf = false;
          if (!finished) {
            if (lap >= TOTAL_LAPS) {
              finished = true;
              const finalRank = 1 + rivals.filter((rv) => rv.progressS > playerTotalS).length;
              finishPos = finalRank;
              const prizes = [10000, 6000, 3500, 1500];
              const reward = prizes[Math.min(3, finalRank - 1)];
              const finalTime = Number(raceTimeS.toFixed(2));
              persistSave((prev) => ({
                ...prev,
                cash: prev.cash + reward,
                bestTimeTrialS:
                  prev.bestTimeTrialS === null ? finalTime : Math.min(prev.bestTimeTrialS, finalTime),
              }));
              showToast(`Finished P${finalRank}! ${finalTime}s · +$${reward.toLocaleString()}`);
            } else {
              lap += 1;
              showToast(`Lap ${lap} / ${TOTAL_LAPS}`);
            }
          }
        }
        prevT = curT;
        playerTotalS = (lap - 1) * circuitRig.totalLength + (curT > 0.85 && lap === 1 && !passedHalf ? (curT - 1) * circuitRig.totalLength : closest.sample.s);

        // Update 3 AI Supercar Rivals
        const rivalMinimap: { x: number; z: number; color: string }[] = [];
        for (const rv of rivals) {
          rv.speedCur = THREE.MathUtils.damp(rv.speedCur, rv.speed, 0.95, dt);
          rv.s = (rv.s + rv.speedCur * dt) % circuitRig.totalLength;
          rv.progressS += rv.speedCur * dt;
          const rs = circuitRig.sampleAtS(rv.s);
          const rx = rs.x + rs.nx * rv.lat;
          const rz = rs.z + rs.nz * rv.lat;
          const rHead = Math.atan2(rs.tx, rs.tz);
          rv.rig.root.position.set(rx, 0.04, rz);
          rv.rig.root.rotation.y = rHead + Math.PI;
          rv.wheelAngle += (rv.speedCur / 0.34) * dt;
          rv.rig.setWheelRotation(rv.wheelAngle, 0);
          rivalMinimap.push({ x: rx, z: rz, color: rv.color });
        }

        const livePosition = finished && finishPos !== null
          ? finishPos
          : 1 + rivals.filter((rv) => rv.progressS > playerTotalS).length;

        // Camera Modes ([C])
        const cMode = camModeRef.current;
        if (cMode === 'hood') {
          camDesired.set(carX + nFwdX * 0.95, 1.32, carZ + nFwdZ * 0.95);
          camLook.set(carX + nFwdX * 30, 1.0, carZ + nFwdZ * 30);
          camera.position.copy(camDesired);
          camera.lookAt(camLook);
        } else if (cMode === 'orbit') {
          orbitControls.target.set(carX, 0.8, carZ);
          orbitControls.update();
        } else {
          const dist = 8.8 + Math.min(2.8, speedAbs * 0.04);
          const height = 3.2 + Math.min(0.9, speedAbs * 0.012);
          camDesired.set(carX - nFwdX * dist, height, carZ - nFwdZ * dist);
          camLook.set(carX + nFwdX * 9, 0.95, carZ + nFwdZ * 9);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, camDesired.x, 7.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, camDesired.y, 7.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, camDesired.z, 7.5, dt);
          camera.lookAt(camLook);
        }

        const speedKmh = Math.round(speedAbs * 3.6);
        const gear = Math.min(6, Math.max(1, Math.floor(speedKmh / 48) + 1));
        const rpm = Math.min(8200, Math.max(1100, 1200 + ((speedKmh % 48) / 48) * 6200 + (throttle > 0 ? 500 : 0)));
        const targetFov = cMode === 'hood' ? 58 + Math.min(12, speedKmh * 0.05) : 50 + Math.min(16, speedKmh * 0.055) + (nitroActive ? 6 : 0);
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
        camera.updateProjectionMatrix();

        audio.update({
          rpm,
          maxRpm: 8200,
          gear,
          throttle,
          driftAmount: isDrifting ? 1 : driftMag,
          nitroActive,
          speedKmh,
        });

        if (now - lastHudPush > 75) {
          lastHudPush = now;
          setHud({
            speedKmh,
            rpm: Math.round(rpm),
            gear,
            nitro: Math.round(nitro),
            isDrifting,
            driftScore,
            driftCombo: Number(driftCombo.toFixed(1)),
            lap,
            totalLaps: TOTAL_LAPS,
            position: livePosition,
            raceTimeS: Number(raceTimeS.toFixed(2)),
            finished,
            finishPos,
            x: carX,
            z: carZ,
            heading,
            rivals: rivalMinimap,
          });
        }

        renderer.render(cityScene, camera);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      orbitControls.dispose();
      circuitRig.dispose();
      rivals.forEach((rv) => rv.rig.dispose());
      cityCar.dispose();
      garageCar.dispose();
      skidGeo.dispose();
      skidMat.dispose();
      smokePool.forEach((p) => (p.mesh.material as THREE.SpriteMaterial).dispose());
      asphaltTex.dispose();
      contactShadowTex.dispose();
      smokeTex.dispose();
      envTex.dispose();
      audio.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rpmRatio = Math.min(1, hud.rpm / 8200);
  const arcRadius = 40;
  const arcCirc = 2 * Math.PI * arcRadius * 0.75;
  const arcOffset = arcCirc * (1 - rpmRatio);
  const arcColor = rpmRatio > 0.88 ? '#f43f5e' : rpmRatio > 0.72 ? '#f59e0b' : '#38bdf8';

  const setTouchKey = (k: keyof typeof touchRef.current, active: boolean) => {
    audioRef.current?.unlock();
    touchRef.current[k] = active;
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060d1c] select-none">
      {/* Live 3D WebGL Canvas */}
      <div
        ref={mountRef}
        tabIndex={0}
        onPointerDown={() => {
          audioRef.current?.unlock();
          mountRef.current?.focus();
        }}
        className="w-full h-full outline-none"
      />

      {/* Toast Notification */}
      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-sky-500/95 text-slate-950 font-display font-bold text-xs shadow-xl pointer-events-none">
          {toast}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FREE-ROAM CITY HUD                                                     */}
      {/* ===================================================================== */}
      {viewMode === 'map' && (
        <>
          {/* Top-Left Cash / Drift / Time-Trial Stats */}
          <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 pointer-events-none">
            {embeddedInRaceArena && onSelectTrack && (
              <div className="pointer-events-auto flex items-center gap-0.5 mv-glass rounded-md p-0.5 w-fit">
                {(['gp', 'apex', 'oval', 'alpine', 'coastal'] as TrackId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTrack(id)}
                    className="px-1.5 py-0.5 text-[10px] font-medium rounded uppercase text-slate-300 hover:text-white cursor-pointer"
                  >
                    {id}
                  </button>
                ))}
                <button
                  type="button"
                  className="px-1.5 py-0.5 text-[10px] rounded uppercase bg-sky-500 text-slate-950 font-bold cursor-pointer"
                >
                  city
                </button>
              </div>
            )}
            <div className="mv-glass rounded-xl px-3.5 py-2 flex items-center gap-4 text-xs">
              <div>
                <div className="text-[9px] uppercase text-sky-300/80">Pos</div>
                <div className="font-display text-lg font-bold text-white leading-tight">
                  P{hud.position}<span className="text-[11px] text-sky-300/70">/4</span>
                </div>
              </div>
              <div className="h-6 w-px bg-sky-400/20" />
              <div>
                <div className="text-[9px] uppercase text-sky-300/80">Lap</div>
                <div className="font-mono-num text-sm font-bold text-white">
                  {hud.lap} / {hud.totalLaps}
                </div>
              </div>
              <div className="h-6 w-px bg-sky-400/20" />
              <div>
                <div className="text-[9px] uppercase text-sky-300/80">Time</div>
                <div className="font-mono-num text-sm font-bold text-sky-200">
                  {hud.raceTimeS.toFixed(2)}s
                </div>
              </div>
              <div className="h-6 w-px bg-sky-400/20" />
              <div>
                <div className="text-[9px] uppercase text-sky-300/80">Cash</div>
                <div className="font-mono-num text-sm font-bold text-emerald-300">
                  ${save.cash.toLocaleString()}
                </div>
              </div>
            </div>

            {hud.finished && (
              <button
                type="button"
                onClick={() => resetCarRef.current?.()}
                className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Finished P{hud.finishPos} · Race Again
              </button>
            )}

            {hud.driftScore > 0 && (
              <div className="mv-glass rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs border border-amber-400/60">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-mono-num font-bold text-amber-300">
                  {hud.driftScore.toLocaleString()} pts
                </span>
                <span className="text-white font-semibold">×{hud.driftCombo}</span>
              </div>
            )}
          </div>

          {/* Top-Right Circuit Minimap */}
          <div className="absolute top-3 right-3 z-20">
            <CircuitMinimap data={minimapData} hud={hud} />
          </div>

          {/* Bottom-Left Controls / Touch Buttons */}
          <div className="absolute bottom-3 left-3 z-20 flex flex-col gap-1.5 items-start">
            <div className="hidden sm:flex items-center gap-2 mv-glass rounded-md px-2.5 py-1 text-[10px] text-sky-200 font-mono-num">
              <span>WASD / Arrows</span>
              <span className="text-sky-400/40">·</span>
              <span>Space Drift</span>
              <span className="text-sky-400/40">·</span>
              <span>Shift Nitro</span>
              <span className="text-sky-400/40">·</span>
              <span>C Cam</span>
            </div>
            <div className="flex items-center gap-1 mv-glass rounded-lg p-1">
              <button
                onPointerDown={() => setTouchKey('left', true)}
                onPointerUp={() => setTouchKey('left', false)}
                onPointerLeave={() => setTouchKey('left', false)}
                className="px-2.5 py-1.5 rounded bg-slate-800/90 text-xs font-semibold cursor-pointer"
              >
                ←
              </button>
              <button
                onPointerDown={() => setTouchKey('down', true)}
                onPointerUp={() => setTouchKey('down', false)}
                onPointerLeave={() => setTouchKey('down', false)}
                className="px-2.5 py-1.5 rounded bg-rose-950/90 text-rose-200 text-xs font-semibold cursor-pointer"
              >
                Brk
              </button>
              <button
                onPointerDown={() => setTouchKey('up', true)}
                onPointerUp={() => setTouchKey('up', false)}
                onPointerLeave={() => setTouchKey('up', false)}
                className="px-3 py-1.5 rounded bg-sky-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Gas
              </button>
              <button
                onPointerDown={() => setTouchKey('right', true)}
                onPointerUp={() => setTouchKey('right', false)}
                onPointerLeave={() => setTouchKey('right', false)}
                className="px-2.5 py-1.5 rounded bg-slate-800/90 text-xs font-semibold cursor-pointer"
              >
                →
              </button>
              <button
                onPointerDown={() => setTouchKey('brake', true)}
                onPointerUp={() => setTouchKey('brake', false)}
                onPointerLeave={() => setTouchKey('brake', false)}
                className="px-2 py-1.5 rounded bg-amber-600/80 text-white text-[10px] font-bold cursor-pointer"
              >
                Drift
              </button>
              <button
                onPointerDown={() => setTouchKey('nitro', true)}
                onPointerUp={() => setTouchKey('nitro', false)}
                onPointerLeave={() => setTouchKey('nitro', false)}
                className="px-2 py-1.5 rounded bg-cyan-500/85 text-slate-950 text-[10px] font-bold cursor-pointer"
              >
                NOS
              </button>
            </div>
          </div>

          {/* Bottom-Center Speedometer / RPM Arc / Nitro Bar */}
          <div className="hidden md:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-20 items-center gap-3 mv-glass rounded-2xl px-4 py-1.5 pointer-events-none">
            <div className="relative w-[92px] h-[84px] flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-[92px] h-[92px]">
                <circle
                  cx="50" cy="50" r={arcRadius} fill="none"
                  stroke="rgba(56,189,248,0.16)" strokeWidth="5.5"
                  strokeDasharray={`${arcCirc} ${2 * Math.PI * arcRadius}`} strokeLinecap="round"
                  transform="rotate(135 50 50)"
                />
                <circle
                  cx="50" cy="50" r={arcRadius} fill="none"
                  stroke={arcColor} strokeWidth="5.5"
                  strokeDasharray={`${arcCirc} ${2 * Math.PI * arcRadius}`} strokeDashoffset={arcOffset}
                  strokeLinecap="round" transform="rotate(135 50 50)"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
                <span className="font-display text-2xl font-bold text-white leading-none tabular-nums">
                  {hud.speedKmh}
                </span>
                <span className="text-[8px] text-sky-300 mt-0.5">km/h</span>
                <span className="font-display text-[11px] font-bold text-sky-200 px-1.5 rounded bg-sky-500/20 border border-sky-400/40 mt-0.5">
                  G{hud.gear}
                </span>
              </div>
            </div>
            <div className="w-24 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono-num">
                <span className="text-cyan-300 flex items-center gap-1">
                  <Zap className="w-3 h-3" /> NOS
                </span>
                <span className="text-white">{hud.nitro}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-cyan-500/30">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-75"
                  style={{ width: `${hud.nitro}%` }}
                />
              </div>
              <div className="text-[9px] text-slate-400 truncate">{activeSpec.name}</div>
            </div>
          </div>

          {/* Bottom-Right Quick Actions */}
          <div className="absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-1.5 justify-end">
            <button
              type="button"
              onClick={() => {
                const order: CityCamMode[] = ['chase', 'hood', 'orbit'];
                setCamMode((cur) => order[(order.indexOf(cur) + 1) % order.length]);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg mv-glass text-xs text-sky-200 hover:text-white capitalize cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              {camMode}
            </button>
            <button
              type="button"
              onClick={() => setIsNight((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg mv-glass text-xs text-amber-200 hover:text-white cursor-pointer"
              title="Toggle Day / Night"
            >
              {isNight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg mv-glass text-xs text-slate-200 hover:text-white cursor-pointer"
              title="Toggle Audio"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => resetCarRef.current?.()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg mv-glass text-xs text-slate-200 hover:text-white cursor-pointer"
              title="Reset Position [R]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('garage')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#078bdc] hover:bg-[#1aa0f0] text-white text-xs font-semibold shadow-lg cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              Garage
            </button>
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* DEDICATED 3D GARAGE CUSTOMIZATION OVERLAY                              */}
      {/* ===================================================================== */}
      {viewMode === 'garage' && (
        <>
          {/* Top-Left Title & Cash */}
          <div className="absolute top-3 left-3 z-20 mv-glass rounded-xl px-4 py-2.5 flex items-center gap-4">
            <div>
              <div className="text-[9px] uppercase tracking-wider text-sky-300 font-bold">
                3D Tuning Garage
              </div>
              <div className="font-display text-lg font-bold text-white leading-tight">
                {activeSpec.name}
              </div>
            </div>
            <div className="h-7 w-px bg-sky-400/20" />
            <div>
              <div className="text-[9px] uppercase text-slate-400">Cash</div>
              <div className="font-mono-num text-sm font-bold text-emerald-300">
                ${save.cash.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Right Customization Drawer */}
          <aside className="absolute top-3 right-3 bottom-16 z-20 w-[290px] max-w-[92vw] mv-glass rounded-2xl flex flex-col overflow-hidden">
            <div className="grid grid-cols-4 border-b border-sky-400/20 text-[10px] font-semibold">
              {([
                { id: 'cars', label: 'Cars', icon: Car },
                { id: 'paint', label: 'Paint', icon: Paintbrush },
                { id: 'parts', label: 'Parts', icon: Wrench },
                { id: 'upgrades', label: 'Tune', icon: Zap },
              ] as { id: GarageSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]).map((t) => {
                const Icon = t.icon;
                const active = garageTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setGarageTab(t.id)}
                    className={`py-2.5 flex flex-col items-center gap-1 cursor-pointer border-b-2 transition-colors ${
                      active
                        ? 'text-sky-300 border-sky-400 bg-sky-500/15'
                        : 'text-slate-400 border-transparent hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto mv-scroll p-4 space-y-4 text-xs">
              {garageTab === 'cars' && (
                <div className="space-y-2.5">
                  {OPEN_WORLD_CARS.map((c) => {
                    const unlocked = save.unlockedCars.includes(c.id);
                    const selected = save.selectedCarId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleBuyOrSelectCar(c.id)}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'bg-sky-500/20 border-sky-400'
                            : 'bg-[#07152b] border-sky-400/20 hover:border-sky-400/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-display font-bold text-white">{c.name}</div>
                            <div className="text-[10px] text-sky-300">{c.classLabel}</div>
                          </div>
                          {unlocked ? (
                            <span className="text-[10px] font-semibold text-emerald-300">
                              {selected ? 'Active' : 'Owned'}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] font-mono-num text-amber-300">
                              <Lock className="w-3 h-3" />${c.price.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {garageTab === 'paint' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 mb-2">Finish</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PAINT_FINISHES.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateCustom({ paintFinish: f.id as PaintFinish })}
                          className={`py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            activeCustom.paintFinish === f.id
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-[#07152b] text-slate-300 border-sky-400/20'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 mb-2">Color</div>
                    <div className="flex flex-wrap items-center gap-2">
                      {PAINT_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.name}
                          onClick={() => updateCustom({ paintHex: sw.hex })}
                          style={{ backgroundColor: sw.hex }}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            activeCustom.paintHex.toLowerCase() === sw.hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-slate-700'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={activeCustom.paintHex}
                        onChange={(e) => updateCustom({ paintHex: e.target.value })}
                        className="w-8 h-7 rounded bg-transparent cursor-pointer"
                        title="Custom color picker"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 mb-2">Neon Underglow</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {UNDERGLOW_OPTIONS.map((u) => (
                        <button
                          key={u.label}
                          type="button"
                          onClick={() => updateCustom({ underglowHex: u.hex })}
                          className={`py-1.5 rounded-lg border text-[10px] font-medium cursor-pointer ${
                            activeCustom.underglowHex === u.hex
                              ? 'border-sky-400 bg-sky-500/20 text-white'
                              : 'border-sky-400/15 bg-[#07152b] text-slate-300'
                          }`}
                        >
                          {u.hex ? (
                            <span
                              className="inline-block w-3 h-3 rounded-full"
                              style={{ backgroundColor: u.hex }}
                            />
                          ) : (
                            'Off'
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-[10px] uppercase text-slate-400">
                      <span>Window Tint</span>
                      <span className="font-mono-num text-sky-300">
                        {Math.round(activeCustom.windowTint * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      className="mv-slider"
                      min={0.25}
                      max={0.95}
                      step={0.05}
                      value={activeCustom.windowTint}
                      onChange={(e) => updateCustom({ windowTint: parseFloat(e.target.value) })}
                    />
                  </label>
                </div>
              )}

              {garageTab === 'parts' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 mb-2">Rim Style</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['forged', 'star', 'aero'] as RimStyle[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => updateCustom({ rimStyle: r })}
                          className={`py-2 rounded-lg border text-[11px] font-semibold capitalize cursor-pointer ${
                            activeCustom.rimStyle === r
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-[#07152b] text-slate-300 border-sky-400/20'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400 mb-2">Rear Spoiler</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        { id: 'swan-neck', label: 'Swan-Neck GT' },
                        { id: 'gt-dual', label: 'Dual-Plane Wing' },
                        { id: 'lip', label: 'Carbon Lip' },
                        { id: 'none', label: 'Wingless' },
                      ] as { id: SpoilerStyle; label: string }[]).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateCustom({ spoilerStyle: s.id })}
                          className={`py-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            activeCustom.spoilerStyle === s.id
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-[#07152b] text-slate-300 border-sky-400/20'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {garageTab === 'upgrades' && (
                <div className="space-y-3">
                  {(['engine', 'turbo', 'tires', 'brakes', 'nitro'] as (keyof UpgradeLevels)[]).map((k) => {
                    const lvl = activeCustom.upgrades[k];
                    const maxed = lvl >= 5;
                    const cost = maxed ? 0 : UPGRADE_COST_PER_LEVEL[lvl];
                    return (
                      <div key={k} className="bg-[#07152b] border border-sky-400/20 rounded-xl p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold capitalize text-white">{k}</span>
                          <span className="font-mono-num text-[10px] text-sky-300">Lv {lvl} / 5</span>
                        </div>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <div
                              key={n}
                              className={`h-1.5 flex-1 rounded-full ${
                                n <= lvl ? 'bg-sky-400' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          disabled={maxed}
                          onClick={() => handleUpgrade(k)}
                          className={`w-full py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                            maxed
                              ? 'bg-slate-800 text-slate-500 cursor-default'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200'
                          }`}
                        >
                          {maxed ? 'MAX LEVEL' : `Upgrade · $${cost.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Live Stat Bars */}
              <div className="pt-3 border-t border-sky-400/20 space-y-2">
                {([
                  { label: 'Top Speed', val: effectiveStats.bars.topSpeed, color: 'bg-sky-400' },
                  { label: 'Acceleration', val: effectiveStats.bars.acceleration, color: 'bg-emerald-400' },
                  { label: 'Handling', val: effectiveStats.bars.handling, color: 'bg-indigo-400' },
                  { label: 'Drift', val: effectiveStats.bars.drift, color: 'bg-amber-400' },
                ]).map((st) => (
                  <div key={st.label} className="space-y-0.5">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">{st.label}</span>
                      <span className="font-mono-num text-white font-semibold">{st.val}</span>
                    </div>
                    <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div className={`h-full ${st.color}`} style={{ width: `${st.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Bottom Action Bar */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-display font-bold text-sm shadow-[0_0_24px_rgba(14,165,233,0.45)] cursor-pointer"
            >
              Test Drive / Exit to City
            </button>
          </div>
        </>
      )}
    </div>
  );
};
