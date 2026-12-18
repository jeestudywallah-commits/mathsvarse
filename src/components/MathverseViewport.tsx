import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AI_RIVALS,
  CarDesign,
  computeCarStats,
  computeSpoilerAero,
  ENV_CONDITIONS,
  EnvConditionId,
  generateOptimizationInsights,
  LiveVehicleState,
  RaceResultSummary,
  stepVehicleLongitudinal,
  TrackId,
} from '../math/carPhysics';
import { buildProceduralCar, CarModelRig } from '../three/carBuilder';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createGarageFloorTexture,
  createGrassGroundTexture,
} from '../three/proceduralTextures';
import { buildRaceTrack, TrackData } from '../three/trackBuilder';

export type ViewportMode = 'garage' | 'test' | 'race';
export type GarageCameraPreset = 'hero' | 'wheel' | 'aero' | 'top';
export type RaceCameraMode = 'chase' | 'cockpit' | 'hood' | 'aerial';

export interface TouchDriveInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export interface RaceStanding {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  position: number;
  gapS: number; // gap to leader (0 for P1)
}

export interface LiveTelemetry {
  speedKmh: number;
  rpm: number;
  gear: number;
  fuelPct: number;
  downforceN: number;
  dragN: number;
  lateralG: number;
  longitudinalG: number;
  throttle: number; // 0..1
  brake: number; // 0..1
  steerInput: number; // -1..1
  lap: number;
  totalLaps: number;
  progressPct: number;
  elapsedS: number;
  gapS: number; // negative = player ahead of closest rival
  position: number;
  totalCars: number;
  rivalSpeedKmh: number;
  racing: boolean;
  countdown: number; // 3..2..1..0
  finished: boolean;
  zeroTo100Measured: number | null;
  topSpeedMeasured: number;
  playerXY: [number, number];
  rivalXY: [number, number];
  rivalsXY: { xy: [number, number]; color: string }[];
  standings: RaceStanding[];
  cornerRadius: number | null;
}

interface MathverseViewportProps {
  mode: ViewportMode;
  trackId: TrackId;
  envCondition: EnvConditionId;
  totalLaps: number;
  raceCamera: RaceCameraMode;
  playerDesign: CarDesign;
  rivalDesign: CarDesign;
  showAirflow: boolean;
  showCutaway: boolean;
  showExploded?: boolean;
  showRacingLine?: boolean;
  autoDriveTest: boolean;
  cameraPreset: GarageCameraPreset;
  raceSignal: number; // increment to restart race/test
  touchInputRef?: React.MutableRefObject<TouchDriveInput>;
  onTelemetry: (t: LiveTelemetry) => void;
  onRaceFinish: (result: RaceResultSummary) => void;
  onWebGLFallback?: () => void;
}

// Reusable scratch math objects (zero GC per frame)
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

const CAMERA_PRESETS: Record<GarageCameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  hero: { pos: new THREE.Vector3(4.9, 2.05, -5.2), target: new THREE.Vector3(0, 0.55, 0.1) },
  wheel: { pos: new THREE.Vector3(2.8, 0.72, -1.9), target: new THREE.Vector3(0.85, 0.34, -1.25) },
  aero: { pos: new THREE.Vector3(3.8, 1.85, 4.4), target: new THREE.Vector3(0, 0.78, 1.35) },
  top: { pos: new THREE.Vector3(0.2, 7.6, -2.1), target: new THREE.Vector3(0, 0.2, 0.1) },
};

const TOTAL_RACE_LAPS = 2;

export const MathverseViewport: React.FC<MathverseViewportProps> = ({
  mode,
  trackId,
  envCondition,
  totalLaps,
  raceCamera,
  playerDesign,
  rivalDesign,
  showAirflow,
  showCutaway,
  showExploded = false,
  showRacingLine = true,
  autoDriveTest,
  cameraPreset,
  raceSignal,
  touchInputRef,
  onTelemetry,
  onRaceFinish,
  onWebGLFallback,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store reactive props in refs so WebGL scene never tears down on React state changes
  const modeRef = useRef<ViewportMode>(mode);
  const trackIdRef = useRef<TrackId>(trackId);
  const envRef = useRef<EnvConditionId>(envCondition);
  const totalLapsRef = useRef<number>(totalLaps);
  const raceCameraRef = useRef<RaceCameraMode>(raceCamera);
  const playerDesignRef = useRef<CarDesign>(playerDesign);
  const rivalDesignRef = useRef<CarDesign>(rivalDesign);
  const showAirflowRef = useRef<boolean>(showAirflow);
  const showRacingLineRef = useRef<boolean>(showRacingLine);
  const autoDriveTestRef = useRef<boolean>(autoDriveTest);
  const cameraPresetRef = useRef<GarageCameraPreset>(cameraPreset);
  const onTelemetryRef = useRef(onTelemetry);
  const onRaceFinishRef = useRef(onRaceFinish);
  const onFallbackRef = useRef(onWebGLFallback);

  const presetActiveRef = useRef(true);
  const carRigGarageRef = useRef<CarModelRig | null>(null);
  const carRigTrackPlayerRef = useRef<CarModelRig | null>(null);
  const carRigTrackRivalRef = useRef<CarModelRig | null>(null);
  const airflowGroupRef = useRef<THREE.Group | null>(null);
  const resetSessionRef = useRef<(() => void) | null>(null);
  const rebuildTrackRef = useRef<((id: TrackId) => void) | null>(null);
  const updateEnvRef = useRef<((env: EnvConditionId) => void) | null>(null);
  const updateRacingLineRef = useRef<((visible: boolean) => void) | null>(null);

  modeRef.current = mode;
  trackIdRef.current = trackId;
  envRef.current = envCondition;
  totalLapsRef.current = totalLaps;
  raceCameraRef.current = raceCamera;
  playerDesignRef.current = playerDesign;
  rivalDesignRef.current = rivalDesign;
  showAirflowRef.current = showAirflow;
  showRacingLineRef.current = showRacingLine;
  autoDriveTestRef.current = autoDriveTest;
  onTelemetryRef.current = onTelemetry;
  onRaceFinishRef.current = onRaceFinish;
  onFallbackRef.current = onWebGLFallback;

  useEffect(() => {
    updateRacingLineRef.current?.(showRacingLine);
  }, [showRacingLine]);

  // Trigger camera glide when preset changes
  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    presetActiveRef.current = true;
  }, [cameraPreset]);

  // Live update 3D car geometry whenever player design changes
  useEffect(() => {
    carRigGarageRef.current?.updateFromDesign(playerDesign);
    carRigTrackPlayerRef.current?.updateFromDesign(playerDesign);
  }, [playerDesign]);

  useEffect(() => {
    carRigTrackRivalRef.current?.updateFromDesign(rivalDesign);
  }, [rivalDesign]);

  useEffect(() => {
    if (airflowGroupRef.current) {
      airflowGroupRef.current.visible = showAirflow;
    }
  }, [showAirflow]);

  useEffect(() => {
    carRigGarageRef.current?.setCutaway(showCutaway);
  }, [showCutaway]);

  useEffect(() => {
    carRigGarageRef.current?.setExploded(showExploded ? 1 : 0);
  }, [showExploded]);

  useEffect(() => {
    rebuildTrackRef.current?.(trackId);
    resetSessionRef.current?.();
  }, [trackId]);

  useEffect(() => {
    updateEnvRef.current?.(envCondition);
  }, [envCondition]);

  // Reset race / test state and focus canvas so Arrow keys work immediately
  useEffect(() => {
    resetSessionRef.current?.();
    if (mode === 'race' || mode === 'test') {
      mountRef.current?.focus();
    }
  }, [mode, totalLaps, raceSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL strictly for rendering cost guards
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

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Shared procedural textures
    const contactShadowTex = createContactShadowTexture();
    const garageFloorTex = createGarageFloorTexture(maxAniso);
    const asphaltTex = createAsphaltTexture(maxAniso);
    const grassTex = createGrassGroundTexture(maxAniso);

    // PMREM Studio environment map
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      900
    );
    camera.position.copy(CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.14;
    controls.minDistance = 2.4;
    controls.maxDistance = 16;
    controls.target.copy(CAMERA_PRESETS.hero.target);
    controls.addEventListener('start', () => {
      presetActiveRef.current = false;
    });

    // =========================================================================
    // SCENE 1: Bright Industrial Motorsport Engineering Workshop Bay
    // =========================================================================
    const garageScene = new THREE.Scene();
    garageScene.background = new THREE.Color(0x9fb0c2);
    garageScene.environment = envTex;
    garageScene.fog = new THREE.Fog(0x9fb0c2, 24, 62);

    const gKey = new THREE.DirectionalLight(0xfffaf0, 3.0);
    gKey.position.set(7, 12, -6);
    gKey.castShadow = !isSoftwareGl;
    gKey.shadow.mapSize.set(1024, 1024);
    gKey.shadow.camera.near = 1;
    gKey.shadow.camera.far = 28;
    gKey.shadow.camera.left = -6;
    gKey.shadow.camera.right = 6;
    gKey.shadow.camera.top = 6;
    gKey.shadow.camera.bottom = -6;
    gKey.shadow.bias = -0.0005;
    gKey.shadow.normalBias = 0.02;
    garageScene.add(gKey);

    const gHemi = new THREE.HemisphereLight(0xf1f5f9, 0x475569, 1.45);
    garageScene.add(gHemi);

    const gRim = new THREE.DirectionalLight(0xdbeafe, 1.9);
    gRim.position.set(-8, 5.5, 8);
    garageScene.add(gRim);

    const gWarmFill = new THREE.PointLight(0xf59e0b, 14, 16, 1.5);
    gWarmFill.position.set(4.5, 2.6, 3.8);
    garageScene.add(gWarmFill);

    // Light industrial concrete floor & low dark engineering plinth
    const gFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({
        map: garageFloorTex,
        roughness: 0.55,
        metalness: 0.14,
      })
    );
    gFloor.rotation.x = -Math.PI / 2;
    gFloor.receiveShadow = true;
    garageScene.add(gFloor);

    // Sleek dark raised bay frame under the car (matching chassis workshop photo)
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.05, 5.8),
      new THREE.MeshStandardMaterial({
        color: 0x1e2530,
        metalness: 0.5,
        roughness: 0.42,
      })
    );
    plinth.position.y = 0.015;
    plinth.receiveShadow = true;
    garageScene.add(plinth);

    const turntableOuter = new THREE.Mesh(
      new THREE.RingGeometry(3.25, 3.34, 72),
      new THREE.MeshBasicMaterial({
        color: 0x1d4ed8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    turntableOuter.rotation.x = -Math.PI / 2;
    turntableOuter.position.y = 0.022;
    garageScene.add(turntableOuter);

    const turntableInner = new THREE.Mesh(
      new THREE.RingGeometry(2.68, 2.71, 72),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    turntableInner.rotation.x = -Math.PI / 2;
    turntableInner.position.y = 0.022;
    garageScene.add(turntableInner);

    // Iconic Blue & Yellow Two-Post Hydraulic Lift Columns (wide bay framing for clear hero shot)
    const liftBlueMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      metalness: 0.48,
      roughness: 0.34,
    });
    const liftYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.35,
      roughness: 0.36,
    });
    const liftPostGeo = new THREE.BoxGeometry(0.3, 3.6, 0.3);
    const liftArmGeo = new THREE.BoxGeometry(0.85, 0.1, 0.14);
    for (const side of [-4.45, 4.45]) {
      const post = new THREE.Mesh(liftPostGeo, liftBlueMat);
      post.position.set(side, 1.8, -2.2);
      post.castShadow = !isSoftwareGl;
      garageScene.add(post);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), liftYellowMat);
      collar.position.set(side, 0.32, -2.2);
      garageScene.add(collar);

      const armF = new THREE.Mesh(liftArmGeo, liftYellowMat);
      armF.position.set(side > 0 ? side - 0.42 : side + 0.42, 0.12, -2.65);
      armF.rotation.y = side > 0 ? 0.25 : -0.25;
      garageScene.add(armF);

      const armR = new THREE.Mesh(liftArmGeo, liftYellowMat);
      armR.position.set(side > 0 ? side - 0.42 : side + 0.42, 0.12, -1.75);
      armR.rotation.y = side > 0 ? -0.25 : 0.25;
      garageScene.add(armR);
    }

    // Bright overhead workshop LED light panels
    const stripGeo = new THREE.BoxGeometry(0.24, 0.08, 8.2);
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf8fafc,
      emissiveIntensity: 1.85,
      roughness: 0.18,
    });
    for (const x of [-2.4, 0, 2.4]) {
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(x, 5.2, 0);
      garageScene.add(strip);
    }

    // Structural steel workshop arches
    const archGeo = new THREE.TorusGeometry(6.8, 0.1, 10, 48, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.72,
      roughness: 0.35,
    });
    for (const z of [-5.2, 0, 5.2]) {
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.set(0, 0, z);
      garageScene.add(arch);
    }

    // Garage car rig
    const garageCar = buildProceduralCar(playerDesignRef.current, contactShadowTex);
    garageScene.add(garageCar.root);
    carRigGarageRef.current = garageCar;

    // Animated Wind-Tunnel Airflow Streamlines over the car
    const airflowGroup = new THREE.Group();
    airflowGroup.visible = showAirflowRef.current;
    const streamCount = 7;
    const streamPtsCount = 26;
    const streamLines: { line: THREE.Line; xOffset: number; phase: number; positions: Float32Array }[] = [];
    const streamMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
    });

    for (let i = 0; i < streamCount; i++) {
      const xOffset = -0.82 + (i / (streamCount - 1)) * 1.64;
      const positions = new Float32Array(streamPtsCount * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geo, streamMat);
      airflowGroup.add(line);
      streamLines.push({ line, xOffset, phase: i * 0.55, positions });
    }
    garageScene.add(airflowGroup);
    airflowGroupRef.current = airflowGroup;

    // Airflow tracer dots
    const dotCount = 28;
    const dotPositions = new Float32Array(dotCount * 3);
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3));
    const dotMat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.08,
      transparent: true,
      opacity: 0.8,
    });
    const airflowDots = new THREE.Points(dotGeo, dotMat);
    airflowGroup.add(airflowDots);

    const updateAirflowGeometry = (design: CarDesign, elapsed: number) => {
      const { stalled } = computeSpoilerAero(design.spoilerAngle);
      const hScale = design.bodyHeight / 1.12;
      const lScale = design.bodyLength / 4.35;
      const wingLift = (design.spoilerAngle / 45) * 0.52;

      streamMat.color.setHex(stalled ? 0xfb7185 : 0x38bdf8);
      dotMat.color.setHex(stalled ? 0xfda4af : 0x7dd3fc);

      for (let i = 0; i < streamLines.length; i++) {
        const s = streamLines[i];
        const posAttr = s.line.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let j = 0; j < streamPtsCount; j++) {
          const t = j / (streamPtsCount - 1); // 0 front -> 1 rear
          const z = (-3.6 + t * 7.6) * Math.max(0.9, lScale * 0.96);
          const arch = Math.exp(-Math.pow((z + 0.1) / 1.65, 2));
          const rearKick = Math.exp(-Math.pow((z - 1.95) / 0.72, 2)) * wingLift;
          const ripple = Math.sin(z * 2.8 - elapsed * 6.5 + s.phase) * (stalled && z > 1.7 ? 0.14 : 0.02);
          const y = 0.28 + arch * (0.98 * hScale) + rearKick + ripple;
          s.positions[j * 3] = s.xOffset * (design.bodyWidth / 1.92);
          s.positions[j * 3 + 1] = Math.max(0.18, y);
          s.positions[j * 3 + 2] = z;
        }
        posAttr.needsUpdate = true;
      }

      const dAttr = dotGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < dotCount; i++) {
        const lane = i % streamCount;
        const x = streamLines[lane].xOffset * (design.bodyWidth / 1.92);
        const speed = 2.4 + (i % 3) * 0.25;
        const u = ((elapsed * speed + i * 0.37) % 1);
        const z = (-3.6 + u * 7.6) * Math.max(0.9, lScale * 0.96);
        const arch = Math.exp(-Math.pow((z + 0.1) / 1.65, 2));
        const rearKick = Math.exp(-Math.pow((z - 1.95) / 0.72, 2)) * wingLift;
        dotPositions[i * 3] = x;
        dotPositions[i * 3 + 1] = 0.28 + arch * (0.98 * hScale) + rearKick;
        dotPositions[i * 3 + 2] = z;
      }
      dAttr.needsUpdate = true;
    };

    // =========================================================================
    // SCENE 2: 3D Outdoor Race Circuit
    // =========================================================================
    const trackScene = new THREE.Scene();
    trackScene.background = new THREE.Color(0x101826);
    trackScene.environment = envTex;
    trackScene.fog = new THREE.FogExp2(0x101826, 0.0024);

    const tKey = new THREE.DirectionalLight(0xfff4e0, 3.1);
    tKey.position.set(160, 220, 140);
    tKey.castShadow = !isSoftwareGl;
    tKey.shadow.mapSize.set(1024, 1024);
    tKey.shadow.camera.near = 20;
    tKey.shadow.camera.far = 520;
    tKey.shadow.camera.left = -240;
    tKey.shadow.camera.right = 240;
    tKey.shadow.camera.top = 240;
    tKey.shadow.camera.bottom = -240;
    tKey.shadow.bias = -0.0006;
    trackScene.add(tKey);

    const tHemi = new THREE.HemisphereLight(0xbde0ff, 0x3b5936, 1.35);
    trackScene.add(tHemi);

    const tRim = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    tRim.position.set(-140, 90, -140);
    trackScene.add(tRim);

    // Procedural vertical gradient Sky Dome matching sunlit Alpine Grand Prix atmosphere
    const skyUniforms = {
      topColor: { value: new THREE.Color(0x3f7ec2) },
      bottomColor: { value: new THREE.Color(0xdcebf7) },
    };
    const skyGeo = new THREE.SphereGeometry(780, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.55));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    trackScene.add(skyDome);

    let trackData: TrackData = buildRaceTrack(trackIdRef.current, asphaltTex, grassTex);
    trackData.racingLineGroup.visible = showRacingLineRef.current;
    trackScene.add(trackData.group);

    updateRacingLineRef.current = (visible: boolean) => {
      trackData.racingLineGroup.visible = visible;
    };

    rebuildTrackRef.current = (id: TrackId) => {
      trackScene.remove(trackData.group);
      trackData.dispose();
      trackData = buildRaceTrack(id, asphaltTex, grassTex);
      trackData.racingLineGroup.visible = showRacingLineRef.current;
      trackScene.add(trackData.group);
    };

    updateEnvRef.current = (envId: EnvConditionId) => {
      const e = ENV_CONDITIONS[envId];
      trackScene.background = new THREE.Color(e.skyHex);
      trackScene.fog = new THREE.FogExp2(e.skyHex, e.fogDensity);
      if (envId === 'dry') {
        skyUniforms.topColor.value.setHex(0x3b7dc4);
        skyUniforms.bottomColor.value.setHex(0xdcecf7);
        tKey.color.setHex(0xfff4e0);
        tKey.intensity = 3.1;
      } else if (envId === 'wet') {
        skyUniforms.topColor.value.setHex(0x475569);
        skyUniforms.bottomColor.value.setHex(0x94a3b8);
        tKey.color.setHex(0xe2e8f0);
        tKey.intensity = 1.9;
      } else {
        skyUniforms.topColor.value.setHex(0x5b7fa8);
        skyUniforms.bottomColor.value.setHex(0xf3caa0);
        tKey.color.setHex(0xffe1b5);
        tKey.intensity = 3.2;
      }
    };
    updateEnvRef.current(envRef.current);

    const trackPlayerCar = buildProceduralCar(playerDesignRef.current, contactShadowTex);
    trackScene.add(trackPlayerCar.root);
    carRigTrackPlayerRef.current = trackPlayerCar;

    const trackRivalCar = buildProceduralCar(rivalDesignRef.current, contactShadowTex);
    trackScene.add(trackRivalCar.root);
    carRigTrackRivalRef.current = trackRivalCar;

    // Additional pack rival cars so races show a real GT pack on track!
    const packDefs = AI_RIVALS.slice(1);
    const packCars = packDefs.map((p) => {
      const rig = buildProceduralCar(p.design, contactShadowTex);
      trackScene.add(rig.root);
      return {
        id: p.id,
        name: p.design.name,
        color: p.design.paintHex,
        design: p.design,
        rig,
        dist: 0,
        lat: 0,
        worldX: 0,
        worldZ: 0,
        state: {
          speedMs: 0,
          gear: 0,
          rpm: 1800,
          fuelL: p.design.fuelTank,
          wheelAngle: 0,
          lateralG: 0,
        } as LiveVehicleState,
      };
    });

    // Keyboard input for direct racing control (Arrow Keys / WASD / Space brake)
    const keys = { up: false, down: false, left: false, right: false };
    const clearKeys = () => {
      keys.up = false;
      keys.down = false;
      keys.left = false;
      keys.right = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      const key = e.key;
      if (code === 'ArrowUp' || key === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') {
        keys.up = true;
        if (code === 'ArrowUp' || key === 'ArrowUp') e.preventDefault();
      }
      if (
        code === 'ArrowDown' ||
        key === 'ArrowDown' ||
        code === 'KeyS' ||
        key === 's' ||
        key === 'S' ||
        code === 'Space' ||
        key === ' '
      ) {
        keys.down = true;
        if (code === 'ArrowDown' || key === 'ArrowDown' || code === 'Space' || key === ' ') e.preventDefault();
      }
      if (code === 'ArrowLeft' || key === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') {
        keys.left = true;
        if (code === 'ArrowLeft' || key === 'ArrowLeft') e.preventDefault();
      }
      if (code === 'ArrowRight' || key === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') {
        keys.right = true;
        if (code === 'ArrowRight' || key === 'ArrowRight') e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key;
      if (code === 'ArrowUp' || key === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') keys.up = false;
      if (
        code === 'ArrowDown' ||
        key === 'ArrowDown' ||
        code === 'KeyS' ||
        key === 's' ||
        key === 'S' ||
        code === 'Space' ||
        key === ' '
      ) {
        keys.down = false;
      }
      if (code === 'ArrowLeft' || key === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') keys.left = false;
      if (code === 'ArrowRight' || key === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') keys.right = false;
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);

    // Simulation state
    let pDist = 0;
    let pLat = -2.8;
    let rDist = 0;
    let rLat = 2.8;
    let pState: LiveVehicleState = {
      speedMs: 0,
      gear: 0,
      rpm: 1800,
      fuelL: playerDesignRef.current.fuelTank,
      wheelAngle: 0,
      lateralG: 0,
    };
    let rState: LiveVehicleState = {
      speedMs: 0,
      gear: 0,
      rpm: 1800,
      fuelL: rivalDesignRef.current.fuelTank,
      wheelAngle: 0,
      lateralG: 0,
    };
    let raceClock = 0;
    let countdownTimer = 0;
    let finished = false;
    let playerFinishTime = 0;
    let rivalFinishTime = 0;
    let pTopSpeed = 0;
    let rTopSpeed = 0;
    let pCornerSamples: number[] = [];
    let rCornerSamples: number[] = [];
    let pZeroTo100: number | null = null;
    let rZeroTo100: number | null = null;
    let lastTelemetryPush = 0;
    let pPitch = 0;
    let pRoll = 0;
    let rPitch = 0;
    let smoothSteer = 0;

    const positionCarOnTrack = (
      rig: CarModelRig,
      dist: number,
      lat: number,
      wheelAngle: number,
      steerRad: number,
      outPos?: THREE.Vector3,
      outTan?: THREE.Vector3
    ) => {
      const p = outPos || _pos;
      const t = outTan || _tan;
      trackData.sampleAtDistance(dist, lat, p, t);
      rig.root.position.set(p.x, 0.04, p.z);
      // Car faces local -Z, so orient local +Z opposite to tangent
      rig.root.lookAt(p.x - t.x * 10, 0.04, p.z - t.z * 10);
      rig.setWheelRotation(wheelAngle, steerRad);
    };

    const resetSession = () => {
      pDist = 0;
      pLat = modeRef.current === 'race' ? -2.8 : 0;
      rDist = 0;
      rLat = 2.8;
      pState = {
        speedMs: 0,
        gear: 0,
        rpm: 1800,
        fuelL: playerDesignRef.current.fuelTank,
        wheelAngle: 0,
        lateralG: 0,
        longitudinalG: 0,
      };
      rState = {
        speedMs: 0,
        gear: 0,
        rpm: 1800,
        fuelL: rivalDesignRef.current.fuelTank,
        wheelAngle: 0,
        lateralG: 0,
        longitudinalG: 0,
      };
      raceClock = 0;
      countdownTimer = modeRef.current === 'race' ? 2.4 : 0;
      finished = false;
      playerFinishTime = 0;
      rivalFinishTime = 0;
      pTopSpeed = 0;
      rTopSpeed = 0;
      pCornerSamples = [];
      rCornerSamples = [];
      pZeroTo100 = null;
      rZeroTo100 = null;

      trackRivalCar.root.visible = modeRef.current === 'race';
      packCars.forEach((pc, idx) => {
        pc.dist = idx === 0 ? 12 : 24;
        pc.lat = idx === 0 ? -3.2 : 3.2;
        pc.state = {
          speedMs: 0,
          gear: 0,
          rpm: 1800,
          fuelL: pc.design.fuelTank,
          wheelAngle: 0,
          lateralG: 0,
        };
        pc.rig.root.visible = modeRef.current === 'race';
        positionCarOnTrack(pc.rig, pc.dist, pc.lat, 0, 0);
      });
      positionCarOnTrack(trackPlayerCar, pDist, pLat, 0, 0, _pos, _tan);
      positionCarOnTrack(trackRivalCar, rDist, rLat, 0, 0);

      // Snap chase camera cleanly behind player car on reset
      camera.position.set(_pos.x - _tan.x * 10.5, 3.85, _pos.z - _tan.z * 10.5);
      _camTarget.set(_pos.x + _tan.x * 12, 0.85, _pos.z + _tan.z * 12);
      camera.lookAt(_camTarget);
    };

    resetSessionRef.current = resetSession;
    resetSession();

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Pre-warm shaders on GPU devices
    if (!isSoftwareGl) {
      renderer.compile(garageScene, camera);
    }

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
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
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      elapsed += dt;

      const curMode = modeRef.current;

      if (curMode === 'garage') {
        if (presetActiveRef.current) {
          const preset = CAMERA_PRESETS[cameraPresetRef.current];
          camera.position.x = THREE.MathUtils.damp(camera.position.x, preset.pos.x, 5.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, preset.pos.y, 5.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, preset.pos.z, 5.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, preset.target.x, 6.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, preset.target.y, 6.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, preset.target.z, 6.5, dt);
        }
        controls.update();

        // Subtle living wheel spin & airflow animation in the wind tunnel
        garageCar.setWheelRotation(elapsed * 1.4, 0);
        if (showAirflowRef.current) {
          updateAirflowGeometry(playerDesignRef.current, elapsed);
        }
        camera.fov = THREE.MathUtils.damp(camera.fov, 44, 6, dt);
        camera.updateProjectionMatrix();

        renderer.render(garageScene, camera);
      } else {
        // Track / Race Simulation
        const activeLaps = Math.max(1, totalLapsRef.current || TOTAL_RACE_LAPS);
        const totalRaceDist = trackData.length * activeLaps;
        const pRadius = trackData.getTurnRadiusAtDistance(pDist);
        const rRadius = trackData.getTurnRadiusAtDistance(rDist);

        // Countdown phase
        if (countdownTimer > 0) {
          countdownTimer = Math.max(0, countdownTimer - dt);
        } else if (!finished) {
          raceClock += dt;
        }

        const go = countdownTimer <= 0 && !finished;
        let pThrottle = 0;
        let pBrake = 0;
        let steerInput = 0;

        if (go) {
          if (autoDriveTestRef.current) {
            // Optional AI Auto-Pilot obeys real corner physics braking lookahead
            const aheadRadius = trackData.getTurnRadiusAtDistance(pDist + 38);
            pThrottle = 1.0;
            pBrake = 0;
            if (Number.isFinite(aheadRadius) && aheadRadius < 68 && pState.speedMs > 36) {
              pThrottle = 0.2;
              pBrake = 0.68;
            }
          } else {
            const touch = touchInputRef?.current;
            pThrottle = keys.up || touch?.up ? 1.0 : 0.0;
            pBrake = keys.down || touch?.down ? 1.0 : 0.0;
            if (keys.left || touch?.left) steerInput -= 1;
            if (keys.right || touch?.right) steerInput += 1;
          }
        } else if (finished) {
          pThrottle = 0;
          pBrake = 0.35;
        }

        // Smooth manual steering & speed-aware lateral tracking along track
        smoothSteer = THREE.MathUtils.damp(smoothSteer, steerInput, 12, dt);
        if (go && !autoDriveTestRef.current) {
          const speedFactor = Math.min(1, pState.speedMs / 5.5);
          pLat = THREE.MathUtils.clamp(
            pLat + smoothSteer * 11.0 * speedFactor * dt,
            -trackData.width / 2 + 1.8,
            trackData.width / 2 - 1.8
          );
        }

        const pAero = stepVehicleLongitudinal(pState, playerDesignRef.current, pThrottle, pBrake, pRadius, dt, envRef.current);
        pDist += pState.speedMs * dt;
        const pSpeedKmh = pState.speedMs * 3.6;
        if (pSpeedKmh > pTopSpeed) pTopSpeed = pSpeedKmh;
        if (pZeroTo100 === null && pSpeedKmh >= 100) pZeroTo100 = Number(raceClock.toFixed(2));
        if (Number.isFinite(pRadius) && pRadius < 90 && pSpeedKmh > 30) {
          pCornerSamples.push(pSpeedKmh);
        }

        // Rival car in Race mode
        let rSpeedKmh = 0;
        if (curMode === 'race') {
          let rThrottle = 0;
          let rBrake = 0;
          if (go || (finished && rivalFinishTime === 0)) {
            const aheadR = trackData.getTurnRadiusAtDistance(rDist + 38);
            rThrottle = 1.0;
            if (Number.isFinite(aheadR) && aheadR < 68 && rState.speedMs > 36) {
              rThrottle = 0.22;
              rBrake = 0.65;
            }
          } else if (rivalFinishTime > 0) {
            rBrake = 0.35;
          }
          stepVehicleLongitudinal(rState, rivalDesignRef.current, rThrottle, rBrake, rRadius, dt, envRef.current);
          rDist += rState.speedMs * dt;
          rSpeedKmh = rState.speedMs * 3.6;
          if (rSpeedKmh > rTopSpeed) rTopSpeed = rSpeedKmh;
          if (rZeroTo100 === null && rSpeedKmh >= 100) rZeroTo100 = Number(raceClock.toFixed(2));
          if (Number.isFinite(rRadius) && rRadius < 90 && rSpeedKmh > 30) {
            rCornerSamples.push(rSpeedKmh);
          }

          if (pDist >= totalRaceDist && playerFinishTime === 0) {
            playerFinishTime = raceClock;
            finished = true;
            const remainingR = Math.max(0, totalRaceDist - rDist);
            const avgRSpeed = Math.max(18, rDist / Math.max(0.5, raceClock));
            rivalFinishTime = rivalFinishTime > 0 ? rivalFinishTime : raceClock + remainingR / avgRSpeed;

            const pStats = computeCarStats(playerDesignRef.current, envRef.current);
            const rStats = computeCarStats(rivalDesignRef.current, envRef.current);
            const avgPCorner =
              pCornerSamples.length > 0
                ? Math.round(pCornerSamples.reduce((a, b) => a + b, 0) / pCornerSamples.length)
                : pStats.cornerSpeedR60Kmh;
            const avgRCorner =
              rCornerSamples.length > 0
                ? Math.round(rCornerSamples.reduce((a, b) => a + b, 0) / rCornerSamples.length)
                : rStats.cornerSpeedR60Kmh;

            const won = playerFinishTime <= rivalFinishTime;
            onRaceFinishRef.current({
              id: `race_${Date.now()}`,
              timestamp: Date.now(),
              trackName: trackData.name,
              playerName: playerDesignRef.current.name,
              rivalName: rivalDesignRef.current.name,
              playerTimeS: Number(playerFinishTime.toFixed(2)),
              rivalTimeS: Number(rivalFinishTime.toFixed(2)),
              won,
              marginS: Number(Math.abs(rivalFinishTime - playerFinishTime).toFixed(2)),
              playerTopSpeedKmh: Math.round(pTopSpeed),
              rivalTopSpeedKmh: Math.round(rTopSpeed),
              playerAvgCornerKmh: avgPCorner,
              rivalAvgCornerKmh: avgRCorner,
              playerZeroTo100S: pZeroTo100 ?? pStats.zeroTo100s,
              rivalZeroTo100S: rZeroTo100 ?? rStats.zeroTo100s,
              playerFuelLeftPct: Math.round((pState.fuelL / Math.max(1, playerDesignRef.current.fuelTank)) * 100),
              playerDesign: { ...playerDesignRef.current },
              rivalDesign: { ...rivalDesignRef.current },
              playerStats: pStats,
              rivalStats: rStats,
              insights: generateOptimizationInsights(playerDesignRef.current, pStats),
            });
          } else if (rDist >= totalRaceDist && rivalFinishTime === 0) {
            rivalFinishTime = raceClock;
          }
        }

        // Negative sign matches car local -Z forward so Left turns front wheels Left
        const steerAngle = -smoothSteer * 0.34;
        positionCarOnTrack(trackPlayerCar, pDist, pLat, pState.wheelAngle, steerAngle, _pos, _tan);

        // Dynamic suspension: braking dive, acceleration squat, cornering roll, road heave
        const targetPitch = pBrake * 0.036 - pThrottle * Math.min(0.024, 0.018 + (pState.speedMs > 5 ? 0.004 : 0));
        const targetRoll = -smoothSteer * Math.min(0.058, pState.speedMs * 0.0012);
        const roadHeave = pState.speedMs > 1 ? Math.sin(pDist * 1.15) * Math.min(0.012, pState.speedMs * 0.00025) : 0;
        pPitch = THREE.MathUtils.damp(pPitch, targetPitch, 9, dt);
        pRoll = THREE.MathUtils.damp(pRoll, targetRoll, 10, dt);
        trackPlayerCar.setSuspension(pPitch, pRoll, roadHeave);
        trackPlayerCar.setBraking(pBrake);

        const playerWorldX = _pos.x;
        const playerWorldZ = _pos.z;
        let rivalWorldX = 0;
        let rivalWorldZ = 0;
        if (curMode === 'race') {
          // Vehicle-to-vehicle collision detection & lateral separation with main rival
          const dLong = Math.abs(pDist - rDist);
          const dLat = pLat - rLat;
          if (dLong < 4.5 && Math.abs(dLat) < 2.15) {
            const pushDir = dLat >= 0 ? 1 : -1;
            const overlap = 2.15 - Math.abs(dLat);
            pLat = THREE.MathUtils.clamp(
              pLat + pushDir * overlap * 0.55,
              -trackData.width / 2 + 1.8,
              trackData.width / 2 - 1.8
            );
            pState.speedMs = Math.max(0, pState.speedMs - 3.2 * dt);
          }

          positionCarOnTrack(trackRivalCar, rDist, rLat, rState.wheelAngle, 0, _lookTarget);
          rPitch = THREE.MathUtils.damp(rPitch, 0, 8, dt);
          trackRivalCar.setSuspension(rPitch, 0, rState.speedMs > 1 ? Math.sin(rDist * 1.1) * 0.006 : 0);
          trackRivalCar.setBraking(0);
          rivalWorldX = _lookTarget.x;
          rivalWorldZ = _lookTarget.z;

          // Step additional pack rival cars with collision checks
          for (const pc of packCars) {
            const pcRad = trackData.getTurnRadiusAtDistance(pc.dist);
            let pT = 0;
            let pB = 0;
            if (go) {
              const ahead = trackData.getTurnRadiusAtDistance(pc.dist + 38);
              pT = 0.98;
              if (Number.isFinite(ahead) && ahead < 68 && pc.state.speedMs > 34) {
                pT = 0.25;
                pB = 0.62;
              }
            }
            stepVehicleLongitudinal(pc.state, pc.design, pT, pB, pcRad, dt, envRef.current);
            pc.dist += pc.state.speedMs * dt;

            const pdLong = Math.abs(pDist - pc.dist);
            const pdLat = pLat - pc.lat;
            if (pdLong < 4.5 && Math.abs(pdLat) < 2.15) {
              const pushDir = pdLat >= 0 ? 1 : -1;
              const overlap = 2.15 - Math.abs(pdLat);
              pLat = THREE.MathUtils.clamp(
                pLat + pushDir * overlap * 0.5,
                -trackData.width / 2 + 1.8,
                trackData.width / 2 - 1.8
              );
              pState.speedMs = Math.max(0, pState.speedMs - 2.8 * dt);
            }

            positionCarOnTrack(pc.rig, pc.dist, pc.lat, pc.state.wheelAngle, 0, _lookTarget);
            pc.rig.setSuspension(pB * 0.025 - pT * 0.012, 0, pc.state.speedMs > 1 ? Math.sin(pc.dist * 1.1) * 0.005 : 0);
            pc.rig.setBraking(pB);
            pc.worldX = _lookTarget.x;
            pc.worldZ = _lookTarget.z;
          }
        }

        // Dynamic camera mode (chase, cockpit, hood, aerial)
        _right.crossVectors(_tan, _up).normalize();
        const camMode = raceCameraRef.current;
        if (camMode === 'cockpit') {
          _camDesired.set(
            playerWorldX + _tan.x * 1.15,
            1.18,
            playerWorldZ + _tan.z * 1.15
          );
          _lookTarget.set(playerWorldX + _tan.x * 36, 0.92, playerWorldZ + _tan.z * 36);
        } else if (camMode === 'hood') {
          _camDesired.set(
            playerWorldX + _tan.x * 0.9,
            1.45,
            playerWorldZ + _tan.z * 0.9
          );
          _lookTarget.set(playerWorldX + _tan.x * 26, 1.05, playerWorldZ + _tan.z * 26);
        } else if (camMode === 'aerial') {
          _camDesired.set(
            playerWorldX - _tan.x * 16,
            46,
            playerWorldZ - _tan.z * 16
          );
          _lookTarget.set(playerWorldX + _tan.x * 8, 0, playerWorldZ + _tan.z * 8);
        } else {
          const followDist = 9.4 + Math.min(2.4, pState.speedMs * 0.028);
          const followHeight = 3.35 + Math.min(0.85, pState.speedMs * 0.01);
          _camDesired.set(
            playerWorldX - _tan.x * followDist + _right.x * steerInput * 0.7,
            followHeight,
            playerWorldZ - _tan.z * followDist + _right.z * steerInput * 0.7
          );
          _lookTarget.set(playerWorldX + _tan.x * 12, 0.85, playerWorldZ + _tan.z * 12);
        }

        const isFp = camMode === 'hood' || camMode === 'cockpit';
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, isFp ? 18 : 7.8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, isFp ? 18 : 7.8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, isFp ? 18 : 7.8, dt);

        _camTarget.x = THREE.MathUtils.damp(_camTarget.x, _lookTarget.x, isFp ? 20 : 9.5, dt);
        _camTarget.y = THREE.MathUtils.damp(_camTarget.y, _lookTarget.y, isFp ? 20 : 9.5, dt);
        _camTarget.z = THREE.MathUtils.damp(_camTarget.z, _lookTarget.z, isFp ? 20 : 9.5, dt);
        camera.lookAt(_camTarget);

        const targetFov = camMode === 'aerial' ? 50 : camMode === 'cockpit' ? 58 + Math.min(10, (pSpeedKmh / 280) * 10) : 48 + Math.min(14, (pSpeedKmh / 280) * 14);
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, dt);
        camera.updateProjectionMatrix();

        // Throttle telemetry updates to ~12 Hz to keep React ultra-snappy
        if (now - lastTelemetryPush > 80) {
          lastTelemetryPush = now;
          const lap = Math.min(activeLaps, Math.floor(pDist / trackData.length) + 1);
          const avgSpeed = Math.max(12, pState.speedMs, rState.speedMs);
          const gapS = (rDist - pDist) / avgSpeed;

          const entries = [
            { id: 'player', name: playerDesignRef.current.name, color: playerDesignRef.current.paintHex, dist: pDist, isPlayer: true },
            ...(curMode === 'race'
              ? [
                  { id: 'rival', name: rivalDesignRef.current.name, color: rivalDesignRef.current.paintHex, dist: rDist, isPlayer: false },
                  ...packCars.map((pc) => ({ id: pc.id, name: pc.name, color: pc.color, dist: pc.dist, isPlayer: false })),
                ]
              : []),
          ].sort((a, b) => b.dist - a.dist);

          const leadDist = entries[0].dist;
          const standings: RaceStanding[] = entries.map((e, i) => ({
            id: e.id,
            name: e.name,
            color: e.color,
            isPlayer: e.isPlayer,
            position: i + 1,
            gapS: i === 0 ? 0 : Number(((leadDist - e.dist) / avgSpeed).toFixed(2)),
          }));
          const playerPos = standings.find((s) => s.isPlayer)?.position ?? 1;

          onTelemetryRef.current({
            speedKmh: Math.round(pSpeedKmh),
            rpm: Math.round(pState.rpm),
            gear: pState.gear + 1,
            fuelPct: Math.round((pState.fuelL / Math.max(1, playerDesignRef.current.fuelTank)) * 100),
            downforceN: Math.round(pAero.downforceN),
            dragN: Math.round(pAero.dragN),
            lateralG: Number(pState.lateralG.toFixed(2)),
            longitudinalG: Number((pState.longitudinalG ?? 0).toFixed(2)),
            throttle: pThrottle,
            brake: pBrake,
            steerInput,
            lap,
            totalLaps: activeLaps,
            progressPct: Math.min(100, Math.round((pDist / totalRaceDist) * 100)),
            elapsedS: Number(raceClock.toFixed(3)),
            gapS: Number(gapS.toFixed(2)),
            position: playerPos,
            totalCars: entries.length,
            rivalSpeedKmh: Math.round(rSpeedKmh),
            racing: go,
            countdown: Math.ceil(countdownTimer),
            finished,
            zeroTo100Measured: pZeroTo100,
            topSpeedMeasured: Math.round(pTopSpeed),
            playerXY: trackData.minimap.projectPoint(playerWorldX, playerWorldZ),
            rivalXY: trackData.minimap.projectPoint(rivalWorldX, rivalWorldZ),
            rivalsXY: curMode === 'race'
              ? [
                  { xy: trackData.minimap.projectPoint(rivalWorldX, rivalWorldZ), color: rivalDesignRef.current.paintHex },
                  ...packCars.map((pc) => ({ xy: trackData.minimap.projectPoint(pc.worldX, pc.worldZ), color: pc.color })),
                ]
              : [],
            standings,
            cornerRadius: Number.isFinite(pRadius) ? pRadius : null,
          });
        }

        renderer.render(trackScene, camera);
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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      garageCar.dispose();
      trackPlayerCar.dispose();
      trackRivalCar.dispose();
      packCars.forEach((pc) => pc.rig.dispose());
      trackData.dispose();
      contactShadowTex.dispose();
      garageFloorTex.dispose();
      asphaltTex.dispose();
      grassTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      tabIndex={0}
      onPointerDown={() => mountRef.current?.focus()}
      className="w-full h-full relative overflow-hidden outline-none"
    />
  );
};
