import * as THREE from 'three';

export type WorldBiomeId =
  | 'city'
  | 'mountain'
  | 'forest'
  | 'desert'
  | 'coastal'
  | 'circuit'
  | 'engineering'
  | 'mathzone';

export interface WorldZoneMarker {
  id: string;
  name: string;
  biome: WorldBiomeId;
  x: number;
  z: number;
  radius: number;
  color: string;
  actionLabel: string;
  targetScreen: 'builder' | 'math' | 'racing' | 'test' | 'tuning' | 'mission' | 'multiplayer';
  description: string;
}

export interface WorldCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TrafficCruiser {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  pos: number;
  speed: number;
  limit: number;
}

export interface WorldStuntRamp {
  id: string;
  name: string;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  length: number;
  height: number;
  boostMultiplier: number;
}

export const WORLD_STUNT_RAMPS: WorldStuntRamp[] = [
  {
    id: 'ramp-metro-skyline',
    name: 'Metro Skyline Mega Ramp',
    x: 0,
    z: -70,
    rotationY: 0,
    width: 12,
    length: 16,
    height: 3.8,
    boostMultiplier: 1.5,
  },
  {
    id: 'ramp-desert-strip',
    name: 'Mojave Supersonic Ramp',
    x: -260,
    z: 180,
    rotationY: Math.PI,
    width: 12,
    length: 18,
    height: 4.4,
    boostMultiplier: 1.6,
  },
  {
    id: 'ramp-coastal-crest',
    name: 'Coastal Cliff Jump Ramp',
    x: 230,
    z: 210,
    rotationY: -Math.PI / 2,
    width: 11,
    length: 15,
    height: 3.9,
    boostMultiplier: 1.5,
  },
  {
    id: 'ramp-proving-ground',
    name: 'Proving Ground Stunt Wedge',
    x: 0,
    z: 200,
    rotationY: Math.PI,
    width: 12,
    length: 17,
    height: 4.0,
    boostMultiplier: 1.55,
  },
];

export const WORLD_HALF_EXTENT = 540;

export const OPEN_WORLD_ZONES: WorldZoneMarker[] = [
  {
    id: 'zone-garage',
    name: 'Dealership & Car Workshop',
    biome: 'city',
    x: 0,
    z: 36,
    radius: 16,
    color: '#38bdf8',
    actionLabel: 'Enter 3D Workshop',
    targetScreen: 'builder',
    description: 'Construct & customize all 10 vehicle systems in 3D.',
  },
  {
    id: 'zone-city-race',
    name: 'Metro Street Circuit',
    biome: 'circuit',
    x: 165,
    z: 0,
    radius: 16,
    color: '#f97316',
    actionLabel: 'Start Street Race',
    targetScreen: 'racing',
    description: 'High-speed championship race against AI supercars.',
  },
  {
    id: 'zone-math-calc',
    name: 'Mountain Trig & Calculus Peak',
    biome: 'mountain',
    x: -250,
    z: -240,
    radius: 18,
    color: '#a855f7',
    actionLabel: 'Launch Math Challenge',
    targetScreen: 'math',
    description: 'Mountain hairpin trigonometry & elevation derivatives.',
  },
  {
    id: 'zone-forest',
    name: 'Redwood Vector Reserve',
    biome: 'forest',
    x: 245,
    z: -230,
    radius: 18,
    color: '#22c55e',
    actionLabel: 'Solve Vector Trails',
    targetScreen: 'math',
    description: 'Navigate forested bends using drift & resultant vectors.',
  },
  {
    id: 'zone-desert',
    name: 'Mojave Drag & Integration Strip',
    biome: 'desert',
    x: -260,
    z: 245,
    radius: 18,
    color: '#f59e0b',
    actionLabel: 'Open Dyno & Tuning',
    targetScreen: 'tuning',
    description: 'Long high-speed desert salt flats for top-speed runs.',
  },
  {
    id: 'zone-coastal',
    name: 'Pacific Coastal Highway',
    biome: 'coastal',
    x: 255,
    z: 250,
    radius: 18,
    color: '#06b6d4',
    actionLabel: 'Coastal Time Trial',
    targetScreen: 'test',
    description: 'Sweeping oceanfront curves & high-speed suspension test.',
  },
  {
    id: 'zone-eng',
    name: 'Engineering Proving Ground',
    biome: 'engineering',
    x: 0,
    z: 240,
    radius: 20,
    color: '#38bdf8',
    actionLabel: 'Test Track & Telemetry',
    targetScreen: 'test',
    description: 'Skidpad & braking distance verification facility.',
  },
  {
    id: 'zone-math-hub',
    name: 'MathVerse Academy Arena',
    biome: 'mathzone',
    x: -140,
    z: -15,
    radius: 16,
    color: '#a855f7',
    actionLabel: 'Open Math Workspace',
    targetScreen: 'math',
    description: '10-branch mathematics laboratory & timed driving quiz.',
  },
];

export function getBiomeAt(x: number, z: number): WorldBiomeId {
  if (Math.hypot(x - 165, z) < 95) return 'circuit';
  if (Math.hypot(x, z - 240) < 80) return 'engineering';
  if (Math.hypot(x + 140, z + 15) < 60) return 'mathzone';
  if (Math.abs(x) < 135 && Math.abs(z) < 135) return 'city';
  if (x < 0 && z < 0) return 'mountain';
  if (x >= 0 && z < 0) return 'forest';
  if (x < 0 && z >= 0) return 'desert';
  return 'coastal';
}

export function getBiomeGripMultiplier(biome: WorldBiomeId): number {
  switch (biome) {
    case 'desert':
      return 0.86;
    case 'mountain':
      return 0.94;
    case 'coastal':
      return 0.98;
    case 'forest':
      return 0.92;
    default:
      return 1.0;
  }
}

export interface BuiltOpenWorld {
  root: THREE.Group;
  colliders: WorldCollider[];
  traffic: TrafficCruiser[];
  zoneBeacons: THREE.Mesh[];
  waypointBeam: THREE.Mesh;
  rainPoints: THREE.Points;
  ramps: WorldStuntRamp[];
  update: (t: number, dt: number, weather: 'dry' | 'rain' | 'sandstorm', playerX: number, playerZ: number) => void;
  setWaypoint: (x: number, z: number) => void;
  dispose: () => void;
}

export function buildOpenWorldMap(highDetail: boolean): BuiltOpenWorld {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const traffic: TrafficCruiser[] = [];
  const zoneBeacons: THREE.Mesh[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // 1. Multi-biome ground quadrants + central asphalt apron + ocean plane
  const groundMatCity = trackMat(new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.92 }));
  const groundMatMountain = trackMat(new THREE.MeshStandardMaterial({ color: 0x26323f, roughness: 0.94 }));
  const groundMatForest = trackMat(new THREE.MeshStandardMaterial({ color: 0x183022, roughness: 0.94 }));
  const groundMatDesert = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5b3a, roughness: 0.96 }));
  const groundMatCoast = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c4b4e, roughness: 0.9 }));
  const oceanMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x074b78, roughness: 0.18, metalness: 0.55 })
  );

  const quadGeo = trackGeo(new THREE.PlaneGeometry(560, 560));
  quadGeo.rotateX(-Math.PI / 2);

  const qNW = new THREE.Mesh(quadGeo, groundMatMountain);
  qNW.position.set(-280, -0.04, -280);
  root.add(qNW);

  const qNE = new THREE.Mesh(quadGeo, groundMatForest);
  qNE.position.set(280, -0.04, -280);
  root.add(qNE);

  const qSW = new THREE.Mesh(quadGeo, groundMatDesert);
  qSW.position.set(-280, -0.04, 280);
  root.add(qSW);

  const qSE = new THREE.Mesh(quadGeo, groundMatCoast);
  qSE.position.set(280, -0.04, 280);
  root.add(qSE);

  const cityBase = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(290, 290)), groundMatCity);
  cityBase.rotation.x = -Math.PI / 2;
  cityBase.position.set(0, -0.02, 0);
  root.add(cityBase);

  // Coastal Ocean Bay in far South-East
  const ocean = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(420, 420)), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(430, -0.18, 430);
  root.add(ocean);

  // 2. Arterial Highways & Intersections connecting all 9 World Regions
  const roadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.78 }));
  const lineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const orangeLineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));

  const addRoadSegment = (cx: number, cz: number, length: number, width: number, horizontal: boolean) => {
    const geo = trackGeo(new THREE.PlaneGeometry(horizontal ? length : width, horizontal ? width : length));
    geo.rotateX(-Math.PI / 2);
    const road = new THREE.Mesh(geo, roadMat);
    road.position.set(cx, 0.015, cz);
    root.add(road);

    const stripeGeo = trackGeo(
      new THREE.PlaneGeometry(horizontal ? length - 4 : 0.45, horizontal ? 0.45 : length - 4)
    );
    stripeGeo.rotateX(-Math.PI / 2);
    const stripe = new THREE.Mesh(stripeGeo, lineMat);
    stripe.position.set(cx, 0.022, cz);
    root.add(stripe);
  };

  // Main N-S & E-W Highways + Biome Loop Ring
  addRoadSegment(0, 0, 960, 22, true);
  addRoadSegment(0, 0, 960, 22, false);
  for (const offset of [-110, 110, -250, 250]) {
    addRoadSegment(0, offset, 760, 14, true);
    addRoadSegment(offset, 0, 760, 14, false);
  }

  // East Circuit Loop & South Engineering Skidpad Ring
  const circuitRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(56, 74, 48)), roadMat);
  circuitRing.rotation.x = -Math.PI / 2;
  circuitRing.position.set(165, 0.02, 0);
  root.add(circuitRing);

  const skidpad = new THREE.Mesh(trackGeo(new THREE.RingGeometry(24, 52, 40)), roadMat);
  skidpad.rotation.x = -Math.PI / 2;
  skidpad.position.set(0, 0.02, 240);
  root.add(skidpad);

  const skidpadLine = new THREE.Mesh(trackGeo(new THREE.RingGeometry(37.5, 38.5, 40)), orangeLineMat);
  skidpadLine.rotation.x = -Math.PI / 2;
  skidpadLine.position.set(0, 0.03, 240);
  root.add(skidpadLine);

  // 3. Drivable Mountain Tunnel (NW Quadrant on Z=-250 avenue)
  const tunnelArchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 }));
  const tunnelGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const tunnelRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58, 1.5, 22)), tunnelArchMat);
  tunnelRoof.position.set(-180, 9.2, -250);
  root.add(tunnelRoof);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58, 9, 2.2)), tunnelArchMat);
    wall.position.set(-180, 4.5, -250 + side * 10);
    root.add(wall);
    colliders.push({
      minX: -209,
      maxX: -151,
      minZ: -250 + side * 10 - 1.4,
      maxZ: -250 + side * 10 + 1.4,
    });
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 0.25, 0.3)), tunnelGlowMat);
    strip.position.set(-180, 6.8, -250 + side * 8.6);
    root.add(strip);
  }

  // 4. Metropolitan City Skyscrapers (Instanced with procedural lit window facade + colliders)
  const facadeCanvas = document.createElement('canvas');
  facadeCanvas.width = 128;
  facadeCanvas.height = 256;
  const fctx = facadeCanvas.getContext('2d');
  if (fctx) {
    fctx.fillStyle = '#1b2b44';
    fctx.fillRect(0, 0, 128, 256);
    for (let row = 8; row < 248; row += 16) {
      for (let col = 8; col < 120; col += 16) {
        const lit = ((row * 7 + col * 13) % 11) > 2;
        fctx.fillStyle = lit
          ? (row + col) % 32 === 0
            ? '#f59e0b'
            : '#7dd3fc'
          : '#0f1b2e';
        fctx.fillRect(col, row, 10, 10);
      }
    }
  }
  const facadeTex = new THREE.CanvasTexture(facadeCanvas);
  facadeTex.wrapS = THREE.RepeatWrapping;
  facadeTex.wrapT = THREE.RepeatWrapping;
  facadeTex.colorSpace = THREE.SRGBColorSpace;

  const bldgGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const bldgMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: facadeTex,
      emissive: new THREE.Color(0x60a5fa),
      emissiveMap: facadeTex,
      emissiveIntensity: 0.42,
      metalness: 0.3,
      roughness: 0.45,
    })
  );
  const bldgPositions: { x: number; z: number; w: number; h: number; d: number; color: number }[] = [];
  const citySlots = [-68, -38, 38, 68];
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (const sx of citySlots) {
    for (const sz of citySlots) {
      // Keep hero landmark & garage blocks clear
      if (Math.abs(sx) < 42 && sz === 38) continue;
      if (sx === -68 && sz === -68) continue; // Hero Skyline Prism Tower
      if (sx === 68 && sz === -68) continue; // Hero Shopping Mall
      if (sx === -68 && sz === 68) continue; // Hero Residential Block
      if (sx === 68 && sz === 68) continue; // Hero Central Fountain Park neighbor
      if (sx === 38 && sz === 68) continue; // Hero Central Fountain Park
      const w = 16 + rand() * 8;
      const d = 16 + rand() * 8;
      const h = 18 + rand() * 44;
      const palette = [0x93c5fd, 0xc4b5fd, 0x7dd3fc, 0xfdba74];
      bldgPositions.push({ x: sx, z: sz, w, h, d, color: palette[Math.floor(rand() * palette.length)] });
      colliders.push({ minX: sx - w / 2, maxX: sx + w / 2, minZ: sz - d / 2, maxZ: sz + d / 2 });
    }
  }
  const bldgInst = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgPositions.length);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  bldgPositions.forEach((b, i) => {
    dummy.position.set(b.x, b.h / 2, b.z);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    bldgInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(b.color);
    bldgInst.setColorAt(i, cTmp);
  });
  bldgInst.instanceMatrix.needsUpdate = true;
  if (bldgInst.instanceColor) bldgInst.instanceColor.needsUpdate = true;
  bldgInst.computeBoundingSphere();
  root.add(bldgInst);

  // 4B. Expanded Hero 3D City & Math Landmarks (Composite Multi-Part Groups)
  const whiteLineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const yellowAccentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.72 }));
  const concreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 }));
  const glassCyanMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.16, metalness: 0.45, emissive: 0x0284c7, emissiveIntensity: 0.32 }));
  const roofGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
  const redCrossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35, roughness: 0.4 }));

  // A) Central Circle Roundabout at (0, -56) - R=18m, inner r=9m
  {
    const rb = new THREE.Group();
    rb.position.set(0, 0, -56);
    const outerAsphalt = new THREE.Mesh(trackGeo(new THREE.RingGeometry(8.5, 18.5, 44)), roadMat);
    outerAsphalt.rotation.x = -Math.PI / 2;
    outerAsphalt.position.y = 0.025;
    const laneRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(13.2, 13.7, 44)), whiteLineMat);
    laneRing.rotation.x = -Math.PI / 2;
    laneRing.position.y = 0.032;
    const island = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(8.4, 36)), roofGreenMat);
    island.rotation.x = -Math.PI / 2;
    island.position.y = 0.04;
    const curb = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.5, 0.36, 8, 36)), concreteMat);
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.22;
    const centerPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 2.2, 8, 16)), glassCyanMat);
    centerPillar.position.y = 4;
    rb.add(outerAsphalt, laneRing, island, curb, centerPillar);
    root.add(rb);
    colliders.push({ minX: -5, maxX: 5, minZ: -61, maxZ: -51 });
  }

  // B) East Metro Truss Bridge at (62, 0) - 36m span, 18m clear roadway, 9m truss height
  {
    const br = new THREE.Group();
    br.position.set(62, 0, 0);
    const beamGeo = trackGeo(new THREE.BoxGeometry(36, 0.9, 1.1));
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.65, 12.6, 0.65));
    const crossGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.85, 20.8));
    for (const sideZ of [-10.2, 10.2]) {
      const topChord = new THREE.Mesh(beamGeo, orangeLineMat);
      topChord.position.set(0, 9.0, sideZ);
      const botChord = new THREE.Mesh(beamGeo, steelMat);
      botChord.position.set(0, 0.45, sideZ);
      br.add(topChord, botChord);
      for (const bx of [-13.5, -4.5, 4.5, 13.5]) {
        const diagA = new THREE.Mesh(strutGeo, steelMat);
        diagA.position.set(bx, 4.7, sideZ);
        diagA.rotation.z = bx === -13.5 || bx === 4.5 ? -Math.PI / 4 : Math.PI / 4;
        br.add(diagA);
      }
      colliders.push({ minX: 44, maxX: 80, minZ: sideZ - 1.1, maxZ: sideZ + 1.1 });
    }
    for (const cx of [-16, 0, 16]) {
      const topTie = new THREE.Mesh(crossGeo, steelMat);
      topTie.position.set(cx, 9.2, 0);
      br.add(topTie);
    }
    root.add(br);
  }

  // C) Hero Skyline Prism Tower at (-68, -68) - 22 x 64 x 22 m
  {
    const tw = new THREE.Group();
    tw.position.set(-68, 0, -68);
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 46, 22)), bldgMat);
    base.position.y = 23;
    const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15, 18, 15)), glassCyanMat);
    upper.position.y = 55;
    const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 1.2, 10, 12)), yellowAccentMat);
    spire.position.y = 69;
    tw.add(base, upper, spire);
    root.add(tw);
    colliders.push({ minX: -79, maxX: -57, minZ: -79, maxZ: -57 });
  }

  // D) North Express Railway Crossing at (0, -110) - Parallel steel tracks & gantry
  {
    const rw = new THREE.Group();
    rw.position.set(0, 0, -110);
    const railGeo = trackGeo(new THREE.BoxGeometry(160, 0.14, 0.28));
    const railN = new THREE.Mesh(railGeo, steelMat);
    railN.position.set(0, 0.06, -1.2);
    const railS = new THREE.Mesh(railGeo, steelMat);
    railS.position.set(0, 0.06, 1.2);
    rw.add(railN, railS);
    const postGeo = trackGeo(new THREE.BoxGeometry(0.9, 7, 0.9));
    for (const px of [-12.5, 12.5]) {
      const post = new THREE.Mesh(postGeo, yellowAccentMat);
      post.position.set(px, 3.5, 0);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.65, 12, 10)), redCrossMat);
      beacon.position.set(px, 6.2, 0);
      rw.add(post, beacon);
      colliders.push({ minX: px - 0.8, maxX: px + 0.8, minZ: -111, maxZ: -109 });
    }
    const gantryBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 0.7, 0.8)), steelMat);
    gantryBar.position.set(0, 6.9, 0);
    rw.add(gantryBar);
    root.add(rw);
  }

  // E) Metro Sports Stadium at (-156, 154) - Outer R=34m, Field r=22m, H=12m
  {
    const st = new THREE.Group();
    st.position.set(-156, 0, 154);
    const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(34, 31, 12, 32, 1, true)), concreteMat);
    bowl.position.y = 6;
    const innerRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(28, 3.4, 8, 32)), glassCyanMat);
    innerRim.rotation.x = Math.PI / 2;
    innerRim.position.y = 10.5;
    const pitch = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(22, 32)), roofGreenMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.04;
    const centerCircle = new THREE.Mesh(trackGeo(new THREE.RingGeometry(6.5, 7.1, 28)), whiteLineMat);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.y = 0.06;
    st.add(bowl, innerRim, pitch, centerCircle);
    root.add(st);
    colliders.push({ minX: -190, maxX: -122, minZ: 120, maxZ: 188 });
  }

  // F) Metro Shopping Mall at (68, -68) - 30 x 18 x 24 m
  {
    const mall = new THREE.Group();
    mall.position.set(68, 0, -68);
    const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 16, 24)), concreteMat);
    hall.position.y = 8;
    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30.8, 3.2, 24.8)), glassCyanMat);
    fascia.position.y = 14.5;
    const dome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7, 8, 3, 20)), yellowAccentMat);
    dome.position.y = 17.2;
    mall.add(hall, fascia, dome);
    root.add(mall);
    colliders.push({ minX: 53, maxX: 83, minZ: -80, maxZ: -56 });
  }

  // G) MathVerse School & University at (-146, -48) - 32 x 14 x 22 m
  {
    const uni = new THREE.Group();
    uni.position.set(-146, 0, -48);
    const mainHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(32, 9, 14)), concreteMat);
    mainHall.position.set(0, 4.5, -4);
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(7, 5, 4)), yellowAccentMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 11.5, -4);
    const lawn = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(10, 3)), roofGreenMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.04, 6);
    uni.add(mainHall, roof, lawn);
    root.add(uni);
    colliders.push({ minX: -162, maxX: -130, minZ: -59, maxZ: -37 });
  }

  // H) City General Hospital at (146, 86) - 28 x 20 x 22 m + Helipad
  {
    const hosp = new THREE.Group();
    hosp.position.set(146, 0, 86);
    const block = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 20, 22)), concreteMat);
    block.position.y = 10;
    const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7, 1.8, 0.6)), redCrossMat);
    crossH.position.set(0, 13, 11.2);
    const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 7, 0.6)), redCrossMat);
    crossV.position.set(0, 13, 11.2);
    const helipad = new THREE.Mesh(trackGeo(new THREE.RingGeometry(5.5, 7, 28)), yellowAccentMat);
    helipad.rotation.x = -Math.PI / 2;
    helipad.position.y = 20.15;
    hosp.add(block, crossH, crossV, helipad);
    root.add(hosp);
    colliders.push({ minX: 132, maxX: 160, minZ: 75, maxZ: 97 });
  }

  // I) South-East International Airport at (180, 180) - 110m Runway + Tower + Hangar
  {
    const ap = new THREE.Group();
    ap.position.set(180, 0, 180);
    const runway = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(110, 0.08, 22)), roadMat);
    runway.position.y = 0.04;
    const rLine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(102, 0.1, 0.7)), whiteLineMat);
    rLine.position.y = 0.06;
    const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.6, 22, 12)), concreteMat);
    tower.position.set(-28, 11, -20);
    const cab = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.8, 3.4, 4, 12)), glassCyanMat);
    cab.position.set(-28, 24, -20);
    const hangar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 11, 18)), steelMat);
    hangar.position.set(18, 5.5, -22);
    ap.add(runway, rLine, tower, cab, hangar);
    root.add(ap);
    colliders.push({ minX: 147, maxX: 157, minZ: 155, maxZ: 165 });
    colliders.push({ minX: 184, maxX: 212, minZ: 149, maxZ: 167 });
  }

  // J) Industrial Automation Plant at (-185, 185) - 36 x 14 x 26 m + Silos
  {
    const fac = new THREE.Group();
    fac.position.set(-185, 0, 185);
    const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 11, 26)), steelMat);
    hall.position.y = 5.5;
    const siloGeo = trackGeo(new THREE.CylinderGeometry(3.5, 3.5, 14, 18));
    const silo1 = new THREE.Mesh(siloGeo, concreteMat);
    silo1.position.set(-12, 7, 15);
    const silo2 = new THREE.Mesh(siloGeo, yellowAccentMat);
    silo2.position.set(-3, 7, 15);
    fac.add(hall, silo1, silo2);
    root.add(fac);
    colliders.push({ minX: -203, maxX: -167, minZ: 172, maxZ: 202 });
  }

  // K) Lakeside Residential Block at (-68, 68) - 24 x 22 x 20 m
  {
    const res = new THREE.Group();
    res.position.set(-68, 0, 68);
    const towerA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 18, 20)), concreteMat);
    towerA.position.y = 9;
    const roofCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(15, 5, 4)), redCrossMat);
    roofCap.rotation.y = Math.PI / 4;
    roofCap.position.y = 20.5;
    res.add(towerA, roofCap);
    root.add(res);
    colliders.push({ minX: -80, maxX: -56, minZ: 58, maxZ: 78 });
  }

  // L) Central Fountain Park at (56, 62) - 34 x 34 lawn + r=12m fountain
  {
    const pk = new THREE.Group();
    pk.position.set(56, 0, 62);
    const grass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 34)), roofGreenMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = 0.03;
    const pool = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(12, 32)), glassCyanMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.05;
    const ringCurb = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(12, 0.45, 8, 32)), concreteMat);
    ringCurb.rotation.x = Math.PI / 2;
    ringCurb.position.y = 0.25;
    pk.add(grass, pool, ringCurb);
    root.add(pk);
    colliders.push({ minX: 52, maxX: 60, minZ: 58, maxZ: 66 });
  }

  // M) Multi-Bay Parking Lot at (-44, 24) - 28 x 20 m open drivable grid
  {
    const lot = new THREE.Group();
    lot.position.set(-44, 0, 24);
    const slab = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(28, 20)), roadMat);
    slab.rotation.x = -Math.PI / 2;
    slab.position.y = 0.024;
    lot.add(slab);
    const stripeBayGeo = trackGeo(new THREE.PlaneGeometry(0.28, 6));
    for (let sx = -12; sx <= 12; sx += 3.5) {
      const s1 = new THREE.Mesh(stripeBayGeo, whiteLineMat);
      s1.rotation.x = -Math.PI / 2;
      s1.position.set(sx, 0.032, -6);
      const s2 = new THREE.Mesh(stripeBayGeo, whiteLineMat);
      s2.rotation.x = -Math.PI / 2;
      s2.position.set(sx, 0.032, 6);
      lot.add(s1, s2);
    }
    root.add(lot);
  }

  // N) West Tower Construction Crane at (-146, -152) - 38m mast + 28m jib
  {
    const cr = new THREE.Group();
    cr.position.set(-146, 0, -152);
    const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 12, 16)), concreteMat);
    core.position.y = 6;
    const mast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 38, 2.4)), yellowAccentMat);
    mast.position.y = 19;
    const jib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 1.8, 1.8)), yellowAccentMat);
    jib.position.set(10, 32, 0);
    cr.add(core, mast, jib);
    root.add(cr);
    colliders.push({ minX: -155, maxX: -137, minZ: -161, maxZ: -143 });
  }

  // O) Coastal Canal & Hydro Dam at (295, 295) - 52m wide wall + reservoir
  {
    const dam = new THREE.Group();
    dam.position.set(295, 0, 295);
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(52, 14, 6)), concreteMat);
    wall.position.y = 7;
    wall.rotation.y = -Math.PI / 4;
    const basin = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(24, 32)), glassCyanMat);
    basin.rotation.x = -Math.PI / 2;
    basin.position.set(-16, 0.04, -16);
    dam.add(wall, basin);
    root.add(dam);
    colliders.push({ minX: 277, maxX: 313, minZ: 277, maxZ: 313 });
  }

  // 5. Biome Props (Instanced Pine Trees in Forest, Peaks in Mountain, Mesas in Desert, Palms in Coast)
  const treeCount = highDetail ? 90 : 48;
  const pineGeo = trackGeo(new THREE.ConeGeometry(3.4, 14, 7));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b5e36, roughness: 0.88 }));
  const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, treeCount);
  for (let i = 0; i < treeCount; i++) {
    const px = 145 + rand() * 340;
    const pz = -145 - rand() * 340;
    // Keep away from roads
    const safeX = Math.abs(px - 250) < 16 ? px + 26 : px;
    const safeZ = Math.abs(pz + 250) < 16 ? pz - 26 : pz;
    const sc = 0.8 + rand() * 0.85;
    dummy.position.set(safeX, 7 * sc, safeZ);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
  }
  pineInst.instanceMatrix.needsUpdate = true;
  pineInst.computeBoundingSphere();
  root.add(pineInst);

  // Mountain Peaks (NW) & Perimeter Mountain Rim
  const peakCount = highDetail ? 36 : 22;
  const peakGeo = trackGeo(new THREE.ConeGeometry(28, 62, 6));
  const peakMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.9 }));
  const peakInst = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
  for (let i = 0; i < peakCount; i++) {
    let mx: number;
    let mz: number;
    if (i < 16) {
      const ang = (i / 16) * Math.PI * 2;
      mx = Math.cos(ang) * 535;
      mz = Math.sin(ang) * 535;
    } else {
      mx = -155 - rand() * 320;
      mz = -145 - rand() * 320;
      if (Math.abs(mx + 250) < 28) mx -= 36;
      if (Math.abs(mz + 250) < 28) mz -= 36;
    }
    const sc = 0.7 + rand() * 0.9;
    dummy.position.set(mx, 28 * sc, mz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    peakInst.setMatrixAt(i, dummy.matrix);
  }
  peakInst.instanceMatrix.needsUpdate = true;
  peakInst.computeBoundingSphere();
  root.add(peakInst);

  // Desert Mesas (SW)
  const mesaCount = 16;
  const mesaGeo = trackGeo(new THREE.CylinderGeometry(10, 16, 18, 7));
  const mesaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa15c38, roughness: 0.92 }));
  const mesaInst = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
  for (let i = 0; i < mesaCount; i++) {
    let dx = -155 - rand() * 310;
    let dz = 155 + rand() * 310;
    if (Math.abs(dx + 250) < 24) dx -= 32;
    if (Math.abs(dz - 250) < 24) dz += 32;
    const sc = 0.75 + rand() * 0.8;
    dummy.position.set(dx, 9 * sc, dz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    mesaInst.setMatrixAt(i, dummy.matrix);
  }
  mesaInst.instanceMatrix.needsUpdate = true;
  mesaInst.computeBoundingSphere();
  root.add(mesaInst);

  // 6. Interactive Zone Beacons + Navigation Waypoint Beam
  const ringGeo = trackGeo(new THREE.TorusGeometry(6.5, 0.35, 10, 32));
  ringGeo.rotateX(Math.PI / 2);
  const beaconCylGeo = trackGeo(new THREE.CylinderGeometry(2.5, 5.8, 18, 20, 1, true));
  for (const z of OPEN_WORLD_ZONES) {
    const col = new THREE.Color(z.color);
    const rMat = trackMat(new THREE.MeshBasicMaterial({ color: col }));
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.position.set(z.x, 0.25, z.z);
    root.add(ring);

    const bMat = trackMat(
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    const beam = new THREE.Mesh(beaconCylGeo, bMat);
    beam.position.set(z.x, 9, z.z);
    root.add(beam);
    zoneBeacons.push(beam);
  }

  const wpMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
  );
  const waypointBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 3.6, 55, 16, 1, true)), wpMat);
  waypointBeam.position.set(165, 27.5, 0);
  root.add(waypointBeam);

  // 7. Moving AI City & Highway Traffic Cruisers
  const trafficBodyGeo = trackGeo(new THREE.BoxGeometry(1.9, 1.1, 4.3));
  const trafficCabinGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.65, 2.1));
  const trafficConfigs: { axis: 'x' | 'z'; laneCoord: number; dir: 1 | -1; pos: number; speed: number; color: number }[] = [
    { axis: 'x', laneCoord: 5.2, dir: 1, pos: -220, speed: 16, color: 0x38bdf8 },
    { axis: 'x', laneCoord: -5.2, dir: -1, pos: 240, speed: 18, color: 0xf97316 },
    { axis: 'z', laneCoord: 5.2, dir: 1, pos: -180, speed: 15, color: 0xa855f7 },
    { axis: 'z', laneCoord: -5.2, dir: -1, pos: 190, speed: 17, color: 0x22c55e },
    { axis: 'x', laneCoord: -250 + 3.6, dir: 1, pos: -320, speed: 22, color: 0xeab308 },
    { axis: 'z', laneCoord: 250 - 3.6, dir: -1, pos: 120, speed: 20, color: 0xef4444 },
  ];
  for (const tc of trafficConfigs) {
    const grp = new THREE.Group();
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: tc.color, metalness: 0.6, roughness: 0.25 }));
    const cMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 }));
    const body = new THREE.Mesh(trafficBodyGeo, bMat);
    body.position.y = 0.65;
    const cabin = new THREE.Mesh(trafficCabinGeo, cMat);
    cabin.position.y = 1.45;
    grp.add(body, cabin);
    if (tc.axis === 'x') {
      grp.rotation.y = tc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      grp.position.set(tc.pos, 0, tc.laneCoord);
    } else {
      grp.rotation.y = tc.dir > 0 ? 0 : Math.PI;
      grp.position.set(tc.laneCoord, 0, tc.pos);
    }
    root.add(grp);
    traffic.push({
      mesh: grp,
      axis: tc.axis,
      laneCoord: tc.laneCoord,
      dir: tc.dir,
      pos: tc.pos,
      speed: tc.speed,
      limit: 380,
    });
  }

  // 8. Weather Particles (Rain / Sandstorm)
  const particleCount = highDetail ? 450 : 220;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (rand() - 0.5) * 90;
    pPos[i * 3 + 1] = rand() * 32;
    pPos[i * 3 + 2] = (rand() - 0.5) * 90;
  }
  const pGeo = trackGeo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = trackMat(
    new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.35, transparent: true, opacity: 0.65 })
  );
  const rainPoints = new THREE.Points(pGeo, pMat);
  rainPoints.visible = false;
  root.add(rainPoints);

  // 3D Stunt Jump Ramps
  const rampDeckMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 })
  );
  const rampRailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const rampChevronMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  const rampGlowSignMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));

  for (const r of WORLD_STUNT_RAMPS) {
    const rampGroup = new THREE.Group();
    rampGroup.position.set(r.x, 0, r.z);
    rampGroup.rotation.y = r.rotationY;

    const w = r.width;
    const l = r.length;
    const h = r.height;

    // Wedge incline geometry
    const wedgeGeo = trackGeo(new THREE.BufferGeometry());
    const vertices = new Float32Array([
      // Ramp inclined surface
      -w / 2, 0.05, -l / 2,
      w / 2, 0.05, -l / 2,
      w / 2, h, l / 2,

      -w / 2, 0.05, -l / 2,
      w / 2, h, l / 2,
      -w / 2, h, l / 2,

      // Back vertical wall
      -w / 2, 0, l / 2,
      w / 2, 0, l / 2,
      w / 2, h, l / 2,

      -w / 2, 0, l / 2,
      w / 2, h, l / 2,
      -w / 2, h, l / 2,

      // Left triangle side
      -w / 2, 0, -l / 2,
      -w / 2, 0, l / 2,
      -w / 2, h, l / 2,

      // Right triangle side
      w / 2, 0, -l / 2,
      w / 2, h, l / 2,
      w / 2, 0, l / 2,
    ]);
    wedgeGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    wedgeGeo.computeVertexNormals();
    const wedgeMesh = new THREE.Mesh(wedgeGeo, rampDeckMat);
    rampGroup.add(wedgeMesh);

    // Glowing Neon Cyan Safety Railings
    for (const sx of [-w / 2, w / 2]) {
      const railGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, l, 8));
      railGeo.rotateX(Math.PI / 2);
      railGeo.rotateX(Math.atan2(h, l));
      const rail = new THREE.Mesh(railGeo, rampRailMat);
      rail.position.set(sx, h * 0.5 + 0.22, 0);
      rampGroup.add(rail);

      // Vertical support posts
      for (const sz of [-l * 0.4, 0, l * 0.4]) {
        const postH = ((sz + l / 2) / l) * h + 0.22;
        const postGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, postH, 6));
        const post = new THREE.Mesh(postGeo, rampDeckMat);
        post.position.set(sx, postH * 0.5, sz);
        rampGroup.add(post);
      }
    }

    // Launch Direction Hazard Chevrons
    const chevAngle = Math.atan2(h, l);
    for (let c = 0; c < 3; c++) {
      const cz = -l * 0.25 + c * (l * 0.3);
      const cy = ((cz + l / 2) / l) * h + 0.08;
      const chevGeo = trackGeo(new THREE.BoxGeometry(w * 0.65, 0.06, 0.9));
      chevGeo.rotateX(chevAngle);
      const chev = new THREE.Mesh(chevGeo, c % 2 === 0 ? rampChevronMat : rampGlowSignMat);
      chev.position.set(0, cy, cz);
      rampGroup.add(chev);
    }

    root.add(rampGroup);
  }

  const setWaypoint = (x: number, z: number) => {
    waypointBeam.position.set(x, 27.5, z);
  };

  const update = (t: number, dt: number, weather: 'dry' | 'rain' | 'sandstorm', playerX: number, playerZ: number) => {
    for (const tc of traffic) {
      tc.pos += tc.dir * tc.speed * dt;
      if (tc.pos > tc.limit) tc.pos = -tc.limit;
      if (tc.pos < -tc.limit) tc.pos = tc.limit;
      if (tc.axis === 'x') tc.mesh.position.x = tc.pos;
      else tc.mesh.position.z = tc.pos;
    }

    for (let i = 0; i < zoneBeacons.length; i++) {
      zoneBeacons[i].rotation.y = t * 0.9 + i;
    }
    waypointBeam.rotation.y = t * 1.4;

    if (weather === 'dry') {
      rainPoints.visible = false;
    } else {
      rainPoints.visible = true;
      pMat.color.setHex(weather === 'sandstorm' ? 0xfbbf24 : 0x7dd3fc);
      rainPoints.position.set(playerX, 0, playerZ);
      const arr = pGeo.attributes.position.array as Float32Array;
      const fallSpeed = weather === 'sandstorm' ? 9 : 26;
      const driftX = weather === 'sandstorm' ? 18 : 2;
      for (let i = 0; i < particleCount; i++) {
        arr[i * 3] += driftX * dt;
        arr[i * 3 + 1] -= fallSpeed * dt;
        if (arr[i * 3] > 45) arr[i * 3] -= 90;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 32;
      }
      pGeo.attributes.position.needsUpdate = true;
    }
  };

  const dispose = () => {
    facadeTex.dispose();
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  return {
    root,
    colliders,
    traffic,
    zoneBeacons,
    waypointBeam,
    rainPoints,
    ramps: WORLD_STUNT_RAMPS,
    update,
    setWaypoint,
    dispose,
  };
}
