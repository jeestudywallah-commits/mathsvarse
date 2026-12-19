import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BookOpen,
  Compass,
  Eye,
  Filter,
  Flame,
  Map as MapIcon,
  Moon,
  Navigation,
  RefreshCw,
  Scan,
  Shield,
  Sparkles,
  Sun,
  Target,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { EngineAudioSynth } from '../audio/engineAudio';
import { CbseClassId } from '../math/cbseCurriculum';
import { CarDesign, computeCarStats, MAX_ENGINE_RPM } from '../math/carPhysics';
import {
  CITY_DISCOVERY_MISSIONS,
  CITY_MATH_LANDMARKS,
  CityMathLandmark,
  filterLandmarksByCbse,
  findNearbyLandmarks,
} from '../math/cityDiscovery';
import {
  DayNightMode,
  formatSpeedValue,
  OpenWorldWeather,
  QualityPreset,
  SpeedUnit,
} from '../math/progression';
import { buildProceduralCar, CarModelRig } from '../three/carBuilder';
import { buildCityMathOverlays, getLandmarkById } from '../three/cityMathOverlays';
import { createContactShadowTexture } from '../three/proceduralTextures';
import {
  buildOpenWorldMap,
  getBiomeAt,
  getBiomeGripMultiplier,
  OPEN_WORLD_ZONES,
  WORLD_HALF_EXTENT,
  WorldBiomeId,
  WorldZoneMarker,
} from '../three/worldMapBuilder';
import { CityDiscoveryDrawer, LandmarkMathPanel } from './WorldMathDiscoveryPanel';

interface OpenWorldExplorerViewProps {
  design: CarDesign;
  units: SpeedUnit;
  quality: QualityPreset;
  weather: OpenWorldWeather;
  dayNight: DayNightMode;
  onNavigateZone: (target: WorldZoneMarker['targetScreen']) => void;
  onDiscoverBiome: (biome: WorldBiomeId, distanceDeltaKm: number) => void;
  onEarnDriftCredits: (amount: number) => void;
  onEarnDiscoveryXp?: (xp: number) => void;
}

type WorldCamMode = 'chase' | 'hood' | 'aerial';

interface WorldHudState {
  speedKmh: number;
  gear: number;
  rpm: number;
  biome: WorldBiomeId;
  healthPct: number;
  nitroPct: number;
  driftScore: number;
  nearestZone: WorldZoneMarker | null;
  nearestDistM: number;
  nearestLandmark: CityMathLandmark | null;
  nearestLandmarkDistM: number;
  inLandmarkZone: boolean;
  waypointName: string;
  waypointDistM: number;
  playerX: number;
  playerZ: number;
  headingRad: number;
  timeOfDayLabel: string;
}

const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

const BIOME_LABELS: Record<WorldBiomeId, string> = {
  city: 'Metropolitan City',
  mountain: 'Mountain Switchbacks & Tunnel',
  forest: 'Redwood Forest Roads',
  desert: 'Mojave Desert Strip',
  coastal: 'Pacific Coastal Highway',
  circuit: 'Metro Racing Circuit',
  engineering: 'Engineering Proving Ground',
  mathzone: 'MathVerse Academy Arena',
};

export const OpenWorldExplorerView: React.FC<OpenWorldExplorerViewProps> = ({
  design,
  units,
  quality,
  weather,
  dayNight,
  onNavigateZone,
  onDiscoverBiome,
  onEarnDriftCredits,
  onEarnDiscoveryXp,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const designRef = useRef(design);
  designRef.current = design;
  const weatherRef = useRef(weather);
  weatherRef.current = weather;
  const dayNightRef = useRef(dayNight);
  dayNightRef.current = dayNight;
  const onDiscoverBiomeRef = useRef(onDiscoverBiome);
  onDiscoverBiomeRef.current = onDiscoverBiome;
  const onEarnDriftRef = useRef(onEarnDriftCredits);
  onEarnDriftRef.current = onEarnDriftCredits;
  const onNavigateZoneRef = useRef(onNavigateZone);
  onNavigateZoneRef.current = onNavigateZone;
  const onEarnXpRef = useRef(onEarnDiscoveryXp);
  onEarnXpRef.current = onEarnDiscoveryXp;

  const [camMode, setCamMode] = useState<WorldCamMode>('chase');
  const camModeRef = useRef<WorldCamMode>('chase');
  camModeRef.current = camMode;

  const [mapOpen, setMapOpen] = useState(false);
  const [waypointZone, setWaypointZone] = useState<WorldZoneMarker>(OPEN_WORLD_ZONES[1]);
  const waypointRef = useRef(waypointZone);
  waypointRef.current = waypointZone;

  // Drive, Discover & Learn State
  const [mathVisionOn, setMathVisionOn] = useState(false);
  const mathVisionRef = useRef(mathVisionOn);
  mathVisionRef.current = mathVisionOn;

  const [selectedLandmark, setSelectedLandmark] = useState<CityMathLandmark | null>(null);
  const selectedLandmarkIdRef = useRef<string | null>(null);
  selectedLandmarkIdRef.current = selectedLandmark?.id ?? null;

  const [drawerTab, setDrawerTab] = useState<'collection' | 'missions' | 'filter' | null>(null);
  const [classFilter, setClassFilter] = useState<CbseClassId | 'all'>('all');
  const [chapterFilter, setChapterFilter] = useState<string | 'all'>('all');
  const classFilterRef = useRef(classFilter);
  classFilterRef.current = classFilter;
  const chapterFilterRef = useRef(chapterFilter);
  chapterFilterRef.current = chapterFilter;

  const [discoveredIds, setDiscoveredIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mathverse_city_discovered_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const discoveredIdsRef = useRef(discoveredIds);
  discoveredIdsRef.current = discoveredIds;

  const [solvedLandmarkIds, setSolvedLandmarkIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mathverse_city_solved_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const solvedLandmarkIdsRef = useRef(solvedLandmarkIds);
  solvedLandmarkIdsRef.current = solvedLandmarkIds;

  const [freshDiscoveryToast, setFreshDiscoveryToast] = useState<CityMathLandmark | null>(null);

  const touchRef = useRef({
    gas: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
    nitro: false,
  });

  const teleportRef = useRef<((x: number, z: number) => void) | null>(null);
  const repairRef = useRef<(() => void) | null>(null);
  const setWorldWaypointRef = useRef<((x: number, z: number) => void) | null>(null);
  const overlaysHandleRef = useRef<ReturnType<typeof buildCityMathOverlays> | null>(null);

  const [hud, setHud] = useState<WorldHudState>({
    speedKmh: 0,
    gear: 1,
    rpm: 1400,
    biome: 'city',
    healthPct: 100,
    nitroPct: 100,
    driftScore: 0,
    nearestZone: OPEN_WORLD_ZONES[0],
    nearestDistM: 12,
    nearestLandmark: CITY_MATH_LANDMARKS[0],
    nearestLandmarkDistM: 74,
    inLandmarkZone: false,
    waypointName: OPEN_WORLD_ZONES[1].name,
    waypointDistM: 165,
    playerX: 0,
    playerZ: 18,
    headingRad: 0,
    timeOfDayLabel: 'Daylight',
  });

  const hudRef = useRef(hud);
  hudRef.current = hud;

  const completedMissionsCount = useMemo(
    () =>
      CITY_DISCOVERY_MISSIONS.filter(
        (m) => m.matcher(discoveredIds, solvedLandmarkIds) >= m.targetCount
      ).length,
    [discoveredIds, solvedLandmarkIds]
  );

  const markDiscovered = (lm: CityMathLandmark) => {
    if (discoveredIdsRef.current.includes(lm.id)) return;
    const next = [...discoveredIdsRef.current, lm.id];
    discoveredIdsRef.current = next;
    setDiscoveredIds(next);
    setFreshDiscoveryToast(lm);
    onEarnXpRef.current?.(40);
    try {
      localStorage.setItem('mathverse_city_discovered_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };
  const markDiscoveredRef = useRef(markDiscovered);
  markDiscoveredRef.current = markDiscovered;

  useEffect(() => {
    overlaysHandleRef.current?.setVisible(mathVisionOn);
  }, [mathVisionOn]);

  useEffect(() => {
    overlaysHandleRef.current?.setActiveLandmark(selectedLandmark?.id ?? null);
  }, [selectedLandmark?.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(glName);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.25));
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 600);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1b36);
    scene.fog = new THREE.FogExp2(0x0c1b36, 0.0022);

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || 960) / (container.clientHeight || 600),
      0.4,
      900
    );
    camera.position.set(0, 3.35, 26.4);
    camera.lookAt(0, 1.15, 8);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x334155, 1.1);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.85);
    sun.position.set(160, 220, 110);
    const fill = new THREE.DirectionalLight(0xbae6fd, 0.8);
    fill.position.set(-140, 110, 160);
    scene.add(hemi, sun, fill);

    const world = buildOpenWorldMap(quality === 'high' && !isSoftwareGl);
    scene.add(world.root);
    world.setWaypoint(waypointRef.current.x, waypointRef.current.z);
    setWorldWaypointRef.current = world.setWaypoint;

    const mathOverlays = buildCityMathOverlays();
    mathOverlays.setVisible(mathVisionRef.current);
    mathOverlays.setActiveLandmark(selectedLandmarkIdRef.current);
    scene.add(mathOverlays.overlayGroup);
    overlaysHandleRef.current = mathOverlays;

    const shadowTex = createContactShadowTexture();
    const carRig: CarModelRig = buildProceduralCar(designRef.current, shadowTex);
    scene.add(carRig.root);

    // 3D Raycaster for clicking/tapping any building or structure in the city
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onCanvasPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onCanvasPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(mathOverlays.clickTargets, false);
      if (hits.length > 0) {
        const lid = hits[0].object.userData.landmarkId as string | undefined;
        if (lid) {
          const lm = getLandmarkById(lid);
          if (lm) {
            markDiscoveredRef.current(lm);
            setSelectedLandmark(lm);
            setFreshDiscoveryToast(null);
          }
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    renderer.domElement.addEventListener('pointerup', onCanvasPointerUp);

    // Vehicle physical state
    let px = 0;
    let pz = 18;
    let heading = 0; // 0 = -Z (North)
    let vx = 0;
    let vz = 0;
    let wheelAngle = 0;
    let healthPct = 100;
    let nitroPct = 100;
    let driftScore = 0;
    let pendingDriftBank = 0;
    let distanceAccumKm = 0;
    let lastBiome: WorldBiomeId = 'city';
    let simTime = 0;

    teleportRef.current = (tx: number, tz: number) => {
      px = tx;
      pz = tz;
      vx = 0;
      vz = 0;
      heading = 0;
      carRig.root.position.set(px, 0, pz);
      carRig.root.rotation.y = 0;
      camera.position.set(px, 3.35, pz + 8.4);
      camera.lookAt(px, 1.15, pz - 10);
    };

    repairRef.current = () => {
      healthPct = 100;
      nitroPct = 100;
    };

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      keys[e.code] = true;
      if (e.code === 'KeyC') {
        const order: WorldCamMode[] = ['chase', 'hood', 'aerial'];
        setCamMode((cur) => order[(order.indexOf(cur) + 1) % order.length]);
      } else if (e.code === 'KeyM') {
        setMapOpen((v) => !v);
      } else if (e.code === 'KeyV') {
        setMathVisionOn((v) => !v);
      } else if (e.code === 'KeyF') {
        const nearLm = hudRef.current.nearestLandmark;
        if (nearLm) {
          markDiscoveredRef.current(nearLm);
          setSelectedLandmark(nearLm);
          setFreshDiscoveryToast(null);
        }
      } else if (e.code === 'KeyE') {
        const nz = hudRef.current.nearestZone;
        if (nz && hudRef.current.nearestDistM <= nz.radius + 6) {
          onNavigateZoneRef.current(nz.targetScreen);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;
    let lastDesignRef = designRef.current;

    const afterDraw = (nextTick: () => void) => {
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(nextTick);
        return;
      }
      const gl2 = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) return;
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.ALREADY_SIGNALED || status === gl2.CONDITION_SATISFIED) {
              gl2.deleteSync(sync);
              timerId = window.setTimeout(nextTick, 80);
            } else {
              timerId = window.setTimeout(poll, 16);
            }
          };
          timerId = window.setTimeout(poll, 16);
          return;
        }
      }
      timerId = window.setTimeout(nextTick, 90);
    };

    const drawMinimap = (x: number, z: number, hdg: number) => {
      const canvas = minimapRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const W = canvas.width;
      const H = canvas.height;
      const scale = W / (WORLD_HALF_EXTENT * 2);
      const toPx = (wx: number) => W / 2 + wx * scale;
      const toPy = (wz: number) => H / 2 + wz * scale;

      ctx.fillStyle = '#061124';
      ctx.fillRect(0, 0, W, H);

      // Biome quadrant tints
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(0, 0, W / 2, H / 2); // Mountain NW
      ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
      ctx.fillRect(W / 2, 0, W / 2, H / 2); // Forest NE
      ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
      ctx.fillRect(0, H / 2, W / 2, H / 2); // Desert SW
      ctx.fillStyle = 'rgba(6, 182, 212, 0.12)';
      ctx.fillRect(W / 2, H / 2, W / 2, H / 2); // Coast SE

      // Road grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2;
      for (const off of [-250, -110, 0, 110, 250]) {
        ctx.beginPath();
        ctx.moveTo(0, toPy(off));
        ctx.lineTo(W, toPy(off));
        ctx.moveTo(toPx(off), 0);
        ctx.lineTo(toPx(off), H);
        ctx.stroke();
      }

      // Interactive Zone Pins
      for (const zMark of OPEN_WORLD_ZONES) {
        ctx.fillStyle = zMark.color;
        ctx.beginPath();
        ctx.arc(toPx(zMark.x), toPy(zMark.z), 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Math Discovery Landmark Pins
      const visibleLandmarks = filterLandmarksByCbse(classFilterRef.current, chapterFilterRef.current);
      for (const lm of visibleLandmarks) {
        const found = discoveredIdsRef.current.includes(lm.id);
        ctx.fillStyle = found ? '#22c55e' : '#fde047';
        ctx.beginPath();
        ctx.arc(toPx(lm.x), toPy(lm.z), mathVisionRef.current ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active Waypoint Ring
      const wp = waypointRef.current;
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toPx(wp.x), toPy(wp.z), 6.5, 0, Math.PI * 2);
      ctx.stroke();

      // Player Arrow
      ctx.save();
      ctx.translate(toPx(x), toPy(z));
      ctx.rotate(-hdg);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;
      simTime += dt;

      if (designRef.current !== lastDesignRef) {
        lastDesignRef = designRef.current;
        carRig.updateFromDesign(designRef.current);
      }

      const d = designRef.current;
      const stats = computeCarStats(d, weatherRef.current === 'rain' ? 'wet' : weatherRef.current === 'sandstorm' ? 'desert' : 'dry');
      const biome = getBiomeAt(px, pz);
      const weatherGrip = weatherRef.current === 'rain' ? 0.78 : weatherRef.current === 'sandstorm' ? 0.88 : 1.0;
      const grip = Math.min(1.55, d.tireGrip * getBiomeGripMultiplier(biome) * weatherGrip);

      const gas = (keys['KeyW'] || keys['ArrowUp'] || touchRef.current.gas) ? 1 : 0;
      const brake = (keys['KeyS'] || keys['ArrowDown'] || touchRef.current.brake) ? 1 : 0;
      const left = (keys['KeyA'] || keys['ArrowLeft'] || touchRef.current.left) ? 1 : 0;
      const right = (keys['KeyD'] || keys['ArrowRight'] || touchRef.current.right) ? 1 : 0;
      const handbrake = Boolean(keys['Space'] || touchRef.current.handbrake);
      const wantNitro = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || touchRef.current.nitro);

      const steerInput = left - right;
      const maxSpeedMs = (stats.topSpeedKmh / 3.6) * (0.65 + 0.35 * (healthPct / 100));
      const nitroActive = wantNitro && nitroPct > 1 && gas > 0;
      if (nitroActive) nitroPct = Math.max(0, nitroPct - 24 * dt);
      else nitroPct = Math.min(100, nitroPct + 7 * dt);

      const fwdX = -Math.sin(heading);
      const fwdZ = -Math.cos(heading);
      const rightX = Math.cos(heading);
      const rightZ = -Math.sin(heading);

      let fwdSpeed = vx * fwdX + vz * fwdZ;
      let latSpeed = vx * rightX + vz * rightZ;

      const accelForce = ((d.enginePower * 0.065) * (nitroActive ? 1.48 : 1.0)) * (healthPct < 30 ? 0.6 : 1);
      if (gas) fwdSpeed += accelForce * dt;
      if (brake) {
        if (fwdSpeed > 1.2) fwdSpeed -= 32 * (0.78 + (d.brakeLevel ?? 3) * 0.06) * dt;
        else fwdSpeed -= 18 * dt;
      }
      if (handbrake) {
        fwdSpeed *= Math.max(0, 1 - 1.4 * dt);
      }

      // Rolling & Aero drag
      fwdSpeed -= fwdSpeed * 0.42 * dt;
      fwdSpeed = Math.max(-24, Math.min(maxSpeedMs * (nitroActive ? 1.18 : 1.0), fwdSpeed));

      // Lateral tyre friction (handbrake drops rear lateral grip for drifting!)
      const latDamp = handbrake ? 1.3 : Math.min(12, grip * 6.2);
      latSpeed *= Math.max(0, 1 - latDamp * dt);

      // Steering rate scaled by steeringRatio & speed
      const steerRatioScale = 14 / (d.steeringRatio ?? 13);
      const turnFactor = Math.min(1, Math.abs(fwdSpeed) / 7) * (fwdSpeed >= -0.2 ? 1 : -1);
      heading += steerInput * 2.15 * steerRatioScale * turnFactor * dt;

      const nFwdX = -Math.sin(heading);
      const nFwdZ = -Math.cos(heading);
      const nRightX = Math.cos(heading);
      const nRightZ = -Math.sin(heading);
      vx = nFwdX * fwdSpeed + nRightX * latSpeed;
      vz = nFwdZ * fwdSpeed + nRightZ * latSpeed;

      const nextX = Math.max(-WORLD_HALF_EXTENT + 12, Math.min(WORLD_HALF_EXTENT - 12, px + vx * dt));
      const nextZ = Math.max(-WORLD_HALF_EXTENT + 12, Math.min(WORLD_HALF_EXTENT - 12, pz + vz * dt));

      // AABB Building & Tunnel Collision Check + Vehicle Damage
      let collided = false;
      for (const col of world.colliders) {
        if (nextX + 1.4 > col.minX && nextX - 1.4 < col.maxX && nextZ + 2.2 > col.minZ && nextZ - 2.2 < col.maxZ) {
          collided = true;
          break;
        }
      }
      if (collided) {
        const impactSpd = Math.hypot(vx, vz);
        if (impactSpd > 6) {
          healthPct = Math.max(15, healthPct - Math.min(14, impactSpd * 0.35));
        }
        vx *= -0.38;
        vz *= -0.38;
      } else {
        const stepDistKm = Math.hypot(nextX - px, nextZ - pz) / 1000;
        distanceAccumKm += stepDistKm;
        px = nextX;
        pz = nextZ;
      }

      // Drift scoring
      if (Math.abs(latSpeed) > 4.5 && Math.abs(fwdSpeed) > 8) {
        const gained = Math.round(Math.abs(latSpeed) * dt * 28);
        driftScore += gained;
        pendingDriftBank += gained;
        if (pendingDriftBank >= 250) {
          onEarnDriftRef.current(150);
          pendingDriftBank = 0;
        }
      }

      // Update 3D car rig + suspension + wheel spin
      carRig.root.position.set(px, 0, pz);
      carRig.root.rotation.y = heading;
      wheelAngle += (fwdSpeed / d.wheelRadius) * dt;
      carRig.setWheelRotation(wheelAngle, steerInput * 0.42);
      carRig.setBraking(brake || handbrake ? 1 : 0);
      const suspStiff = d.suspensionStiffness ?? 1.0;
      const pitch = ((brake ? -1 : gas ? 0.65 : 0) * 0.032) / suspStiff;
      const roll = ((steerInput * Math.min(1, Math.abs(fwdSpeed) / 22)) * 0.048) / suspStiff;
      carRig.setSuspension(pitch, roll, 0);

      // Day/Night Lighting Cycle
      let daylightFactor = 1.0;
      if (dayNightRef.current === 'night') daylightFactor = 0.14;
      else if (dayNightRef.current === 'auto') {
        daylightFactor = 0.62 + 0.38 * Math.sin(simTime * 0.06 + 1.25);
      }
      sun.intensity = 0.55 + daylightFactor * 1.85;
      hemi.intensity = 0.52 + daylightFactor * 0.88;
      const skyR = Math.round(14 + daylightFactor * 64);
      const skyG = Math.round(24 + daylightFactor * 106);
      const skyB = Math.round(52 + daylightFactor * 144);
      const skyHex = (skyR << 16) | (skyG << 8) | skyB;
      (scene.background as THREE.Color).setHex(skyHex);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(skyHex);

      world.update(simTime, dt, weatherRef.current, px, pz);
      mathOverlays.update(simTime);

      // Camera Follow
      const modeCam = camModeRef.current;
      if (modeCam === 'hood') {
        _camPos.set(px + nFwdX * 0.45, 1.38, pz + nFwdZ * 0.45);
        _camTarget.set(px + nFwdX * 28, 1.1, pz + nFwdZ * 28);
        camera.position.copy(_camPos);
      } else if (modeCam === 'aerial') {
        _camPos.set(px - nFwdX * 14, 34, pz - nFwdZ * 14);
        _camTarget.set(px + nFwdX * 8, 0.5, pz + nFwdZ * 8);
        camera.position.lerp(_camPos, 0.16);
      } else {
        _camPos.set(px - nFwdX * 8.4, 3.35, pz - nFwdZ * 8.4);
        _camTarget.set(px + nFwdX * 10, 1.15, pz + nFwdZ * 10);
        camera.position.lerp(_camPos, 0.18);
      }
      camera.lookAt(_camTarget);

      renderer.render(scene, camera);

      // Periodic React HUD & Minimap update (~10 Hz)
      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        drawMinimap(px, pz, heading);

        let nearestZone = OPEN_WORLD_ZONES[0];
        let nearestDistM = Infinity;
        for (const zItem of OPEN_WORLD_ZONES) {
          const dist = Math.hypot(px - zItem.x, pz - zItem.z);
          if (dist < nearestDistM) {
            nearestDistM = dist;
            nearestZone = zItem;
          }
        }

        const nearbyMatches = findNearbyLandmarks(px, pz, classFilterRef.current, chapterFilterRef.current);
        const topMatch = nearbyMatches[0] ?? null;
        if (topMatch && topMatch.inDiscoverZone) {
          markDiscoveredRef.current(topMatch.landmark);
        }

        if (biome !== lastBiome || distanceAccumKm >= 0.2) {
          lastBiome = biome;
          onDiscoverBiomeRef.current(biome, distanceAccumKm);
          distanceAccumKm = 0;
        }

        const speedKmh = Math.round(Math.hypot(vx, vz) * 3.6);
        const gear = Math.min(6, Math.max(1, Math.ceil(speedKmh / 55)));
        const rpm = Math.min(8200, Math.round(1400 + ((speedKmh % 55) / 55) * 6200 + gas * 450));
        const wpDist = Math.round(Math.hypot(px - waypointRef.current.x, pz - waypointRef.current.z));

        setHud({
          speedKmh,
          gear,
          rpm,
          biome,
          healthPct: Math.round(healthPct),
          nitroPct: Math.round(nitroPct),
          driftScore,
          nearestZone,
          nearestDistM: Math.round(nearestDistM),
          nearestLandmark: topMatch?.landmark ?? null,
          nearestLandmarkDistM: topMatch ? Math.round(topMatch.distanceM) : 999,
          inLandmarkZone: Boolean(topMatch?.inDiscoverZone),
          waypointName: waypointRef.current.name,
          waypointDistM: wpDist,
          playerX: px,
          playerZ: pz,
          headingRad: heading,
          timeOfDayLabel: daylightFactor > 0.65 ? 'Daylight' : daylightFactor > 0.35 ? 'Dusk' : 'Night',
        });
      }

      afterDraw(tick);
    };

    afterDraw(tick);

    return () => {
      disposed = true;
      overlaysHandleRef.current = null;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('pointerup', onCanvasPointerUp);
      carRig.dispose();
      world.dispose();
      mathOverlays.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [quality]);

  const handleSelectWaypoint = (zone: WorldZoneMarker) => {
    setWaypointZone(zone);
    setWorldWaypointRef.current?.(zone.x, zone.z);
  };

  const handleFastTravel = (zone: WorldZoneMarker) => {
    teleportRef.current?.(zone.x, zone.z + 10);
    setMapOpen(false);
  };

  const handleDriveToLandmark = (lm: CityMathLandmark) => {
    const safeOffset = Math.max(24, (lm.dimensions.radiusM ?? lm.dimensions.depthM ?? 20) + 10);
    const targetZ = lm.z + safeOffset;
    teleportRef.current?.(lm.x, targetZ);
    setWorldWaypointRef.current?.(lm.x, lm.z);
    markDiscovered(lm);
    setSelectedLandmark(lm);
    setDrawerTab(null);
    setMapOpen(false);
  };

  const handleSolveLandmarkChallenge = (lm: CityMathLandmark) => {
    if (solvedLandmarkIds.includes(lm.id)) return;
    const next = [...solvedLandmarkIds, lm.id];
    setSolvedLandmarkIds(next);
    onEarnXpRef.current?.(lm.rewardXp);
    try {
      localStorage.setItem('mathverse_city_solved_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleScanNearby = () => {
    if (hud.nearestLandmark) {
      markDiscovered(hud.nearestLandmark);
      setSelectedLandmark(hud.nearestLandmark);
      setFreshDiscoveryToast(null);
    }
  };

  const isInInteractRange = hud.nearestZone && hud.nearestDistM <= hud.nearestZone.radius + 6;

  return (
    <div className="relative w-full h-full bg-[#050c1d] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Biome, GPS Waypoint, Math Vision & Discovery Toolbar */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[calc(100vw-124px)] sm:max-w-[440px]">
        <div className="mv-hud rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc] flex items-center gap-1 truncate">
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{BIOME_LABELS[hud.biome]}</span>
            </span>
            <span className="hidden sm:inline text-[10px] font-mono-num text-slate-200">{hud.timeOfDayLabel}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] sm:text-xs">
            <span className="text-slate-100 flex items-center gap-1 truncate">
              <Navigation className="w-3 h-3 text-[#fb923c] shrink-0" />
              <span className="truncate">{hud.waypointName}</span>
            </span>
            <span className="font-mono-num font-bold text-[#fb923c] ml-1.5 shrink-0">
              {hud.waypointDistM} m
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 pt-0.5 text-[10px] sm:text-[11px] font-mono-num">
            <div className="flex items-center gap-1 text-emerald-300 font-semibold">
              <Shield className="w-3 h-3" /> {hud.healthPct}%
            </div>
            <div className="flex items-center gap-1 text-[#7dd3fc] font-semibold">
              <Flame className="w-3 h-3" /> {hud.nitroPct}%
            </div>
            <div className="text-[#e9d5ff] font-semibold">Drift {hud.driftScore}</div>
          </div>
        </div>

        {/* Interactive Discovery & Math Vision Action Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setMathVisionOn((v) => !v)}
            className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
              mathVisionOn
                ? 'bg-[#38bdf8] text-slate-950 border-[#bae6fd]'
                : 'mv-hud text-[#f1f5f9] hover:text-white border-[#2a548e]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Math Vision [V]
          </button>

          <button
            onClick={handleScanNearby}
            className="mv-hud min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-[#fde047] hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <Scan className="w-3.5 h-3.5" /> Scan [F]
          </button>

          <button
            onClick={() => setDrawerTab('collection')}
            className="mv-hud min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-[#7dd3fc] hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Places ({discoveredIds.length}/{CITY_MATH_LANDMARKS.length})
          </button>

          <button
            onClick={() => setDrawerTab('missions')}
            className="mv-hud min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-[#e9d5ff] hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <Target className="w-3.5 h-3.5" /> Missions ({completedMissionsCount}/7)
          </button>

          <button
            onClick={() => setDrawerTab('filter')}
            className="mv-hud min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-emerald-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" /> {classFilter === 'all' ? 'Class 9–12' : classFilter.replace('class', 'Class ')}
          </button>

          <button
            onClick={() => setMapOpen(true)}
            className="mv-hud min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-slate-100 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5" /> Map [M]
          </button>

          {hud.healthPct < 95 && (
            <button
              onClick={() => repairRef.current?.()}
              className="mv-hud min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-emerald-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Repair
            </button>
          )}
        </div>
      </div>

      {/* Top-Right GPS Minimap (hidden cleanly when Landmark Math Panel is open) */}
      {!selectedLandmark && (
        <div className="absolute top-3 right-3 z-20 mv-hud rounded-xl p-1.5 sm:p-2 flex flex-col items-center gap-1">
          <canvas
            ref={minimapRef}
            width={152}
            height={152}
            className="w-[92px] h-[92px] sm:w-[148px] sm:h-[148px] rounded-lg border border-[#2a548e]"
          />
          <div className="w-full flex items-center justify-between px-0.5 text-[9px] sm:text-[10px] font-mono-num text-slate-200">
            <span>{mathVisionOn ? 'MATH MAP' : 'GPS'}</span>
            <span>({Math.round(hud.playerX)}, {Math.round(hud.playerZ)})</span>
          </div>
        </div>
      )}

      {/* Live Proximity Mathematics Discovery Banner */}
      {(freshDiscoveryToast || (hud.inLandmarkZone && hud.nearestLandmark)) && !selectedLandmark && (
        <div className="absolute bottom-[112px] sm:bottom-[86px] left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
          {(() => {
            const targetLm = freshDiscoveryToast ?? hud.nearestLandmark!;
            return (
              <div className="mv-hud rounded-2xl px-3.5 py-2.5 border border-[#fde047]/70 flex items-center gap-2.5 shadow-[0_10px_30px_rgba(2,8,23,0.85)]">
                <Sparkles className="w-4 h-4 text-[#fde047] shrink-0" />
                <div className="text-left min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#fde047]">
                    Mathematics discovered nearby!
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {targetLm.name} · {targetLm.conceptTitle}
                  </div>
                </div>
                <button
                  onClick={() => {
                    markDiscovered(targetLm);
                    setSelectedLandmark(targetLm);
                    setFreshDiscoveryToast(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Open [F]
                </button>
                <button
                  onClick={() => setFreshDiscoveryToast(null)}
                  aria-label="Dismiss discovery notification"
                  className="p-1 rounded-md text-slate-200 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* Contextual [E] Zone Prompt */}
      {isInInteractRange && hud.nearestZone && !selectedLandmark && (
        <div className="absolute bottom-[164px] sm:bottom-auto sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
          <button
            onClick={() => onNavigateZone(hud.nearestZone!.targetScreen)}
            className="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#a855f7] text-white text-[11px] sm:text-xs font-bold shadow-[0_0_24px_rgba(56,189,248,0.45)] flex items-center gap-2 cursor-pointer whitespace-nowrap max-w-full truncate"
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">[E] {hud.nearestZone.actionLabel} — {hud.nearestZone.name}</span>
          </button>
        </div>
      )}

      {/* Bottom-Center Digital Speedometer */}
      <div className="hidden sm:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-20 mv-hud rounded-2xl px-5 py-2 items-center gap-5">
        <div className="text-center">
          <div className="font-display text-3xl font-bold text-white font-mono-num leading-none">
            {formatSpeedValue(hud.speedKmh, units).split(' ')[0]}
          </div>
          <div className="text-[10px] uppercase text-[#7dd3fc] font-semibold">
            {units === 'mph' ? 'mph' : 'km/h'}
          </div>
        </div>
        <div className="h-8 w-px bg-[#1f3e6b]" />
        <div className="text-center">
          <div className="font-display text-xl font-bold text-[#e9d5ff] font-mono-num leading-none">
            G{hud.gear}
          </div>
          <div className="text-[10px] font-mono-num text-slate-200">{hud.rpm} RPM</div>
        </div>
      </div>

      {/* Bottom-Left Touch & Keyboard Drive Controls */}
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-20 flex flex-col gap-1.5">
        <div className="hidden md:flex items-center gap-2 mv-hud rounded-lg px-2.5 py-1 text-[10px] font-mono-num text-slate-100 w-fit">
          <span>WASD Drive</span> · <span>V Math Vision</span> · <span>F Scan</span> · <span>C Cam</span> · <span>M Map</span> · <span>Click Any Building</span>
        </div>
        <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 mv-hud rounded-xl p-1">
          {(
            [
              { label: 'Left', key: 'left', cls: 'bg-slate-800 text-white' },
              { label: 'Brake', key: 'brake', cls: 'bg-rose-800 text-white' },
              { label: 'Gas', key: 'gas', cls: 'bg-[#38bdf8] text-slate-950 font-bold' },
              { label: 'Right', key: 'right', cls: 'bg-slate-800 text-white' },
              { label: 'Drift', key: 'handbrake', cls: 'bg-[#a855f7] text-white' },
              { label: 'Nitro', key: 'nitro', cls: 'bg-[#f97316] text-white' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.key}
              onPointerDown={() => (touchRef.current[btn.key] = true)}
              onPointerUp={() => (touchRef.current[btn.key] = false)}
              onPointerLeave={() => (touchRef.current[btn.key] = false)}
              className={`flex-1 sm:flex-initial min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${btn.cls}`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-Right Camera Switcher */}
      <div className="absolute bottom-[60px] sm:bottom-3 right-3 z-20 mv-hud rounded-xl p-1 flex items-center gap-1">
        {(['chase', 'hood', 'aerial'] as WorldCamMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setCamMode(m)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
              camMode === m ? 'bg-[#38bdf8] text-slate-950 font-bold' : 'text-slate-100 hover:text-white'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Landmark Mathematical Info Panel */}
      {selectedLandmark && (
        <LandmarkMathPanel
          landmark={selectedLandmark}
          isSolved={solvedLandmarkIds.includes(selectedLandmark.id)}
          onClose={() => setSelectedLandmark(null)}
          onSolveChallenge={handleSolveLandmarkChallenge}
          onDriveHere={handleDriveToLandmark}
        />
      )}

      {/* Discovery Collection, 7 Missions & Class 9-12 Filter Drawer */}
      {drawerTab && (
        <CityDiscoveryDrawer
          initialTab={drawerTab}
          classFilter={classFilter}
          chapterFilter={chapterFilter}
          discoveredIds={discoveredIds}
          solvedIds={solvedLandmarkIds}
          onChangeClassFilter={setClassFilter}
          onChangeChapterFilter={setChapterFilter}
          onInspectLandmark={(lm) => {
            markDiscovered(lm);
            setSelectedLandmark(lm);
            setDrawerTab(null);
          }}
          onDriveToLandmark={handleDriveToLandmark}
          onClose={() => setDrawerTab(null)}
        />
      )}

      {/* Interactive [M] Open-World Map & Fast-Travel Modal */}
      {mapOpen && (
        <div className="absolute inset-0 z-30 bg-[#040a18]/90 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-[#071329] border border-[#38bdf8]/50 p-6 space-y-4 max-h-[90vh] overflow-y-auto mv-scroll">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#7dd3fc]">
                  Open-World Navigation
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Drive Areas & Quick Travel
                </h3>
              </div>
              <button
                onClick={() => setMapOpen(false)}
                className="p-2 rounded-lg bg-[#0d2240] text-slate-100 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OPEN_WORLD_ZONES.map((zItem) => (
                <div
                  key={zItem.id}
                  className="p-4 rounded-xl bg-[#0a1a36] border border-[#244c80] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: zItem.color }}>
                        {BIOME_LABELS[zItem.biome]}
                      </span>
                      <span className="text-[10px] font-mono-num text-slate-200">
                        ({zItem.x}, {zItem.z})
                      </span>
                    </div>
                    <div className="font-display text-base font-bold text-white mt-0.5">{zItem.name}</div>
                    <p className="text-xs text-slate-200 mt-1">{zItem.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSelectWaypoint(zItem)}
                      className="flex-1 py-1.5 rounded-lg bg-[#0e274d] hover:bg-[#163a70] border border-[#38bdf8]/50 text-xs font-semibold text-[#7dd3fc] cursor-pointer"
                    >
                      Set GPS Route
                    </button>
                    <button
                      onClick={() => handleFastTravel(zItem)}
                      className="flex-1 py-1.5 rounded-lg bg-[#f97316] hover:bg-[#fb923c] text-white text-xs font-bold cursor-pointer"
                    >
                      Drive Here
                    </button>
                    <button
                      onClick={() => onNavigateZone(zItem.targetScreen)}
                      className="px-3 py-1.5 rounded-lg bg-[#a855f7] hover:bg-[#c084fc] text-white text-xs font-bold cursor-pointer"
                    >
                      Enter
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
