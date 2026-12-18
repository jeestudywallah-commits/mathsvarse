import * as THREE from 'three';

export interface CircuitSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  t: number;
  s: number; // arc length in meters
}

export interface SupercarCircuitRig {
  group: THREE.Group;
  trackHalfWidth: number;
  totalLength: number;
  samples: CircuitSample[];
  minimapPoints: { x: number; z: number }[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  getClosestPoint: (x: number, z: number) => {
    sample: CircuitSample;
    signedDist: number; // + right of tangent, - left
    dist: number;
  };
  sampleAtS: (s: number) => CircuitSample;
  updateLights: (isNight: boolean, elapsed: number) => void;
  dispose: () => void;
}

const CONTROL_POINTS: [number, number][] = [
  [0, -145],
  [85, -145],
  [165, -110],
  [185, -20],
  [145, 55],
  [85, 45],
  [50, 95],
  [90, 150],
  [10, 168],
  [-85, 145],
  [-155, 100],
  [-175, 15],
  [-120, -45],
  [-155, -115],
  [-85, -145],
];

function createCheckeredTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < c.height; y += sq) {
    for (let x = 0; x < c.width; x += sq) {
      const even = ((x / sq) + (y / sq)) % 2 === 0;
      ctx.fillStyle = even ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const seg = 64;
  for (let x = 0; x < c.width; x += seg) {
    ctx.fillStyle = (x / seg) % 2 === 0 ? '#ef4444' : '#f8fafc';
    ctx.fillRect(x, 0, seg, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRibbonGeometry(
  samples: CircuitSample[],
  offsetLeft: number,
  offsetRight: number,
  yOffset: number,
  uRepeatScale: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const smp = samples[i % n];
    const sVal = i === n ? samples[n - 1].s + Math.hypot(samples[0].x - samples[n - 1].x, samples[0].z - samples[n - 1].z) : smp.s;
    const lx = smp.x + smp.nx * offsetLeft;
    const lz = smp.z + smp.nz * offsetLeft;
    const rx = smp.x + smp.nx * offsetRight;
    const rz = smp.z + smp.nz * offsetRight;

    positions.push(lx, yOffset, lz);
    positions.push(rx, yOffset, rz);
    uvs.push(sVal * uRepeatScale, 0);
    uvs.push(sVal * uRepeatScale, 1);

    if (i < n) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createWallGeometry(
  samples: CircuitSample[],
  offset: number,
  height: number,
  yBase = 0
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const smp = samples[i % n];
    const wx = smp.x + smp.nx * offset;
    const wz = smp.z + smp.nz * offset;
    positions.push(wx, yBase, wz);
    positions.push(wx, yBase + height, wz);
    if (i < n) {
      const b = i * 2;
      indices.push(b, b + 2, b + 1);
      indices.push(b + 1, b + 2, b + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildSupercarCircuit(asphaltTex: THREE.CanvasTexture): SupercarCircuitRig {
  const group = new THREE.Group();
  const trackHalfWidth = 10.5;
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

  // Closed Catmull-Rom spline
  const curvePts = CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'centripetal', 0.5);
  const totalLength = curve.getLength();
  const numSamples = 260;

  const samples: CircuitSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < numSamples; i++) {
    const t = i / numSamples;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const tx = tan.x;
    const tz = tan.z;
    // Right-hand normal on XZ plane
    const nx = -tz;
    const nz = tx;
    samples.push({ x: p.x, z: p.z, tx, tz, nx, nz, t, s: t * totalLength });
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  // Ground apron (clean dark racing park turf — NO city buildings/side streets)
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f1f18, roughness: 0.96, metalness: 0.0 })
  );
  const ground = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(460, 64)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle gravel/tarmac runoff apron just outside track
  const runoffMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92, metalness: 0.05 })
  );
  const runoff = new THREE.Mesh(
    trackGeo(createRibbonGeometry(samples, -(trackHalfWidth + 4.2), trackHalfWidth + 4.2, -0.02, 0.04)),
    runoffMat
  );
  runoff.receiveShadow = true;
  group.add(runoff);

  // Main racing asphalt surface
  const roadTex = trackTex(asphaltTex.clone());
  roadTex.needsUpdate = true;
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 1);

  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      color: 0x262d38,
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  const road = new THREE.Mesh(
    trackGeo(createRibbonGeometry(samples, -trackHalfWidth, trackHalfWidth, 0.02, 0.055)),
    asphaltMat
  );
  road.receiveShadow = true;
  group.add(road);

  // Crisp white outer track edge lines
  const edgeLineMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6, metalness: 0.05 })
  );
  group.add(
    new THREE.Mesh(
      trackGeo(createRibbonGeometry(samples, -trackHalfWidth + 0.25, -trackHalfWidth + 0.65, 0.035, 0.05)),
      edgeLineMat
    )
  );
  group.add(
    new THREE.Mesh(
      trackGeo(createRibbonGeometry(samples, trackHalfWidth - 0.65, trackHalfWidth - 0.25, 0.035, 0.05)),
      edgeLineMat
    )
  );

  // Red & white FIA-style curbs
  const curbTex = trackTex(createCurbTexture());
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.68, metalness: 0.05 })
  );
  group.add(
    new THREE.Mesh(
      trackGeo(createRibbonGeometry(samples, -trackHalfWidth - 1.15, -trackHalfWidth + 0.12, 0.04, 0.14)),
      curbMat
    )
  );
  group.add(
    new THREE.Mesh(
      trackGeo(createRibbonGeometry(samples, trackHalfWidth - 0.12, trackHalfWidth + 1.15, 0.04, 0.14)),
      curbMat
    )
  );

  // Safety barrier walls along both sides of the circuit
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  const barrierOffset = trackHalfWidth + 3.4;
  group.add(new THREE.Mesh(trackGeo(createWallGeometry(samples, -barrierOffset, 1.35, -0.02)), wallMat));
  group.add(new THREE.Mesh(trackGeo(createWallGeometry(samples, barrierOffset, 1.35, -0.02)), wallMat));

  // Glowing cyan/amber accent rail atop barriers for night visibility
  const railStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      side: THREE.DoubleSide,
    })
  );
  group.add(new THREE.Mesh(trackGeo(createWallGeometry(samples, -barrierOffset, 0.14, 1.33)), railStripMat));
  group.add(new THREE.Mesh(trackGeo(createWallGeometry(samples, barrierOffset, 0.14, 1.33)), railStripMat));

  // Start / Finish line (checkered)
  const startSmp = samples[0];
  const startHeading = Math.atan2(startSmp.tx, startSmp.tz);
  const checkerTex = trackTex(createCheckeredTexture());
  const checkerMat = trackMat(
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.5, metalness: 0.05 })
  );
  const startLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(trackHalfWidth * 2, 3.6)), checkerMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = -startHeading;
  startLine.position.set(startSmp.x, 0.045, startSmp.z);
  group.add(startLine);

  // Starting grid boxes for 4 supercars behind the start line
  const gridMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.05 })
  );
  const gridSlots = [
    { back: 7, lat: -3.2 },
    { back: 12, lat: 3.2 },
    { back: 17, lat: -3.2 },
    { back: 22, lat: 3.2 },
  ];
  gridSlots.forEach((slot) => {
    const gx = startSmp.x - startSmp.tx * slot.back + startSmp.nx * slot.lat;
    const gz = startSmp.z - startSmp.tz * slot.back + startSmp.nz * slot.lat;
    const boxBar = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.6, 0.32)), gridMat);
    boxBar.rotation.x = -Math.PI / 2;
    boxBar.rotation.z = -startHeading;
    boxBar.position.set(gx, 0.045, gz);
    group.add(boxBar);
  });

  // Start/Finish overhead gantry arch
  const gantry = new THREE.Group();
  gantry.position.set(startSmp.x, 0, startSmp.z);
  gantry.rotation.y = startHeading;

  const trussMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.78 })
  );
  const pillarGeo = trackGeo(new THREE.BoxGeometry(1.4, 9.5, 1.4));
  const leftP = new THREE.Mesh(pillarGeo, trussMat);
  leftP.position.set(-barrierOffset, 4.75, 0);
  const rightP = new THREE.Mesh(pillarGeo, trussMat);
  rightP.position.set(barrierOffset, 4.75, 0);
  gantry.add(leftP, rightP);

  const crossBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(barrierOffset * 2 + 2.4, 1.65, 1.8)),
    trussMat
  );
  crossBeam.position.set(0, 9.4, 0);
  gantry.add(crossBeam);

  const gantryStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const bannerStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(barrierOffset * 1.9, 0.35, 1.95)),
    gantryStripMat
  );
  bannerStrip.position.set(0, 9.4, 0);
  gantry.add(bannerStrip);

  // Starting signal lights on the gantry
  const sigGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4 })
  );
  for (let i = -2; i <= 2; i++) {
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 12, 12)), sigGreenMat);
    bulb.position.set(i * 1.6, 8.35, -0.95);
    gantry.add(bulb);
  }
  group.add(gantry);

  // Stadium floodlight towers evenly spaced around the outside of the track
  const floodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    })
  );
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 })
  );
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 16, 8));
  const headGeo = trackGeo(new THREE.BoxGeometry(4.2, 1.1, 0.55));
  for (let i = 0; i < numSamples; i += 16) {
    const smp = samples[i];
    const side = i % 32 === 0 ? 1 : -1;
    const px = smp.x + smp.nx * side * (barrierOffset + 6.5);
    const pz = smp.z + smp.nz * side * (barrierOffset + 6.5);
    const tower = new THREE.Group();
    tower.position.set(px, 0, pz);
    tower.lookAt(smp.x, 0, smp.z);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 8;
    const head = new THREE.Mesh(headGeo, floodMat);
    head.position.set(0, 16, 0.5);
    head.rotation.x = 0.45;
    tower.add(pole, head);
    group.add(tower);
  }

  // Grandstands along the main straight (outside the barriers)
  const standMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.25 })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 })
  );
  for (const idx of [4, 248]) {
    const smp = samples[idx];
    const heading = Math.atan2(smp.tx, smp.tz);
    const stand = new THREE.Group();
    const sx = smp.x + smp.nx * -(barrierOffset + 12.5);
    const sz = smp.z + smp.nz * -(barrierOffset + 12.5);
    stand.position.set(sx, 0, sz);
    stand.rotation.y = heading;

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 6.2, 30)), standMat);
    base.position.y = 3.1;
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.5, 0.55, 32)), roofMat);
    canopy.position.set(1.2, 9.6, 0);
    const accent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 0.3, 32)), gantryStripMat);
    accent.position.set(6.8, 9.4, 0);
    stand.add(base, canopy, accent);
    group.add(stand);
  }

  // Helper: find closest point on circuit for smooth collision boundaries & lap progress
  const getClosestPoint = (x: number, z: number) => {
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < numSamples; i++) {
      const dx = x - samples[i].x;
      const dz = z - samples[i].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    const smp = samples[bestIdx];
    const dx = x - smp.x;
    const dz = z - smp.z;
    const signedDist = dx * smp.nx + dz * smp.nz;
    return { sample: smp, signedDist, dist: Math.abs(signedDist) };
  };

  const sampleAtS = (s: number): CircuitSample => {
    const wrapped = ((s % totalLength) + totalLength) % totalLength;
    const idx = Math.floor((wrapped / totalLength) * numSamples) % numSamples;
    return samples[idx];
  };

  const updateLights = (isNight: boolean, elapsed: number) => {
    railStripMat.emissiveIntensity = isNight ? 0.95 : 0.25;
    gantryStripMat.emissiveIntensity = isNight ? 1.5 : 0.45;
    floodMat.emissiveIntensity = isNight ? 1.8 : 0.2;
    sigGreenMat.emissiveIntensity = isNight ? 1.3 + Math.sin(elapsed * 4) * 0.2 : 0.8;
    groundMat.color.setHex(isNight ? 0x0b1512 : 0x1e402c);
    runoffMat.color.setHex(isNight ? 0x1a2232 : 0x3b485c);
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    trackHalfWidth,
    totalLength,
    samples,
    minimapPoints: samples.filter((_, i) => i % 2 === 0).map((s) => ({ x: s.x, z: s.z })),
    bounds: {
      minX: minX - 24,
      maxX: maxX + 24,
      minZ: minZ - 24,
      maxZ: maxZ + 24,
    },
    getClosestPoint,
    sampleAtS,
    updateLights,
    dispose,
  };
}
