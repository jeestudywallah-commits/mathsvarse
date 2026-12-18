import * as THREE from 'three';

export interface CityAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface CityMarker {
  id: string;
  type: 'garage' | 'checkpoint' | 'drift' | 'timetrial';
  label: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  mesh: THREE.Group;
}

export interface TrafficLightNode {
  axis: 'x' | 'z';
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface CityMapLayout {
  worldHalf: number;
  roadCoords: number[];
  roadWidth: number;
  buildings: { x: number; z: number; w: number; d: number }[];
}

export interface OpenWorldCityRig {
  group: THREE.Group;
  colliders: CityAABB[];
  markers: CityMarker[];
  layout: CityMapLayout;
  updateTrafficAndMarkers: (elapsed: number, isNight: boolean) => void;
  setNightMode: (isNight: boolean) => void;
  dispose: () => void;
}

function createWindowFacadeTexture(baseHex: string, windowLitHex: string, seedOffset: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  let seed = 42 + seedOffset * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 14; y < 500; y += 22) {
    for (let x = 10; x < 246; x += 24) {
      const lit = rand() > 0.42;
      ctx.fillStyle = lit ? windowLitHex : 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(x, y, 16, 13);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildOpenWorldCity(asphaltTex: THREE.CanvasTexture): OpenWorldCityRig {
  const group = new THREE.Group();
  const colliders: CityAABB[] = [];
  const markers: CityMarker[] = [];
  const trafficLights: TrafficLightNode[] = [];
  const streetLampMats: THREE.MeshStandardMaterial[] = [];
  const buildingMats: THREE.MeshStandardMaterial[] = [];
  const layoutBuildings: { x: number; z: number; w: number; d: number }[] = [];

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const WORLD_HALF = 220;
  const ROAD_WIDTH = 18;
  const ROAD_COORDS = [-140, -70, 0, 70, 140];

  // Ground base slab
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2430,
      roughness: 0.92,
      metalness: 0.05,
    })
  );
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(WORLD_HALF * 2.5, WORLD_HALF * 2.5)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Asphalt Road Grid
  const roadTexClone = asphaltTex.clone();
  roadTexClone.needsUpdate = true;
  roadTexClone.wrapS = roadTexClone.wrapT = THREE.RepeatWrapping;
  roadTexClone.repeat.set(2, 24);
  trackTex(roadTexClone);

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: roadTexClone,
      color: 0x2a313c,
      roughness: 0.82,
      metalness: 0.08,
    })
  );

  const laneLineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
  const yellowLineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));

  const roadNSGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, WORLD_HALF * 2));
  const roadEWGeo = trackGeo(new THREE.PlaneGeometry(WORLD_HALF * 2, ROAD_WIDTH));

  for (const rc of ROAD_COORDS) {
    // North-South Avenue
    const ns = new THREE.Mesh(roadNSGeo, roadMat);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(rc, 0.02, 0);
    ns.receiveShadow = true;
    group.add(ns);

    // East-West Street
    const ew = new THREE.Mesh(roadEWGeo, roadMat);
    ew.rotation.x = -Math.PI / 2;
    ew.position.set(0, 0.022, rc);
    ew.receiveShadow = true;
    group.add(ew);

    // Center dashed / double yellow markings
    for (let s = -WORLD_HALF + 16; s < WORLD_HALF - 16; s += 16) {
      const skipCenter = ROAD_COORDS.some((other) => Math.abs(s - other) < ROAD_WIDTH * 0.72);
      if (skipCenter) continue;

      const dashNS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.32, 6.2)), yellowLineMat);
      dashNS.rotation.x = -Math.PI / 2;
      dashNS.position.set(rc, 0.032, s);
      group.add(dashNS);

      const dashEW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.2, 0.32)), yellowLineMat);
      dashEW.rotation.x = -Math.PI / 2;
      dashEW.position.set(s, 0.032, rc);
      group.add(dashEW);
    }
  }

  // Central Tokyo/Dubai-style Roundabout Monument at (0, 0)
  const plaza = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(16, 16.5, 0.25, 36)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.2 }))
  );
  plaza.position.set(0, 0.12, 0);
  plaza.receiveShadow = true;
  group.add(plaza);

  const monumentRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(6.2, 0.45, 14, 36)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.5,
        metalness: 0.8,
        roughness: 0.2,
      })
    )
  );
  monumentRing.position.set(0, 9.5, 0);
  group.add(monumentRing);

  const monumentSpire = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.55, 2.2, 11, 12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.18 }))
  );
  monumentSpire.position.set(0, 5.5, 0);
  monumentSpire.castShadow = true;
  group.add(monumentSpire);

  colliders.push({ minX: -14.5, maxX: 14.5, minZ: -14.5, maxZ: 14.5, height: 12 });

  // Highway Overpass Landmark Arch along Z = -140
  const archMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.32 }));
  const archPillarGeo = trackGeo(new THREE.BoxGeometry(2.8, 12, 4));
  for (const ax of [-26, 26]) {
    const p = new THREE.Mesh(archPillarGeo, archMat);
    p.position.set(ax, 6, -140);
    p.castShadow = true;
    group.add(p);
    colliders.push({ minX: ax - 1.5, maxX: ax + 1.5, minZ: -142.1, maxZ: -137.9, height: 12 });
  }
  const bridgeBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 2.2, 7.5)), archMat);
  bridgeBeam.position.set(0, 12.2, -140);
  bridgeBeam.castShadow = true;
  group.add(bridgeBeam);

  // Sidewalks & Procedural Skyscrapers filling each city block
  const facadeTexs = [
    trackTex(createWindowFacadeTexture('#1e293b', '#bae6fd', 1)),
    trackTex(createWindowFacadeTexture('#1c2536', '#fde68a', 2)),
    trackTex(createWindowFacadeTexture('#252d3d', '#a5f3fc', 3)),
    trackTex(createWindowFacadeTexture('#27273a', '#fbcfe8', 4)),
  ];

  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.05 }));
  const blockCenters = [-175, -105, -35, 35, 105, 175];

  let bIdx = 0;
  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      bIdx++;
      const blockW = 48;
      const blockD = 48;

      // Sidewalk curb pad
      const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(blockW, 0.16, blockD)), sidewalkMat);
      sw.position.set(bx, 0.08, bz);
      sw.receiveShadow = true;
      group.add(sw);

      // Leave the central-south-east garage lot open visually
      if (bx === 35 && bz === 35) continue;

      const isOuter = Math.abs(bx) > 120 || Math.abs(bz) > 120;
      const subCount = isOuter ? 1 : 2;

      for (let s = 0; s < subCount; s++) {
        const w = subCount === 1 ? 34 : 18 + ((bIdx + s) % 3) * 2;
        const d = subCount === 1 ? 32 : 34;
        const offsetX = subCount === 1 ? 0 : s === 0 ? -11.5 : 11.5;
        const px = bx + offsetX;
        const pz = bz;
        const h = isOuter ? 22 + ((bIdx * 7) % 28) : 30 + ((bIdx * 11 + s * 13) % 58);

        const tex = facadeTexs[(bIdx + s) % facadeTexs.length];
        const bMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: tex,
            emissive: new THREE.Color((bIdx + s) % 2 === 0 ? 0x1e3a5f : 0x3b2d18),
            emissiveMap: tex,
            emissiveIntensity: 0.25,
            roughness: 0.42,
            metalness: 0.55,
          })
        );
        buildingMats.push(bMat);

        const bldg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), bMat);
        bldg.position.set(px, h / 2, pz);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        group.add(bldg);

        // Rooftop neon accent rim on tall skyscrapers
        if (h > 48) {
          const neonColor = (bIdx + s) % 2 === 0 ? 0x38bdf8 : 0xf43f5e;
          const cap = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3)),
            trackMat(
              new THREE.MeshStandardMaterial({
                color: neonColor,
                emissive: neonColor,
                emissiveIntensity: 1.6,
              })
            )
          );
          cap.position.set(px, h + 0.25, pz);
          group.add(cap);
        }

        colliders.push({
          minX: px - w / 2,
          maxX: px + w / 2,
          minZ: pz - d / 2,
          maxZ: pz + d / 2,
          height: h,
        });
        layoutBuildings.push({ x: px, z: pz, w, d });
      }
    }
  }

  // Working Traffic Lights & Streetlights at Major Intersections
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.32 }));
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 10));
  const armGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.16, 0.16));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.22, 0.38));

  for (const ix of [-70, 0, 70]) {
    for (const iz of [-70, 0, 70]) {
      if (ix === 0 && iz === 0) continue; // roundabout

      const redMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 }));
      const amberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.1 }));
      const greenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.1 }));

      const cornerX = ix + 10.5;
      const cornerZ = iz + 10.5;
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(cornerX, 3.1, cornerZ);
      group.add(pole);

      const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.5, 0.55)), poleMat);
      housing.position.set(cornerX, 5.4, cornerZ);
      group.add(housing);

      const lightGeo = trackGeo(new THREE.SphereGeometry(0.17, 10, 8));
      const rLight = new THREE.Mesh(lightGeo, redMat);
      rLight.position.set(cornerX, 5.82, cornerZ - 0.28);
      group.add(rLight);
      const aLight = new THREE.Mesh(lightGeo, amberMat);
      aLight.position.set(cornerX, 5.4, cornerZ - 0.28);
      group.add(aLight);
      const gLight = new THREE.Mesh(lightGeo, greenMat);
      gLight.position.set(cornerX, 4.98, cornerZ - 0.28);
      group.add(gLight);

      trafficLights.push({ axis: (ix + iz) % 140 === 0 ? 'x' : 'z', redMat, amberMat, greenMat });
    }
  }

  // Streetlamps lining the main North-South & East-West avenues
  for (const rc of [-70, 0, 70]) {
    for (let pos = -165; pos <= 165; pos += 35) {
      if (ROAD_COORDS.some((o) => Math.abs(pos - o) < 15)) continue;
      const lampMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xfde68a,
          emissiveIntensity: 0.5,
        })
      );
      streetLampMats.push(lampMat);

      const lp = new THREE.Mesh(poleGeo, poleMat);
      lp.position.set(rc + 10.6, 3.1, pos);
      group.add(lp);
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(rc + 9.1, 6.1, pos);
      group.add(arm);
      const bulb = new THREE.Mesh(lampHeadGeo, lampMat);
      bulb.position.set(rc + 7.7, 6.0, pos);
      group.add(bulb);
    }
  }

  // Outer Perimeter Guardrails (keeps player inside city)
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.5 }));
  const wallNSGeo = trackGeo(new THREE.BoxGeometry(2.5, 2.2, WORLD_HALF * 2));
  const wallEWGeo = trackGeo(new THREE.BoxGeometry(WORLD_HALF * 2, 2.2, 2.5));
  for (const s of [-1, 1]) {
    const wNS = new THREE.Mesh(wallNSGeo, wallMat);
    wNS.position.set(s * WORLD_HALF, 1.1, 0);
    group.add(wNS);
    const wEW = new THREE.Mesh(wallEWGeo, wallMat);
    wEW.position.set(0, 1.1, s * WORLD_HALF);
    group.add(wEW);
  }

  // Crosswalk stripes near (0, -70) & (0, 70)
  for (const cz of [-70, 70]) {
    for (let sx = -7; sx <= 7; sx += 2.2) {
      const stripe = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 4.2)), laneLineMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(sx, 0.034, cz + 11.5);
      group.add(stripe);
    }
  }

  // Helper to build glowing interactive city markers
  const addMarker = (
    id: string,
    type: CityMarker['type'],
    label: string,
    x: number,
    z: number,
    radius: number,
    colorHex: string
  ) => {
    const mGroup = new THREE.Group();
    mGroup.position.set(x, 0.08, z);

    const ringColor = new THREE.Color(colorHex);
    const baseRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(radius - 0.5, radius, 36)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        })
      )
    );
    baseRing.rotation.x = -Math.PI / 2;
    mGroup.add(baseRing);

    const pillar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(radius * 0.48, radius * 0.65, 11, 20, 1, true)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    pillar.position.y = 5.5;
    mGroup.add(pillar);

    const floatDiamond = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(1.15, 0)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: ringColor,
          emissive: ringColor,
          emissiveIntensity: 1.8,
          metalness: 0.4,
          roughness: 0.2,
        })
      )
    );
    floatDiamond.position.y = 4.2;
    floatDiamond.name = 'diamond';
    mGroup.add(floatDiamond);

    group.add(mGroup);
    markers.push({ id, type, label, x, z, radius, color: colorHex, mesh: mGroup });
  };

  // 3 Garage Markers across the city
  addMarker('garage_main', 'garage', 'Downtown Garage', 35, 22, 6.2, '#38bdf8');
  addMarker('garage_west', 'garage', 'Westside Tuning Bay', -140, 35, 5.5, '#38bdf8');
  addMarker('garage_north', 'garage', 'Skyline Showroom', 140, -70, 5.5, '#38bdf8');

  // Drift Zones
  addMarker('drift_plaza', 'drift', 'Roundabout Drift Zone', 0, 26, 7.5, '#f59e0b');
  addMarker('drift_dock', 'drift', 'East Harbor Drift', 140, 70, 7.5, '#f59e0b');

  // Time-Trial Start Gate & Free-Roam Checkpoints
  addMarker('tt_start', 'timetrial', 'City Sprint Start', 0, -35, 6.5, '#f43f5e');
  addMarker('cp_1', 'checkpoint', 'Checkpoint 1', 70, -70, 6.0, '#10b981');
  addMarker('cp_2', 'checkpoint', 'Checkpoint 2', 70, 70, 6.0, '#10b981');
  addMarker('cp_3', 'checkpoint', 'Checkpoint 3', -70, 70, 6.0, '#10b981');
  addMarker('cp_4', 'checkpoint', 'Checkpoint 4', -70, -70, 6.0, '#10b981');

  const updateTrafficAndMarkers = (elapsed: number, _isNight: boolean) => {
    const cycle = elapsed % 12; // 5s green, 1s amber, 6s red
    for (const tl of trafficLights) {
      const phase = tl.axis === 'x' ? cycle : (cycle + 6) % 12;
      if (phase < 5) {
        tl.greenMat.emissiveIntensity = 3.2;
        tl.amberMat.emissiveIntensity = 0.08;
        tl.redMat.emissiveIntensity = 0.08;
      } else if (phase < 6.2) {
        tl.greenMat.emissiveIntensity = 0.08;
        tl.amberMat.emissiveIntensity = 3.2;
        tl.redMat.emissiveIntensity = 0.08;
      } else {
        tl.greenMat.emissiveIntensity = 0.08;
        tl.amberMat.emissiveIntensity = 0.08;
        tl.redMat.emissiveIntensity = 3.2;
      }
    }

    for (const m of markers) {
      const d = m.mesh.getObjectByName('diamond');
      if (d) {
        d.rotation.y = elapsed * 1.4;
        d.position.y = 4.2 + Math.sin(elapsed * 2.5 + m.x) * 0.45;
      }
    }
  };

  const setNightMode = (isNight: boolean) => {
    buildingMats.forEach((m) => {
      m.emissiveIntensity = isNight ? 1.45 : 0.22;
    });
    streetLampMats.forEach((m) => {
      m.emissiveIntensity = isNight ? 3.8 : 0.35;
    });
    groundMat.color.setHex(isNight ? 0x0b1220 : 0x263240);
    roadMat.color.setHex(isNight ? 0x1e2530 : 0x333c4a);
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    colliders,
    markers,
    layout: {
      worldHalf: WORLD_HALF,
      roadCoords: ROAD_COORDS,
      roadWidth: ROAD_WIDTH,
      buildings: layoutBuildings,
    },
    updateTrafficAndMarkers,
    setNightMode,
    dispose,
  };
}
