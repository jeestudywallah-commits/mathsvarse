import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Camera,
  Car,
  Flame,
  Paintbrush,
  RotateCcw,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';

// ============================================================================
// Single-file, zero-API-key 3D Driving & Car Garage Game (Three.js + Tailwind)
// ============================================================================

type Mode = 'garage' | 'map';
type CamMode = 'chase' | 'hood' | 'topdown';
type CarId = 'coupe' | 'muscle' | 'jdm' | 'hypercar';
type PaintFinish = 'gloss' | 'matte' | 'metallic';
type SpoilerStyle = 'none' | 'lip' | 'gt' | 'swan';
type DistrictId = 'delhi' | 'tokyo' | 'dubai';
type UpgradeKey = 'engine' | 'turbo' | 'tires' | 'nitro';

interface CarSpec {
  id: CarId;
  name: string;
  label: string;
  bodyW: number;
  bodyH: number;
  bodyL: number;
  cabW: number;
  cabH: number;
  cabL: number;
  cabZ: number;
  wheelR: number;
  wheelW: number;
  baseSpeed: number; // km/h
  baseAccel: number;
  baseGrip: number;
  defaultColor: string;
  defaultSpoiler: SpoilerStyle;
  hoodSlope: number;
}

const CARS: CarSpec[] = [
  {
    id: 'coupe',
    name: 'Apex GT Coupe',
    label: 'Sports Coupe',
    bodyW: 1.96,
    bodyH: 0.54,
    bodyL: 4.35,
    cabW: 1.56,
    cabH: 0.48,
    cabL: 1.95,
    cabZ: -0.25,
    wheelR: 0.34,
    wheelW: 0.28,
    baseSpeed: 235,
    baseAccel: 22,
    baseGrip: 7.4,
    defaultColor: '#e11d48',
    defaultSpoiler: 'lip',
    hoodSlope: 0.08,
  },
  {
    id: 'muscle',
    name: 'Ironhawk V8',
    label: 'Muscle Car',
    bodyW: 2.04,
    bodyH: 0.62,
    bodyL: 4.65,
    cabW: 1.62,
    cabH: 0.5,
    cabL: 2.05,
    cabZ: -0.32,
    wheelR: 0.36,
    wheelW: 0.32,
    baseSpeed: 245,
    baseAccel: 25,
    baseGrip: 6.1,
    defaultColor: '#f59e0b',
    defaultSpoiler: 'lip',
    hoodSlope: 0.03,
  },
  {
    id: 'jdm',
    name: 'Kuro S15 Drift',
    label: 'Drift JDM',
    bodyW: 1.94,
    bodyH: 0.5,
    bodyL: 4.42,
    cabW: 1.5,
    cabH: 0.46,
    cabL: 1.9,
    cabZ: -0.2,
    wheelR: 0.33,
    wheelW: 0.29,
    baseSpeed: 240,
    baseAccel: 24,
    baseGrip: 6.5,
    defaultColor: '#06b6d4',
    defaultSpoiler: 'gt',
    hoodSlope: 0.09,
  },
  {
    id: 'hypercar',
    name: 'Valkyrie V10',
    label: 'Hypercar',
    bodyW: 2.1,
    bodyH: 0.44,
    bodyL: 4.55,
    cabW: 1.48,
    cabH: 0.4,
    cabL: 1.85,
    cabZ: -0.1,
    wheelR: 0.35,
    wheelW: 0.34,
    baseSpeed: 310,
    baseAccel: 32,
    baseGrip: 9.0,
    defaultColor: '#3b82f6',
    defaultSpoiler: 'swan',
    hoodSlope: 0.12,
  },
];

const PAINT_COLORS = [
  '#e11d48',
  '#3b82f6',
  '#06b6d4',
  '#f59e0b',
  '#10b981',
  '#a855f7',
  '#f8fafc',
  '#1e293b',
];

const UNDERGLOW_COLORS: { label: string; hex: string | null }[] = [
  { label: 'Off', hex: null },
  { label: 'Cyan', hex: '#00e5ff' },
  { label: 'Green', hex: '#22c55e' },
  { label: 'Pink', hex: '#ec4899' },
  { label: 'Amber', hex: '#f59e0b' },
  { label: 'Violet', hex: '#8b5cf6' },
];

const DISTRICTS: {
  id: DistrictId;
  name: string;
  sky: number;
  fog: number;
  fogDensity: number;
  keyColor: number;
  keyInt: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  buildingBase: number;
  accentHex: number;
}[] = [
  {
    id: 'tokyo',
    name: 'Tokyo Night',
    sky: 0x060b18,
    fog: 0x060b18,
    fogDensity: 0.004,
    keyColor: 0x93c5fd,
    keyInt: 0.85,
    hemiSky: 0x38bdf8,
    hemiGround: 0x0f172a,
    hemiInt: 0.65,
    buildingBase: 0x162033,
    accentHex: 0x00e5ff,
  },
  {
    id: 'delhi',
    name: 'New Delhi Grid',
    sky: 0xe6b98a,
    fog: 0xdfb182,
    fogDensity: 0.0024,
    keyColor: 0xfff0d1,
    keyInt: 2.3,
    hemiSky: 0xfde68a,
    hemiGround: 0x475569,
    hemiInt: 1.05,
    buildingBase: 0x9a7b5c,
    accentHex: 0xf97316,
  },
  {
    id: 'dubai',
    name: 'Dubai Marina',
    sky: 0x5c8ab8,
    fog: 0x76a2cc,
    fogDensity: 0.0022,
    keyColor: 0xfff6e5,
    keyInt: 2.2,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x334155,
    hemiInt: 1.1,
    buildingBase: 0x48627a,
    accentHex: 0xfbbf24,
  },
];

const UPGRADE_COST = 750;
const WORLD_SIZE = 600;
const WORLD_HALF = WORLD_SIZE / 2; // 300
const ROAD_COORDS = [-200, -100, 0, 100, 200];
const ROAD_WIDTH = 22;

interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface ProceduralCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  frontPivots: THREE.Group[];
  paintMat: THREE.MeshStandardMaterial;
  underglowLight: THREE.PointLight;
  underglowPlane: THREE.Mesh;
  spoilerGroup: THREE.Group;
  brakeMats: THREE.MeshStandardMaterial[];
  setStyle: (
    spec: CarSpec,
    color: string,
    finish: PaintFinish,
    spoiler: SpoilerStyle,
    underglow: string | null
  ) => void;
  setWheels: (spin: number, steer: number) => void;
  setBraking: (on: boolean) => void;
  dispose: () => void;
}

function createProceduralCar(): ProceduralCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    metalness: 0.65,
    roughness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1526,
    metalness: 0.85,
    roughness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.4,
    roughness: 0.6,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x12151c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
  });
  const brakeMats = [
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.8 }),
  ];

  // Dynamic meshes rebuilt on car switch
  const chassisMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 4.4), paintMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  const splitterMesh = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.1, 4.52), trimMat);
  splitterMesh.castShadow = true;
  bodyGroup.add(splitterMesh);

  const cabinMesh = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 1.95), glassMat);
  cabinMesh.castShadow = true;
  bodyGroup.add(cabinMesh);

  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 1.45), paintMat);
  roofMesh.castShadow = true;
  bodyGroup.add(roofMesh);

  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), headMat);
  const headR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), headMat);
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.08), brakeMats[0]);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.08), brakeMats[1]);
  bodyGroup.add(headL, headR, tailL, tailR);

  // Spoiler container
  const spoilerGroup = new THREE.Group();
  bodyGroup.add(spoilerGroup);

  // Underglow
  const underglowMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.8), underglowMat);
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.y = 0.05;
  root.add(underglowPlane);

  const underglowLight = new THREE.PointLight(0x00e5ff, 0, 7.5, 1.6);
  underglowLight.position.set(0, 0.25, 0);
  root.add(underglowLight);

  // 4 Wheels (front left/right have steering pivots)
  const wheels: THREE.Group[] = [];
  const frontPivots: THREE.Group[] = [];
  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.295, 10);
  rimGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(tire, rim);
    pivot.add(wheel);
    root.add(pivot);
    wheels.push(wheel);
    if (i < 2) frontPivots.push(pivot);
  }

  const clearSpoiler = () => {
    while (spoilerGroup.children.length > 0) {
      const ch = spoilerGroup.children.pop()!;
      if (ch instanceof THREE.Mesh) ch.geometry.dispose();
    }
  };

  const setStyle: ProceduralCarRig['setStyle'] = (spec, color, finish, spoiler, underglow) => {
    paintMat.color.set(color);
    if (finish === 'gloss') {
      paintMat.metalness = 0.2;
      paintMat.roughness = 0.14;
    } else if (finish === 'matte') {
      paintMat.metalness = 0.08;
      paintMat.roughness = 0.82;
    } else {
      paintMat.metalness = 0.82;
      paintMat.roughness = 0.22;
    }

    const baseY = spec.wheelR + spec.bodyH * 0.5 - 0.04;
    chassisMesh.scale.set(spec.bodyW / 2, spec.bodyH / 0.5, spec.bodyL / 4.4);
    chassisMesh.position.set(0, baseY, 0);

    splitterMesh.scale.set(spec.bodyW / 2, 1, spec.bodyL / 4.4);
    splitterMesh.position.set(0, spec.wheelR - 0.04, 0);

    const cabY = baseY + spec.bodyH * 0.5 + spec.cabH * 0.42;
    cabinMesh.scale.set(spec.cabW / 1.56, spec.cabH / 0.48, spec.cabL / 1.95);
    cabinMesh.position.set(0, cabY, spec.cabZ);

    roofMesh.scale.set(spec.cabW / 1.56, 1, spec.cabL / 1.95);
    roofMesh.position.set(0, cabY + spec.cabH * 0.46, spec.cabZ);

    // Lights (+Z is front of car in this local rig!)
    const fz = spec.bodyL / 2 + 0.01;
    const rz = -spec.bodyL / 2 - 0.01;
    headL.position.set(-spec.bodyW * 0.32, baseY + 0.04, fz);
    headR.position.set(spec.bodyW * 0.32, baseY + 0.04, fz);
    tailL.position.set(-spec.bodyW * 0.31, baseY + 0.08, rz);
    tailR.position.set(spec.bodyW * 0.31, baseY + 0.08, rz);

    // Spoiler
    clearSpoiler();
    const deckY = baseY + spec.bodyH * 0.5;
    const rearZ = -spec.bodyL * 0.44;
    if (spoiler === 'lip') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW * 0.86, 0.09, 0.24), paintMat);
      lip.position.set(0, deckY + 0.04, rearZ - 0.05);
      lip.rotation.x = 0.22;
      spoilerGroup.add(lip);
    } else if (spoiler === 'gt' || spoiler === 'swan') {
      const wingH = spoiler === 'swan' ? 0.5 : 0.34;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(spec.bodyW * 1.02, 0.06, 0.36), trimMat);
      blade.position.set(0, deckY + wingH, rearZ);
      blade.rotation.x = 0.14;
      spoilerGroup.add(blade);
      for (const sx of [-spec.bodyW * 0.26, spec.bodyW * 0.26]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, wingH, 0.16), trimMat);
        strut.position.set(sx, deckY + wingH * 0.5, rearZ + (spoiler === 'swan' ? 0.08 : 0));
        spoilerGroup.add(strut);
      }
      for (const ex of [-spec.bodyW * 0.51, spec.bodyW * 0.51]) {
        const end = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.4), paintMat);
        end.position.set(ex, deckY + wingH, rearZ);
        spoilerGroup.add(end);
      }
    }

    // Underglow
    if (underglow) {
      underglowMat.color.set(underglow);
      underglowMat.opacity = 0.42;
      underglowLight.color.set(underglow);
      underglowLight.intensity = 3.2;
    } else {
      underglowMat.opacity = 0;
      underglowLight.intensity = 0;
    }

    // Wheel placement
    const wx = spec.bodyW * 0.5 - 0.06;
    const wzF = spec.bodyL * 0.31;
    const wzR = -spec.bodyL * 0.31;
    const wheelCoords: [number, number][] = [
      [-wx, wzF],
      [wx, wzF],
      [-wx, wzR],
      [wx, wzR],
    ];
    const wScaleR = spec.wheelR / 0.34;
    const wScaleW = spec.wheelW / 0.28;
    wheels.forEach((w, i) => {
      const parent = w.parent!;
      parent.position.set(wheelCoords[i][0], spec.wheelR, wheelCoords[i][1]);
      w.scale.set(wScaleW, wScaleR, wScaleR);
    });
  };

  const setWheels = (spin: number, steer: number) => {
    wheels.forEach((w) => {
      w.rotation.x = spin;
    });
    frontPivots.forEach((p) => {
      p.rotation.y = steer;
    });
  };

  const setBraking = (on: boolean) => {
    brakeMats.forEach((m) => {
      m.emissiveIntensity = on ? 2.8 : 0.85;
    });
  };

  const dispose = () => {
    clearSpoiler();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    paintMat.dispose();
    glassMat.dispose();
    trimMat.dispose();
    tireMat.dispose();
    rimMat.dispose();
    headMat.dispose();
    brakeMats.forEach((m) => m.dispose());
    underglowMat.dispose();
  };

  return {
    root,
    bodyGroup,
    wheels,
    frontPivots,
    paintMat,
    underglowLight,
    underglowPlane,
    spoilerGroup,
    brakeMats,
    setStyle,
    setWheels,
    setBraking,
    dispose,
  };
}

class SimpleEngineAudio {
  private ctx: AudioContext | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private muted = false;
  private ready = false;

  unlock() {
    if (this.ready) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 55;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 110;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      this.ctx = ctx;
      this.osc1 = osc1;
      this.osc2 = osc2;
      this.gain = gain;
      this.ready = true;
    } catch {
      // Ignore audio failures
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(m ? 0 : 0.04, this.ctx.currentTime, 0.08);
    }
  }

  update(speedKmh: number, throttle: boolean, active: boolean) {
    if (!this.ready || !this.ctx || !this.osc1 || !this.osc2 || !this.gain) return;
    if (!active || this.muted) {
      this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }
    const base = 48 + speedKmh * 1.05 + (throttle ? 18 : 0);
    this.osc1.frequency.setTargetAtTime(base, this.ctx.currentTime, 0.05);
    this.osc2.frequency.setTargetAtTime(base * 1.98, this.ctx.currentTime, 0.05);
    this.gain.gain.setTargetAtTime(throttle ? 0.06 : 0.028, this.ctx.currentTime, 0.08);
  }

  dispose() {
    try {
      this.osc1?.stop();
      this.osc2?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore
    }
  }
}

export const DriveGarageGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<SimpleEngineAudio | null>(null);

  const [mode, setMode] = useState<Mode>('garage');
  const [carId, setCarId] = useState<CarId>('jdm');
  const [paint, setPaint] = useState<string>('#06b6d4');
  const [finish, setFinish] = useState<PaintFinish>('metallic');
  const [spoiler, setSpoiler] = useState<SpoilerStyle>('gt');
  const [underglow, setUnderglow] = useState<string | null>('#00e5ff');
  const [districtId, setDistrictId] = useState<DistrictId>('tokyo');
  const [camMode, setCamMode] = useState<CamMode>('chase');
  const [muted, setMuted] = useState(false);
  const [cash, setCash] = useState(5000);
  const [upgrades, setUpgrades] = useState<Record<UpgradeKey, number>>({
    engine: 1,
    turbo: 1,
    tires: 1,
    nitro: 1,
  });
  const [toast, setToast] = useState<string | null>(null);
  const [hud, setHud] = useState({
    speedKmh: 0,
    nitro: 100,
    driftScore: 0,
    checkpoints: 0,
  });

  const modeRef = useRef(mode);
  const camModeRef = useRef(camMode);
  const districtRef = useRef(districtId);
  const upgradesRef = useRef(upgrades);
  const carSpecRef = useRef<CarSpec>(CARS[2]);
  const styleRef = useRef({ paint, finish, spoiler, underglow });
  const touchRef = useRef({ up: false, down: false, left: false, right: false, brake: false, nitro: false });
  const applyStyleRef = useRef<(() => void) | null>(null);
  const applyDistrictRef = useRef<((id: DistrictId) => void) | null>(null);
  const resetCarRef = useRef<(() => void) | null>(null);

  const activeSpec = useMemo(() => CARS.find((c) => c.id === carId) ?? CARS[0], [carId]);
  const activeDistrict = useMemo(
    () => DISTRICTS.find((d) => d.id === districtId) ?? DISTRICTS[0],
    [districtId]
  );

  modeRef.current = mode;
  camModeRef.current = camMode;
  districtRef.current = districtId;
  upgradesRef.current = upgrades;
  carSpecRef.current = activeSpec;
  styleRef.current = { paint, finish, spoiler, underglow };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  const handleSelectCar = (spec: CarSpec) => {
    setCarId(spec.id);
    setPaint(spec.defaultColor);
    setSpoiler(spec.defaultSpoiler);
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    if (upgrades[key] >= 5) return;
    if (cash < UPGRADE_COST) {
      showToast(`Need $${UPGRADE_COST} to upgrade ${key}`);
      return;
    }
    setCash((c) => c - UPGRADE_COST);
    setUpgrades((u) => ({ ...u, [key]: u[key] + 1 }));
    showToast(`${key.toUpperCase()} upgraded to Lv ${upgrades[key] + 1}`);
  };

  useEffect(() => {
    applyStyleRef.current?.();
  }, [carId, paint, finish, spoiler, underglow]);

  useEffect(() => {
    applyDistrictRef.current?.(districtId);
  }, [districtId]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'c' || e.key === 'C') {
        const order: CamMode[] = ['chase', 'hood', 'topdown'];
        setCamMode((cur) => order[(order.indexOf(cur) + 1) % order.length]);
      } else if (e.key === 'r' || e.key === 'R') {
        resetCarRef.current?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new SimpleEngineAudio();
    audioRef.current = audio;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(
      52,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      900
    );
    camera.position.set(5.4, 2.5, 5.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 3.6;
    controls.maxDistance = 12;
    controls.target.set(0, 0.85, 0);

    // -----------------------------------------------------------------------
    // GARAGE SCENE (Dark studio showroom + turntable + spotlight)
    // -----------------------------------------------------------------------
    const garageScene = new THREE.Scene();
    garageScene.background = new THREE.Color(0x070d18);
    garageScene.fog = new THREE.FogExp2(0x070d18, 0.04);

    const spot = new THREE.SpotLight(0xe0f2fe, 55, 30, Math.PI / 4.2, 0.45, 1.2);
    spot.position.set(0, 9.5, 0);
    spot.castShadow = true;
    garageScene.add(spot);

    const gKey = new THREE.DirectionalLight(0x93c5fd, 1.6);
    gKey.position.set(6, 5, 6);
    garageScene.add(gKey);
    const gFill = new THREE.DirectionalLight(0xfda4af, 0.65);
    gFill.position.set(-6, 3, -5);
    garageScene.add(gFill);
    garageScene.add(new THREE.HemisphereLight(0x475569, 0x0b1120, 0.9));

    const studioFloor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x0d1526, roughness: 0.22, metalness: 0.68 })
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.receiveShadow = true;
    garageScene.add(studioFloor);

    const turntable = new THREE.Group();
    const ttDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.14, 64),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.78 })
    );
    ttDisk.position.y = 0.07;
    ttDisk.receiveShadow = true;
    turntable.add(ttDisk);
    const ttRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.44, 0.04, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ttRing.rotation.x = Math.PI / 2;
    ttRing.position.y = 0.14;
    turntable.add(ttRing);
    garageScene.add(turntable);

    const garageCar = createProceduralCar();
    garageCar.root.position.y = 0.14;
    turntable.add(garageCar.root);

    // -----------------------------------------------------------------------
    // CITY MAP SCENE (600x600 grid + buildings + intersections + checkpoint)
    // -----------------------------------------------------------------------
    const mapScene = new THREE.Scene();
    const mapKey = new THREE.DirectionalLight(0x93c5fd, 1.4);
    mapKey.position.set(140, 200, 100);
    mapKey.castShadow = true;
    mapKey.shadow.mapSize.set(1024, 1024);
    mapKey.shadow.camera.left = -220;
    mapKey.shadow.camera.right = 220;
    mapKey.shadow.camera.top = 220;
    mapKey.shadow.camera.bottom = -220;
    mapScene.add(mapKey);

    const mapHemi = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.8);
    mapScene.add(mapHemi);

    // Ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE + 80, WORLD_SIZE + 80),
      new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    mapScene.add(ground);

    // Roads + dashed lane lines + sidewalks
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x222936, roughness: 0.84, metalness: 0.06 });
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });

    for (const coord of ROAD_COORDS) {
      // North-South avenue
      const ns = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, WORLD_SIZE), roadMat);
      ns.rotation.x = -Math.PI / 2;
      ns.position.set(coord, 0.01, 0);
      ns.receiveShadow = true;
      mapScene.add(ns);

      // East-West avenue
      const ew = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH), roadMat);
      ew.rotation.x = -Math.PI / 2;
      ew.position.set(0, 0.015, coord);
      ew.receiveShadow = true;
      mapScene.add(ew);

      // Dashed yellow centerlines
      for (let d = -WORLD_HALF + 14; d < WORLD_HALF - 10; d += 18) {
        const dashNS = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 7.5), laneMat);
        dashNS.rotation.x = -Math.PI / 2;
        dashNS.position.set(coord, 0.03, d);
        mapScene.add(dashNS);

        const dashEW = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.45), laneMat);
        dashEW.rotation.x = -Math.PI / 2;
        dashEW.position.set(d, 0.03, coord);
        mapScene.add(dashEW);
      }

      // Raised sidewalk strips
      for (const side of [-1, 1]) {
        const swNS = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, WORLD_SIZE), walkMat);
        swNS.position.set(coord + side * (ROAD_WIDTH / 2 + 1.2), 0.08, 0);
        mapScene.add(swNS);
      }
    }

    // Buildings & AABB colliders between avenues
    const colliders: AABB[] = [];
    const buildingMat = new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.55, metalness: 0.25 });
    const accentMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });

    let seed = 101;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const blockCenters = [-250, -150, -50, 50, 150, 250];
    for (const bx of blockCenters) {
      for (const bz of blockCenters) {
        if (Math.abs(bx) === 50 && Math.abs(bz) === 50) continue; // open central plaza
        const subOffsets = [
          [-18, -18],
          [18, -18],
          [-18, 18],
          [18, 18],
        ];
        for (const [ox, oz] of subOffsets) {
          const w = 18 + rand() * 14;
          const d = 18 + rand() * 14;
          const h = 16 + rand() * 58;
          const cx = bx + ox;
          const cz = bz + oz;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingMat);
          mesh.position.set(cx, h / 2, cz);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mapScene.add(mesh);

          // Glowing roof trim accent
          const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3), accentMat);
          strip.position.set(cx, h - 0.8, cz);
          mapScene.add(strip);

          colliders.push({
            minX: cx - w / 2,
            maxX: cx + w / 2,
            minZ: cz - d / 2,
            maxZ: cz + d / 2,
          });
        }
      }
    }

    // Garage Beacon Marker at center (0, 0)
    const garageMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.25, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );
    garageMarker.position.set(0, 0.12, 0);
    mapScene.add(garageMarker);

    // Active Glowing Green Checkpoint Marker
    const intersections: { x: number; z: number }[] = [];
    for (const ix of ROAD_COORDS) {
      for (const iz of ROAD_COORDS) {
        if (ix === 0 && iz === 0) continue;
        intersections.push({ x: ix, z: iz });
      }
    }
    let cpIdx = 4;
    let cpPos = intersections[cpIdx];
    const cpGroup = new THREE.Group();
    const cpRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.5, 0.25, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    cpRing.rotation.x = Math.PI / 2;
    cpRing.position.y = 0.6;
    const cpBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.2, 18, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    cpBeam.position.y = 9;
    cpGroup.add(cpRing, cpBeam);
    cpGroup.position.set(cpPos.x, 0, cpPos.z);
    mapScene.add(cpGroup);

    const mapCar = createProceduralCar();
    mapScene.add(mapCar.root);

    const applyStyle = () => {
      const s = carSpecRef.current;
      const st = styleRef.current;
      garageCar.setStyle(s, st.paint, st.finish, st.spoiler, st.underglow);
      mapCar.setStyle(s, st.paint, st.finish, st.spoiler, st.underglow);
    };
    applyStyleRef.current = applyStyle;
    applyStyle();

    const applyDistrict = (id: DistrictId) => {
      const d = DISTRICTS.find((x) => x.id === id) ?? DISTRICTS[0];
      mapScene.background = new THREE.Color(d.sky);
      mapScene.fog = new THREE.FogExp2(d.fog, d.fogDensity);
      mapKey.color.setHex(d.keyColor);
      mapKey.intensity = d.keyInt;
      mapHemi.color.setHex(d.hemiSky);
      mapHemi.groundColor.setHex(d.hemiGround);
      mapHemi.intensity = d.hemiInt;
      buildingMat.color.setHex(d.buildingBase);
      accentMat.color.setHex(d.accentHex);
    };
    applyDistrictRef.current = applyDistrict;
    applyDistrict(districtRef.current);

    // Physics State
    let carX = 0;
    let carZ = -35;
    let heading = 0; // +Z forward
    let vx = 0;
    let vz = 0;
    let wheelSpin = 0;
    let smoothSteer = 0;
    let nitro = 100;
    let driftScore = 0;
    let driftBankTimer = 0;
    let checkpointsHit = 0;

    const resetCar = () => {
      carX = 0;
      carZ = -35;
      heading = 0;
      vx = 0;
      vz = 0;
      nitro = 100;
      driftScore = 0;
    };
    resetCarRef.current = resetCar;

    const keys = { up: false, down: false, left: false, right: false, brake: false, nitro: false };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      audio.unlock();
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { keys.up = true; e.preventDefault(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { keys.down = true; e.preventDefault(); }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.left = true; e.preventDefault(); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.right = true; e.preventDefault(); }
      if (e.code === 'Space') { keys.brake = true; e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.nitro = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'Space') keys.brake = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.nitro = false;
    };
    const clearKeys = () => {
      keys.up = keys.down = keys.left = keys.right = keys.brake = keys.nitro = false;
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const drawMinimap = () => {
      const cv = minimapRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const S = cv.width;
      ctx.fillStyle = '#071121';
      ctx.fillRect(0, 0, S, S);
      const toM = (v: number) => ((v + WORLD_HALF) / WORLD_SIZE) * S;

      // Roads
      ctx.fillStyle = '#1f2c40';
      const rw = (ROAD_WIDTH / WORLD_SIZE) * S;
      for (const rc of ROAD_COORDS) {
        const p = toM(rc);
        ctx.fillRect(p - rw / 2, 0, rw, S);
        ctx.fillRect(0, p - rw / 2, S, rw);
      }

      // Garage marker
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(toM(0), toM(0), 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Active green checkpoint
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(toM(cpPos.x), toM(cpPos.z), 5, 0, Math.PI * 2);
      ctx.fill();

      // Player heading arrow
      ctx.save();
      ctx.translate(toM(carX), toM(carZ));
      ctx.rotate(-heading);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(4, -4);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const camDesired = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    let lastTime = performance.now();
    let lastHud = 0;
    let raf = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (modeRef.current === 'garage') {
        turntable.rotation.y += dt * 0.38;
        controls.enabled = true;
        controls.target.set(0, 0.85, 0);
        controls.update();
        audio.update(0, false, false);
        renderer.render(garageScene, camera);
      } else {
        controls.enabled = false;
        const spec = carSpecRef.current;
        const upg = upgradesRef.current;
        const maxSpeedMs = ((spec.baseSpeed + (upg.engine - 1) * 16 + (upg.turbo - 1) * 12) / 3.6);
        const accel = spec.baseAccel + (upg.engine - 1) * 2.6 + (upg.turbo - 1) * 3.0;
        const grip = spec.baseGrip + (upg.tires - 1) * 0.55;
        const nitroDrain = 32 - (upg.nitro - 1) * 4;

        const gas = keys.up || touchRef.current.up;
        const brk = keys.down || touchRef.current.down;
        const steerL = keys.left || touchRef.current.left;
        const steerR = keys.right || touchRef.current.right;
        const handbrake = keys.brake || touchRef.current.brake;
        const wantNitro = (keys.nitro || touchRef.current.nitro) && nitro > 2 && gas;

        const steerTarget = (steerL ? 1 : 0) - (steerR ? 1 : 0);
        smoothSteer = THREE.MathUtils.damp(smoothSteer, steerTarget, 10, dt);

        if (wantNitro) nitro = Math.max(0, nitro - nitroDrain * dt);
        else nitro = Math.min(100, nitro + 10 * dt);

        const fwdX = Math.sin(heading);
        const fwdZ = Math.cos(heading);
        const rightX = Math.cos(heading);
        const rightZ = -Math.sin(heading);

        let vFwd = vx * fwdX + vz * fwdZ;
        let vLat = vx * rightX + vz * rightZ;

        if (gas) vFwd += accel * (wantNitro ? 1.55 : 1) * dt;
        if (brk) vFwd -= (vFwd > 0.5 ? 36 : 16) * dt;
        if (handbrake) vFwd *= Math.max(0, 1 - 1.3 * dt);

        const topLimit = maxSpeedMs * (wantNitro ? 1.28 : 1);
        vFwd = THREE.MathUtils.clamp(vFwd * Math.max(0, 1 - 0.35 * dt), -14, topLimit);

        const speedAbs = Math.abs(vFwd);
        const steerFactor = Math.min(1, speedAbs / 6);
        heading += smoothSteer * 2.55 * steerFactor * (handbrake ? 1.45 : 1) * (vFwd >= -0.2 ? 1 : -1) * dt;

        const activeGrip = handbrake ? 1.7 : grip;
        vLat *= Math.max(0, 1 - activeGrip * dt);

        const nFx = Math.sin(heading);
        const nFz = Math.cos(heading);
        const nRx = Math.cos(heading);
        const nRz = -Math.sin(heading);
        vx = nFx * vFwd + nRx * vLat;
        vz = nFz * vFwd + nRz * vLat;

        carX = THREE.MathUtils.clamp(carX + vx * dt, -WORLD_HALF + 4, WORLD_HALF - 4);
        carZ = THREE.MathUtils.clamp(carZ + vz * dt, -WORLD_HALF + 4, WORLD_HALF - 4);

        // Building collisions
        const rad = 1.65;
        for (const b of colliders) {
          const cx = THREE.MathUtils.clamp(carX, b.minX, b.maxX);
          const cz = THREE.MathUtils.clamp(carZ, b.minZ, b.maxZ);
          const dx = carX - cx;
          const dz = carZ - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < rad * rad) {
            const d = Math.sqrt(d2) || 0.001;
            const nx = dx / d;
            const nz = dz / d;
            carX += nx * (rad - d);
            carZ += nz * (rad - d);
            const dot = vx * nx + vz * nz;
            if (dot < 0) {
              vx -= 1.4 * dot * nx;
              vz -= 1.4 * dot * nz;
            }
          }
        }

        // Drift score & cash reward
        const isDrifting = speedAbs > 8 && (handbrake || Math.abs(vLat) > 4.5);
        if (isDrifting) {
          driftScore += Math.round(speedAbs * 3.5 * dt);
          driftBankTimer = 1.4;
        } else if (driftBankTimer > 0) {
          driftBankTimer -= dt;
          if (driftBankTimer <= 0 && driftScore > 0) {
            const reward = Math.max(20, Math.round(driftScore * 0.5));
            driftScore = 0;
            setCash((c) => c + reward);
            showToast(`Drift Banked! +$${reward}`);
          }
        }

        // Checkpoint check (+$250 and move to new intersection)
        cpRing.rotation.z += dt * 1.4;
        if (Math.hypot(carX - cpPos.x, carZ - cpPos.z) < 6.5) {
          checkpointsHit += 1;
          cpIdx = (cpIdx + 5 + Math.floor(Math.random() * 7)) % intersections.length;
          cpPos = intersections[cpIdx];
          cpGroup.position.set(cpPos.x, 0, cpPos.z);
          setCash((c) => c + 250);
          showToast('Checkpoint Cleared! +$250');
        }

        mapCar.root.position.set(carX, 0.03, carZ);
        mapCar.root.rotation.y = heading;
        wheelSpin += (vFwd / spec.wheelR) * dt;
        mapCar.setWheels(wheelSpin, smoothSteer * 0.36);
        mapCar.setBraking(brk && vFwd > 0.5 || handbrake);

        // Camera Modes: Chase, Hood, Top-Down
        if (camModeRef.current === 'hood') {
          camera.position.set(carX + nFx * 1.0, 1.35, carZ + nFz * 1.0);
          camera.lookAt(carX + nFx * 25, 1.0, carZ + nFz * 25);
        } else if (camModeRef.current === 'topdown') {
          camera.position.set(carX, 62, carZ - 12);
          camera.lookAt(carX, 0, carZ);
        } else {
          camDesired.set(carX - nFx * 9.5, 3.6, carZ - nFz * 9.5);
          camLook.set(carX + nFx * 8, 1.0, carZ + nFz * 8);
          camera.position.lerp(camDesired, Math.min(1, dt * 7));
          camera.lookAt(camLook);
        }

        const speedKmh = Math.round(speedAbs * 3.6);
        audio.update(speedKmh, gas, true);

        if (now - lastHud > 80) {
          lastHud = now;
          setHud({ speedKmh, nitro: Math.round(nitro), driftScore, checkpoints: checkpointsHit });
          drawMinimap();
        }
        renderer.render(mapScene, camera);
      }

      raf = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      garageCar.dispose();
      mapCar.dispose();
      audio.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [showToast]);

  const setTouch = (k: keyof typeof touchRef.current, v: boolean) => {
    touchRef.current[k] = v;
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070d18] text-white select-none">
      <div
        ref={mountRef}
        onPointerDown={() => audioRef.current?.unlock()}
        className="w-full h-full"
      />

      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs shadow-lg pointer-events-none">
          {toast}
        </div>
      )}

      {/* =================================================================== */}
      {/* CAR GARAGE MODE (Start Screen)                                      */}
      {/* =================================================================== */}
      {mode === 'garage' && (
        <>
          <div className="absolute top-4 left-4 z-20 flex items-center gap-3 bg-slate-950/80 backdrop-blur-md border border-sky-400/25 rounded-xl px-4 py-2">
            <Car className="w-4 h-4 text-sky-400" />
            <div>
              <div className="text-sm font-bold leading-tight">{activeSpec.name}</div>
              <div className="text-[10px] uppercase tracking-wider text-sky-300">{activeSpec.label}</div>
            </div>
            <div className="h-6 w-px bg-white/10 mx-1" />
            <div className="text-emerald-300 font-mono text-sm font-bold">${cash.toLocaleString()}</div>
          </div>

          {/* Right Customization & Upgrade Panel */}
          <div className="absolute top-4 right-4 bottom-4 w-72 z-20 bg-slate-950/85 backdrop-blur-md border border-sky-400/25 rounded-2xl p-4 flex flex-col gap-3 overflow-y-auto">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1.5">
                Select Vehicle
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CARS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCar(c)}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer text-left ${
                      carId === c.id
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-slate-900/90 text-slate-200 border-white/10 hover:border-sky-400/40'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1.5">
                <Paintbrush className="w-3 h-3" /> Paint & Finish
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {PAINT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setPaint(hex)}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      paint === hex ? 'border-white scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['gloss', 'matte', 'metallic'] as PaintFinish[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFinish(f)}
                    className={`py-1 rounded text-[10px] capitalize font-semibold cursor-pointer ${
                      finish === f ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1.5">
                Spoiler Style
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['none', 'lip', 'gt', 'swan'] as SpoilerStyle[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpoiler(s)}
                    className={`py-1 rounded text-[10px] uppercase font-semibold cursor-pointer ${
                      spoiler === s ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1.5">
                Neon Underglow
              </div>
              <div className="grid grid-cols-3 gap-1">
                {UNDERGLOW_COLORS.map((u) => (
                  <button
                    key={u.label}
                    type="button"
                    onClick={() => setUnderglow(u.hex)}
                    className={`py-1 rounded text-[10px] font-semibold cursor-pointer ${
                      underglow === u.hex ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-300 mb-1.5">
                <Wrench className="w-3 h-3" /> Performance Upgrades
              </div>
              <div className="space-y-1.5">
                {(['engine', 'turbo', 'tires', 'nitro'] as UpgradeKey[]).map((key) => {
                  const lv = upgrades[key];
                  return (
                    <div key={key} className="flex items-center justify-between bg-slate-900/90 px-2.5 py-1.5 rounded-lg border border-white/10">
                      <div>
                        <div className="text-[11px] font-semibold capitalize">{key} Lv.{lv}</div>
                        <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-sky-400" style={{ width: `${lv * 20}%` }} />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={lv >= 5}
                        onClick={() => handleBuyUpgrade(key)}
                        className="px-2 py-1 rounded text-[10px] font-bold bg-emerald-500 text-slate-950 disabled:opacity-40 cursor-pointer"
                      >
                        {lv >= 5 ? 'MAX' : `$${UPGRADE_COST}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                audioRef.current?.unlock();
                setMode('map');
              }}
              className="mt-auto w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs tracking-wider uppercase shadow-lg cursor-pointer"
            >
              DRIVE ON MAP
            </button>
          </div>
        </>
      )}

      {/* =================================================================== */}
      {/* CITY MAP MODE                                                       */}
      {/* =================================================================== */}
      {mode === 'map' && (
        <>
          {/* Top-Left District Selector & Cash */}
          <div className="absolute top-3 left-3 z-20 flex flex-col gap-2">
            <div className="flex items-center gap-1 bg-slate-950/80 backdrop-blur-md border border-sky-400/25 rounded-lg p-1">
              {DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDistrictId(d.id)}
                  className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                    districtId === d.id ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 bg-slate-950/80 backdrop-blur-md border border-sky-400/25 rounded-xl px-3.5 py-2 text-xs">
              <span className="font-mono font-bold text-emerald-300">${cash.toLocaleString()}</span>
              <span className="text-slate-400">·</span>
              <span className="text-sky-200 font-semibold">CP {hud.checkpoints}</span>
              {hud.driftScore > 0 && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="flex items-center gap-1 text-amber-300 font-bold">
                    <Flame className="w-3 h-3" /> {hud.driftScore}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Top-Right 2D Canvas GPS Minimap */}
          <div className="absolute top-3 right-3 z-20 bg-slate-950/85 backdrop-blur-md border border-sky-400/30 rounded-xl p-1.5">
            <canvas ref={minimapRef} width={144} height={144} className="rounded-lg block" />
            <div className="flex justify-between text-[9px] font-mono px-1 pt-1 text-slate-300">
              <span className="text-sky-300">● Garage</span>
              <span className="text-emerald-400">● +$250</span>
              <span>{activeDistrict.name.split(' ')[0]}</span>
            </div>
          </div>

          {/* Bottom-Left Touch Buttons */}
          <div className="absolute bottom-3 left-3 z-20 flex flex-col gap-1.5">
            <div className="hidden sm:flex gap-2 text-[10px] font-mono text-sky-200 bg-slate-950/75 px-2.5 py-1 rounded-md border border-white/10">
              <span>WASD / Arrows</span>
              <span>Space Drift</span>
              <span>Shift Nitro</span>
              <span>C Cam</span>
            </div>
            <div className="flex gap-1 bg-slate-950/80 p-1 rounded-lg border border-white/10">
              <button onPointerDown={() => setTouch('left', true)} onPointerUp={() => setTouch('left', false)} onPointerLeave={() => setTouch('left', false)} className="px-3 py-1.5 rounded bg-slate-800 text-xs font-bold cursor-pointer">Left</button>
              <button onPointerDown={() => setTouch('down', true)} onPointerUp={() => setTouch('down', false)} onPointerLeave={() => setTouch('down', false)} className="px-3 py-1.5 rounded bg-rose-900 text-xs font-bold cursor-pointer">Brake</button>
              <button onPointerDown={() => setTouch('up', true)} onPointerUp={() => setTouch('up', false)} onPointerLeave={() => setTouch('up', false)} className="px-3.5 py-1.5 rounded bg-sky-500 text-slate-950 text-xs font-bold cursor-pointer">Gas</button>
              <button onPointerDown={() => setTouch('right', true)} onPointerUp={() => setTouch('right', false)} onPointerLeave={() => setTouch('right', false)} className="px-3 py-1.5 rounded bg-slate-800 text-xs font-bold cursor-pointer">Right</button>
              <button onPointerDown={() => setTouch('nitro', true)} onPointerUp={() => setTouch('nitro', false)} onPointerLeave={() => setTouch('nitro', false)} className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"><Zap className="w-3 h-3" />Nitro</button>
            </div>
          </div>

          {/* Bottom-Center Speedometer + Nitro */}
          <div className="hidden md:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-20 items-center gap-3 bg-slate-950/85 border border-sky-400/25 rounded-2xl px-4 py-2">
            <div>
              <span className="font-mono text-3xl font-bold tabular-nums">{hud.speedKmh}</span>
              <span className="text-[10px] text-sky-300 ml-1">km/h</span>
            </div>
            <div className="w-24">
              <div className="text-[9px] uppercase text-amber-300 font-bold mb-0.5">Nitro</div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-amber-400" style={{ width: `${hud.nitro}%` }} />
              </div>
            </div>
          </div>

          {/* Bottom-Right Mode & Utility Controls */}
          <div className="absolute bottom-3 right-3 z-20 flex flex-wrap gap-1.5 justify-end">
            <button
              type="button"
              onClick={() => {
                const order: CamMode[] = ['chase', 'hood', 'topdown'];
                setCamMode((cur) => order[(order.indexOf(cur) + 1) % order.length]);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/85 border border-white/15 text-[11px] font-semibold capitalize cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-sky-300" /> {camMode}
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/85 border border-white/15 text-[11px] font-semibold cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={() => resetCarRef.current?.()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/85 border border-white/15 text-[11px] font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={() => setMode('garage')}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" /> Garage
            </button>
          </div>
        </>
      )}
    </div>
  );
};
