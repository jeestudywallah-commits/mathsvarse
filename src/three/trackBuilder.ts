import * as THREE from 'three';
import { TRACK_MAPS, TrackId } from '../math/carPhysics';

export interface MinimapData {
  trackId: TrackId;
  name: string;
  pathPoints: [number, number][]; // normalized 0..100 coordinates for SVG viewBox
  startPoint: [number, number];
  projectPoint: (wx: number, wz: number) => [number, number];
}

export interface TrackData {
  id: TrackId;
  name: string;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  length: number;
  width: number;
  racingLineGroup: THREE.Group;
  minimap: MinimapData;
  sampleAtDistance: (
    dist: number,
    lateralOffset: number,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3
  ) => void;
  getTurnRadiusAtDistance: (dist: number) => number;
  dispose: () => void;
}

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _pC = new THREE.Vector3();
const _t1 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function computeTrackMinimap(trackId: TrackId): MinimapData {
  const cfg = TRACK_MAPS[trackId];
  const pts = cfg.controlPts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
  const samples = 96;
  const raw: [number, number][] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < samples; i++) {
    const p = curve.getPointAt(i / samples);
    raw.push([p.x, p.z]);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const span = Math.max(spanX, spanZ);
  const pad = 10;
  const drawSize = 100 - pad * 2;
  const offX = (span - spanX) / 2;
  const offZ = (span - spanZ) / 2;

  const projectPoint = (wx: number, wz: number): [number, number] => {
    const nx = pad + ((wx - minX + offX) / span) * drawSize;
    const ny = pad + ((wz - minZ + offZ) / span) * drawSize;
    return [Number(nx.toFixed(1)), Number(ny.toFixed(1))];
  };

  const pathPoints = raw.map(([x, z]) => projectPoint(x, z));
  const start = curve.getPointAt(0);
  return {
    trackId,
    name: cfg.name,
    pathPoints,
    startPoint: projectPoint(start.x, start.z),
    projectPoint,
  };
}

export function buildRaceTrack(
  trackId: TrackId,
  asphaltTex: THREE.CanvasTexture,
  grassTex: THREE.CanvasTexture
): TrackData {
  const cfg = TRACK_MAPS[trackId];
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const controlPts = cfg.controlPts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.45);
  const length = curve.getLength();
  const width = cfg.width;
  const halfW = width / 2;
  const segments = 320;
  const curbW = 1.05;

  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];
  const curbVerts: number[] = [];
  const curbColors: number[] = [];
  const curbIndices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const pt = curve.getPointAt(u % 1);
    const tan = curve.getTangentAt(u % 1).normalize();
    _right.crossVectors(tan, _up).normalize();

    const lx = pt.x - _right.x * halfW;
    const lz = pt.z - _right.z * halfW;
    const rx = pt.x + _right.x * halfW;
    const rz = pt.z + _right.z * halfW;

    roadVerts.push(lx, 0.04, lz, rx, 0.04, rz);
    roadUvs.push(0, u, 1, u);

    const lox = pt.x - _right.x * (halfW + curbW);
    const loz = pt.z - _right.z * (halfW + curbW);
    const rox = pt.x + _right.x * (halfW + curbW);
    const roz = pt.z + _right.z * (halfW + curbW);

    curbVerts.push(lox, 0.055, loz, lx, 0.055, lz, rx, 0.055, rz, rox, 0.055, roz);

    const isRed = Math.floor(i / 2) % 2 === 0;
    // Iconic Spa-Francorchamps (Eau Rouge) red & yellow FIA curbs
    const r = isRed ? 0.92 : 0.99;
    const g = isRed ? 0.14 : 0.82;
    const b = isRed ? 0.14 : 0.08;
    for (let k = 0; k < 4; k++) curbColors.push(r, g, b);

    if (i < segments) {
      const a = i * 2;
      // Upward-facing (+Y) winding for road surface
      roadIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      const c = i * 4;
      curbIndices.push(c, c + 1, c + 4, c + 1, c + 5, c + 4);
      curbIndices.push(c + 2, c + 3, c + 6, c + 3, c + 7, c + 6);
    }
  }

  const roadGeo = trackGeo(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.85,
      metalness: 0.04,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const curbGeo = trackGeo(new THREE.BufferGeometry());
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
  curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbColors, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();

  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  // Iconic Spa-Francorchamps (Eau Rouge / Raidillon) Painted Runoff Aprons
  // Left side: royal-blue painted tarmac runoff; Right side: bold yellow & red striped runoff
  const runoffVerts: number[] = [];
  const runoffColors: number[] = [];
  const runoffIndices: number[] = [];
  const runoffOuter = halfW + 9.2;
  const runoffInner = halfW + 1.4;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    _right.crossVectors(tan, _up).normalize();

    // Left runoff (royal blue painted tarmac with white/red stripe sections)
    runoffVerts.push(
      pt.x - _right.x * runoffOuter, 0.02, pt.z - _right.z * runoffOuter,
      pt.x - _right.x * runoffInner, 0.024, pt.z - _right.z * runoffInner
    );
    // Right runoff (yellow & red racing stripe bands matching Eau Rouge)
    runoffVerts.push(
      pt.x + _right.x * runoffInner, 0.024, pt.z + _right.z * runoffInner,
      pt.x + _right.x * runoffOuter, 0.02, pt.z + _right.z * runoffOuter
    );

    const band = Math.floor(i / 6) % 3;
    // Left side: deep Spa royal blue with occasional bright stripe
    if (band === 2) {
      runoffColors.push(0.95, 0.78, 0.08, 0.92, 0.14, 0.16);
    } else {
      runoffColors.push(0.11, 0.28, 0.64, 0.14, 0.34, 0.72);
    }
    // Right side: bold yellow & red sweeping bands
    if (band === 0) {
      runoffColors.push(0.98, 0.82, 0.08, 0.98, 0.82, 0.08);
    } else if (band === 1) {
      runoffColors.push(0.92, 0.15, 0.16, 0.92, 0.15, 0.16);
    } else {
      runoffColors.push(0.12, 0.31, 0.68, 0.98, 0.82, 0.08);
    }

    if (i < segments) {
      const c = i * 4;
      runoffIndices.push(c, c + 1, c + 4, c + 1, c + 5, c + 4);
      runoffIndices.push(c + 2, c + 3, c + 6, c + 3, c + 7, c + 6);
    }
  }
  const runoffGeo = trackGeo(new THREE.BufferGeometry());
  runoffGeo.setAttribute('position', new THREE.Float32BufferAttribute(runoffVerts, 3));
  runoffGeo.setAttribute('color', new THREE.Float32BufferAttribute(runoffColors, 3));
  runoffGeo.setIndex(runoffIndices);
  runoffGeo.computeVertexNormals();
  const runoffMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
  runoffMesh.receiveShadow = true;
  group.add(runoffMesh);

  // Surrounding outdoor terrain plane tinted rich Ardennes forest green
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: new THREE.Color(cfg.groundHex).multiplyScalar(1.08),
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const terrain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1600, 1600)), terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.02;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Guardrail posts & sleek continuous silver ribbon rails along both sides of the circuit
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.05, 0.16));
  const railBeamGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.36, 16.5));
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      metalness: 0.72,
      roughness: 0.34,
    })
  );
  const railCount = 140;
  const railPosts = new THREE.InstancedMesh(railPostGeo, railMat, railCount * 2);
  const railBeams = new THREE.InstancedMesh(railBeamGeo, railMat, railCount * 2);
  const railDummy = new THREE.Object3D();
  let rIdx = 0;
  for (let i = 0; i < railCount; i++) {
    const u = i / railCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    _right.crossVectors(tan, _up).normalize();
    const rotY = Math.atan2(tan.x, tan.z);
    for (const side of [-1, 1]) {
      const distOut = halfW + 9.8;
      railDummy.position.set(pt.x + _right.x * distOut * side, 0.52, pt.z + _right.z * distOut * side);
      railDummy.rotation.set(0, rotY, 0);
      railDummy.scale.set(1, 1, 1);
      railDummy.updateMatrix();
      railPosts.setMatrixAt(rIdx, railDummy.matrix);

      railDummy.position.set(pt.x + _right.x * distOut * side, 0.76, pt.z + _right.z * distOut * side);
      railDummy.updateMatrix();
      railBeams.setMatrixAt(rIdx, railDummy.matrix);
      rIdx++;
    }
  }
  railPosts.instanceMatrix.needsUpdate = true;
  railBeams.instanceMatrix.needsUpdate = true;
  railPosts.computeBoundingSphere();
  railBeams.computeBoundingSphere();
  group.add(railPosts, railBeams);

  // Dynamic Racing Line Chevrons painted along the centerline (matching Ford GT screenshot)
  const racingLineGroup = new THREE.Group();
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 1.8);
  arrowShape.lineTo(1.25, -0.4);
  arrowShape.lineTo(0.65, -0.4);
  arrowShape.lineTo(0, 0.75);
  arrowShape.lineTo(-0.65, -0.4);
  arrowShape.lineTo(-1.25, -0.4);
  arrowShape.closePath();
  const arrowGeo = trackGeo(new THREE.ShapeGeometry(arrowShape));
  arrowGeo.rotateX(-Math.PI / 2);
  const arrowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  const arrowCount = 68;
  const arrows = new THREE.InstancedMesh(arrowGeo, arrowMat, arrowCount);
  for (let i = 0; i < arrowCount; i++) {
    const u = i / arrowCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    railDummy.position.set(pt.x, 0.066, pt.z);
    railDummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    railDummy.scale.set(1, 1, 1);
    railDummy.updateMatrix();
    arrows.setMatrixAt(i, railDummy.matrix);
  }
  arrows.instanceMatrix.needsUpdate = true;
  arrows.computeBoundingSphere();
  racingLineGroup.add(arrows);
  group.add(racingLineGroup);

  // Track-specific scenic landmarks (Coastal Ocean & Futuristic City Skyline)
  if (trackId === 'coastal') {
    const oceanMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e6b8a,
        metalness: 0.35,
        roughness: 0.18,
      })
    );
    const ocean = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1800, 900)), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.15, -620);
    group.add(ocean);
  }

  if (trackId === 'apex') {
    const towerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.72,
        roughness: 0.25,
      })
    );
    const glowAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    const glowPinkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xec4899,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      })
    );
    const skylineCoords: [number, number, number, number, number][] = [
      [-140, -250, 26, 95, 26],
      [-95, -265, 20, 125, 22],
      [-45, -255, 28, 78, 24],
      [25, -265, 24, 140, 24],
      [90, -250, 30, 88, 28],
      [175, -230, 24, 112, 24],
      [285, -110, 26, 96, 26],
      [300, -45, 22, 130, 22],
      [290, 45, 28, 84, 24],
      [-285, -90, 24, 108, 24],
      [-295, 25, 28, 92, 26],
      [-265, 165, 22, 118, 22],
    ];
    skylineCoords.forEach(([x, z, w, h, d], idx) => {
      const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), towerMat);
      b.position.set(x, h / 2, z);
      group.add(b);
      const strip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.8, 1.8, d + 0.8)),
        idx % 2 === 0 ? glowAccentMat : glowPinkMat
      );
      strip.position.set(x, h - 8, z);
      group.add(strip);
    });
  }

  // Start/Finish Gantry Arch
  const startPt = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0).normalize();
  const gantry = new THREE.Group();
  gantry.position.copy(startPt);
  gantry.lookAt(startPt.x + startTan.x, 0, startPt.z + startTan.z);

  const pillarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262f40, metalness: 0.7, roughness: 0.35 }));
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );

  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.9, 8.2, 0.9));
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(side * (halfW + 1.8), 4.1, 0);
    p.castShadow = true;
    gantry.add(p);
  }
  const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 4.5, 1.35, 1.1)), pillarMat);
  beam.position.set(0, 8.2, 0);
  beam.castShadow = true;
  gantry.add(beam);

  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 3.2, 0.25, 1.18)), accentMat);
  stripe.position.set(0, 7.65, 0);
  gantry.add(stripe);

  const cols = Math.floor(width / 1.6);
  const tileGeo = trackGeo(new THREE.PlaneGeometry(width / cols, 1.2));
  const whiteTileMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }));
  const blackTileMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x111827 }));
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < cols; col++) {
      const m = (row + col) % 2 === 0 ? whiteTileMat : blackTileMat;
      const tile = new THREE.Mesh(tileGeo, m);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(-halfW + (width / cols) * (col + 0.5), 0.068, (row - 0.5) * 1.2);
      gantry.add(tile);
    }
  }
  group.add(gantry);

  // Trackside light towers
  const poleCount = 24;
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 9.5, 8));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4455, metalness: 0.75, roughness: 0.38 }));
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);

  const lampGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.28, 0.55));
  const lampMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.3 })
  );
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, poleCount);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < poleCount; i++) {
    const u = (i + 0.5) / poleCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    _right.crossVectors(tan, _up).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const distOut = halfW + 4.4;

    dummy.position.set(pt.x + _right.x * distOut * side, 4.75, pt.z + _right.z * distOut * side);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pt.x + _right.x * (distOut - 0.8) * side, 9.5, pt.z + _right.z * (distOut - 0.8) * side);
    dummy.updateMatrix();
    lamps.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  lamps.computeBoundingSphere();
  group.add(poles, lamps);

  // Covered Main Grandstand along Start/Finish Straight
  const standGroup = new THREE.Group();
  standGroup.position.copy(startPt);
  standGroup.lookAt(startPt.x + startTan.x, 0, startPt.z + startTan.z);
  const standSide = halfW + 10.5;

  const concreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.85, metalness: 0.1 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4659, roughness: 0.45, metalness: 0.65 }));
  const seatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65, metalness: 0.05 }));

  // 4 tiered spectator steps
  for (let t = 0; t < 4; t++) {
    const tier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.3 + t * 1.1, 46)), t % 2 === 0 ? concreteMat : seatMat);
    tier.position.set(standSide + t * 2.2, (1.3 + t * 1.1) / 2, 0);
    tier.castShadow = true;
    tier.receiveShadow = true;
    standGroup.add(tier);
  }
  // Roof canopy + rear pillars
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.5, 0.55, 48)), roofMat);
  roof.position.set(standSide + 3.2, 10.2, 0);
  roof.rotation.z = 0.08;
  roof.castShadow = true;
  standGroup.add(roof);

  const standPillarGeo = trackGeo(new THREE.BoxGeometry(0.45, 10.2, 0.45));
  for (let z = -20; z <= 20; z += 10) {
    const sp = new THREE.Mesh(standPillarGeo, pillarMat);
    sp.position.set(standSide + 7.4, 5.1, z);
    standGroup.add(sp);
  }
  group.add(standGroup);

  // Corner warning chevron boards along outer apex edges of sharp bends
  const chevronTransforms: { pos: THREE.Vector3; rotY: number }[] = [];
  const sampleCount = 72;
  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const d = u * length;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    const uPrev = (((i - 1) + sampleCount) % sampleCount) / sampleCount;
    const uNext = ((i + 1) % sampleCount) / sampleCount;
    _pA.copy(curve.getPointAt(uPrev));
    _pC.copy(curve.getPointAt(uNext));
    _t1.subVectors(pt, _pA).normalize();
    _t2.subVectors(_pC, pt).normalize();
    const turnAngle = Math.acos(Math.max(-1, Math.min(1, _t1.dot(_t2))));
    if (turnAngle > 0.14 && d > 40) {
      // Cross product Y determines turn direction so board sits on the OUTSIDE of the corner
      const crossY = _t1.x * _t2.z - _t1.z * _t2.x;
      const side = crossY > 0 ? -1 : 1;
      _right.crossVectors(tan, _up).normalize();
      const bPos = new THREE.Vector3(
        pt.x + _right.x * (halfW + 2.6) * side,
        1.15,
        pt.z + _right.z * (halfW + 2.6) * side
      );
      chevronTransforms.push({ pos: bPos, rotY: Math.atan2(tan.x, tan.z) });
    }
  }
  if (chevronTransforms.length > 0) {
    const chevGeo = trackGeo(new THREE.BoxGeometry(0.28, 1.15, 2.8));
    const chevMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      })
    );
    const chevrons = new THREE.InstancedMesh(chevGeo, chevMat, chevronTransforms.length);
    chevronTransforms.forEach((ct, idx) => {
      dummy.position.copy(ct.pos);
      dummy.rotation.set(0, ct.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chevrons.setMatrixAt(idx, dummy.matrix);
    });
    chevrons.instanceMatrix.needsUpdate = true;
    chevrons.computeBoundingSphere();
    group.add(chevrons);
  }

  // Outer perimeter pine trees
  const treePositions: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 160; i++) {
    const angle = (i / 160) * Math.PI * 2 + Math.sin(i * 17.3) * 0.1;
    const rad = 260 + ((i * 73) % 190);
    treePositions.push({
      x: Math.cos(angle) * rad,
      z: Math.sin(angle) * rad,
      s: 0.78 + ((i * 31) % 10) * 0.055,
    });
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.45, 3.2, 6));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.92 }));
  const canopyGeo = trackGeo(new THREE.ConeGeometry(2.8, 8.6, 7));
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: trackId === 'alpine' ? 0x1e3830 : trackId === 'coastal' ? 0x1c4238 : 0x1d3b2b,
      roughness: 0.88,
    })
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);

  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 1.6 * tp.s, tp.z);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 6.2 * tp.s, tp.z);
    dummy.updateMatrix();
    canopies.setMatrixAt(idx, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  group.add(trunks, canopies);

  // Horizon snow-capped Alpine mountain range surrounding the circuit
  const peakBaseGeo = trackGeo(new THREE.ConeGeometry(125, 130, 7));
  const peakSnowGeo = trackGeo(new THREE.ConeGeometry(46, 48, 7));
  const mountainMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x455863, roughness: 0.94 }));
  const snowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeaf2f8, roughness: 0.8 }));
  const hillCoords = [
    [-440, -340, 1.5],
    [0, -490, 2.0],
    [410, -360, 1.7],
    [490, 40, 1.4],
    [360, 410, 1.3],
    [-120, 480, 1.5],
    [-460, 240, 1.6],
    [-510, -60, 1.8],
  ];
  hillCoords.forEach(([x, z, s], idx) => {
    const base = new THREE.Mesh(peakBaseGeo, mountainMat);
    base.position.set(x, 58 * s, z);
    base.rotation.y = idx * 0.7;
    base.scale.set(s * 1.15, s, s * 1.15);
    group.add(base);

    const snow = new THREE.Mesh(peakSnowGeo, snowMat);
    snow.position.set(x, 102 * s, z);
    snow.rotation.y = idx * 0.7;
    snow.scale.set(s * 1.15, s, s * 1.15);
    group.add(snow);
  });

  const sampleAtDistance = (
    dist: number,
    lateralOffset: number,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3
  ) => {
    const wrapped = ((dist % length) + length) % length;
    const u = wrapped / length;
    curve.getPointAt(u, outPos);
    curve.getTangentAt(u, outTangent).normalize();
    _right.crossVectors(outTangent, _up).normalize();
    outPos.x += _right.x * lateralOffset;
    outPos.z += _right.z * lateralOffset;
  };

  const getTurnRadiusAtDistance = (dist: number): number => {
    const step = 10;
    const uA = (((dist - step) % length) + length) % length / length;
    const uB = (((dist % length) + length) % length) / length;
    const uC = (((dist + step) % length) + length) % length / length;
    curve.getPointAt(uA, _pA);
    curve.getPointAt(uB, _pB);
    curve.getPointAt(uC, _pC);
    _t1.subVectors(_pB, _pA).normalize();
    _t2.subVectors(_pC, _pB).normalize();
    const dot = Math.max(-1, Math.min(1, _t1.dot(_t2)));
    const angle = Math.acos(dot);
    if (angle < 0.015) return Infinity;
    return Math.max(24, Math.min(280, step / angle));
  };

  const minimap = computeTrackMinimap(trackId);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    id: trackId,
    name: cfg.name,
    group,
    curve,
    length,
    width,
    racingLineGroup,
    minimap,
    sampleAtDistance,
    getTurnRadiusAtDistance,
    dispose,
  };
}
