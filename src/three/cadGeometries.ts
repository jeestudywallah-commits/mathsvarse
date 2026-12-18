import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CadGeometryParams, CadMaterialPreset, CadObject, SerializedMeshData } from '../math/cadTypes';

const TEXTURE_CACHE: Record<string, THREE.CanvasTexture> = {};

function getWoodTexture(): THREE.CanvasTexture {
  if (TEXTURE_CACHE.wood) return TEXTURE_CACHE.wood;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#a46e42';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const wave = Math.sin(y * 0.14) * 14;
      ctx.strokeStyle = y % 6 === 0 ? 'rgba(84,48,22,0.34)' : 'rgba(196,142,88,0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  TEXTURE_CACHE.wood = tex;
  return tex;
}

function getConcreteTexture(): THREE.CanvasTexture {
  if (TEXTURE_CACHE.concrete) return TEXTURE_CACHE.concrete;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8b95a5';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const shade = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.14)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  TEXTURE_CACHE.concrete = tex;
  return tex;
}

export function getPresetMaterialProps(preset: CadMaterialPreset): {
  roughness: number;
  metalness: number;
  opacity: number;
} {
  switch (preset) {
    case 'metallic':
      return { roughness: 0.25, metalness: 0.85, opacity: 1 };
    case 'chrome':
      return { roughness: 0.08, metalness: 0.98, opacity: 1 };
    case 'glass':
      return { roughness: 0.08, metalness: 0.05, opacity: 0.42 };
    case 'wood':
      return { roughness: 0.78, metalness: 0.02, opacity: 1 };
    case 'rubber':
      return { roughness: 0.9, metalness: 0.02, opacity: 1 };
    case 'concrete':
      return { roughness: 0.94, metalness: 0.02, opacity: 1 };
    case 'plastic':
    default:
      return { roughness: 0.42, metalness: 0.08, opacity: 1 };
  }
}

export function createCadMaterial(obj: CadObject, isSoftwareGl: boolean, isSelected = false): THREE.Material {
  if (obj.isHole) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f43f5e'),
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      emissive: new THREE.Color(isSelected ? '#fb7185' : '#881337'),
      emissiveIntensity: isSelected ? 0.38 : 0.15,
    });
  }

  const baseColor = new THREE.Color(obj.color || '#38bdf8');
  const map =
    obj.material === 'wood'
      ? getWoodTexture()
      : obj.material === 'concrete'
        ? getConcreteTexture()
        : null;

  const isTransparent = obj.opacity < 0.99 || obj.material === 'glass';
  const effectiveOpacity = obj.material === 'glass' ? Math.min(obj.opacity, 0.55) : obj.opacity;

  if (obj.material === 'glass' || obj.material === 'chrome') {
    return new THREE.MeshPhysicalMaterial({
      color: baseColor,
      roughness: obj.roughness,
      metalness: obj.metalness,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      transmission: !isSoftwareGl && obj.material === 'glass' ? 0.65 : 0,
      ior: 1.52,
      transparent: isTransparent,
      opacity: effectiveOpacity,
      depthWrite: !isTransparent,
      emissive: new THREE.Color(isSelected ? '#38bdf8' : '#000000'),
      emissiveIntensity: isSelected ? 0.16 : 0,
    });
  }

  return new THREE.MeshStandardMaterial({
    color: baseColor,
    map,
    roughness: obj.roughness,
    metalness: obj.metalness,
    transparent: isTransparent,
    opacity: effectiveOpacity,
    depthWrite: !isTransparent,
    emissive: new THREE.Color(isSelected ? '#38bdf8' : '#000000'),
    emissiveIntensity: isSelected ? 0.16 : 0,
  });
}

/**
 * Ensures geometry has position, normal, and uv attributes and is ready for CSG or STL export.
 */
export function normalizeGeometryAttributes(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const pos = g.attributes.position;
  if (!g.attributes.uv && pos) {
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.25 + 0.5;
      uvs[i * 2 + 1] = pos.getZ(i) * 0.25 + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function subdivideGeometry(geo: THREE.BufferGeometry, levels: number): THREE.BufferGeometry {
  let current = geo.index ? geo.toNonIndexed() : geo.clone();
  const clamped = Math.max(0, Math.min(2, Math.round(levels)));
  for (let pass = 0; pass < clamped; pass++) {
    const pos = current.attributes.position;
    if (!pos || pos.count > 24000) break;
    const triCount = Math.floor(pos.count / 3);
    const out = new Float32Array(triCount * 4 * 3 * 3);
    let ptr = 0;
    const writeTri = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number
    ) => {
      out[ptr++] = ax; out[ptr++] = ay; out[ptr++] = az;
      out[ptr++] = bx; out[ptr++] = by; out[ptr++] = bz;
      out[ptr++] = cx; out[ptr++] = cy; out[ptr++] = cz;
    };
    for (let t = 0; t < triCount; t++) {
      const i = t * 3;
      const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
      const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
      const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
      const mabx = (ax + bx) * 0.5, maby = (ay + by) * 0.5, mabz = (az + bz) * 0.5;
      const mbcx = (bx + cx) * 0.5, mbcy = (by + cy) * 0.5, mbcz = (bz + cz) * 0.5;
      const mcax = (cx + ax) * 0.5, mcay = (cy + ay) * 0.5, mcaz = (cz + az) * 0.5;
      writeTri(ax, ay, az, mabx, maby, mabz, mcax, mcay, mcaz);
      writeTri(mabx, maby, mabz, bx, by, bz, mbcx, mbcy, mbcz);
      writeTri(mcax, mcay, mcaz, mbcx, mbcy, mbcz, cx, cy, cz);
      writeTri(mabx, maby, mabz, mbcx, mbcy, mbcz, mcax, mcay, mcaz);
    }
    const next = new THREE.BufferGeometry();
    next.setAttribute('position', new THREE.BufferAttribute(out, 3));
    next.computeVertexNormals();
    current.dispose();
    current = next;
  }
  return normalizeGeometryAttributes(current);
}

function fitGeometryToDimensions(
  geo: THREE.BufferGeometry,
  targetW: number,
  targetH: number,
  targetD: number,
  center = true
): THREE.BufferGeometry {
  geo.computeBoundingBox();
  if (center) geo.center();
  geo.computeBoundingBox();
  const size = new THREE.Vector3();
  geo.boundingBox?.getSize(size);
  const sx = size.x > 1e-4 ? targetW / size.x : 1;
  const sy = size.y > 1e-4 ? targetH / size.y : 1;
  const sz = size.z > 1e-4 ? targetD / size.z : 1;
  geo.scale(sx, sy, sz);
  return normalizeGeometryAttributes(geo);
}

function buildExtrudedBox(w: number, h: number, d: number, cornerRadius: number, bevelSize: number): THREE.BufferGeometry {
  if (cornerRadius <= 0.01 && bevelSize <= 0.01) {
    return new THREE.BoxGeometry(w, h, d, 2, 2, 2);
  }
  const r = Math.min(cornerRadius, w * 0.45, d * 0.45);
  const shape = new THREE.Shape();
  const hw = w / 2 - r;
  const hd = d / 2 - r;
  shape.moveTo(-hw, -d / 2);
  shape.lineTo(hw, -d / 2);
  if (r > 0.005) shape.absarc(hw, -hd, r, -Math.PI / 2, 0, false);
  else shape.lineTo(w / 2, -d / 2);
  shape.lineTo(w / 2, hd);
  if (r > 0.005) shape.absarc(hw, hd, r, 0, Math.PI / 2, false);
  else shape.lineTo(w / 2, d / 2);
  shape.lineTo(-hw, d / 2);
  if (r > 0.005) shape.absarc(-hw, hd, r, Math.PI / 2, Math.PI, false);
  else shape.lineTo(-w / 2, d / 2);
  shape.lineTo(-w / 2, -hd);
  if (r > 0.005) shape.absarc(-hw, -hd, r, Math.PI, Math.PI * 1.5, false);
  else shape.lineTo(-w / 2, -d / 2);

  const b = Math.min(bevelSize, h * 0.25, w * 0.15, d * 0.15);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, h - b * 2),
    bevelEnabled: b > 0.005,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  return fitGeometryToDimensions(geo, w, h, d, true);
}

function buildGearGeometry(w: number, h: number, d: number, teethCount: number, boreRatio: number): THREE.BufferGeometry {
  const outerR = Math.min(w, d) * 0.5;
  const teeth = Math.max(6, Math.min(36, Math.round(teethCount)));
  const rootR = outerR * 0.8;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.35;
    const a3 = a0 + step * 0.65;
    const a4 = a0 + step * 0.8;
    const p0x = Math.cos(a0) * rootR, p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const boreR = Math.max(0.08, Math.min(rootR * 0.65, outerR * boreRatio));
  const hole = new THREE.Path();
  hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelSize: Math.min(0.04, h * 0.12),
    bevelThickness: Math.min(0.04, h * 0.12),
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return fitGeometryToDimensions(geo, w, h, d, true);
}

// Procedural 5x7 geometric stroke paths for 3D Text without external font JSON files
const GLYPH_RECTS: Record<string, [number, number, number, number][]> = {
  A: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0.8, 0.6, 0.2], [0.2, 0.42, 0.6, 0.18]],
  B: [[0, 0, 0.2, 1], [0.2, 0.8, 0.6, 0.2], [0.2, 0.42, 0.55, 0.16], [0.2, 0, 0.6, 0.2], [0.75, 0.58, 0.2, 0.22], [0.8, 0.18, 0.2, 0.26]],
  C: [[0, 0, 0.2, 1], [0.2, 0.8, 0.7, 0.2], [0.2, 0, 0.7, 0.2]],
  D: [[0, 0, 0.2, 1], [0.2, 0.8, 0.55, 0.2], [0.2, 0, 0.55, 0.2], [0.75, 0.18, 0.2, 0.64]],
  E: [[0, 0, 0.2, 1], [0.2, 0.8, 0.7, 0.2], [0.2, 0.42, 0.55, 0.18], [0.2, 0, 0.7, 0.2]],
  F: [[0, 0, 0.2, 1], [0.2, 0.8, 0.7, 0.2], [0.2, 0.42, 0.55, 0.18]],
  G: [[0, 0, 0.2, 1], [0.2, 0.8, 0.7, 0.2], [0.2, 0, 0.7, 0.2], [0.7, 0.18, 0.2, 0.3], [0.48, 0.38, 0.42, 0.16]],
  H: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0.42, 0.6, 0.18]],
  I: [[0.15, 0.8, 0.7, 0.2], [0.4, 0.2, 0.2, 0.6], [0.15, 0, 0.7, 0.2]],
  J: [[0.7, 0.15, 0.2, 0.85], [0.15, 0, 0.65, 0.2], [0.05, 0.15, 0.2, 0.2]],
  K: [[0, 0, 0.2, 1], [0.2, 0.42, 0.3, 0.18], [0.45, 0.58, 0.25, 0.2], [0.68, 0.78, 0.24, 0.22], [0.45, 0.24, 0.25, 0.2], [0.68, 0, 0.24, 0.24]],
  L: [[0, 0, 0.2, 1], [0.2, 0, 0.7, 0.2]],
  M: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0.65, 0.2, 0.2], [0.4, 0.45, 0.2, 0.22], [0.6, 0.65, 0.2, 0.2]],
  N: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0.55, 0.2, 0.25], [0.4, 0.35, 0.2, 0.25], [0.6, 0.15, 0.2, 0.25]],
  O: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0.8, 0.6, 0.2], [0.2, 0, 0.6, 0.2]],
  P: [[0, 0, 0.2, 1], [0.2, 0.8, 0.6, 0.2], [0.2, 0.42, 0.6, 0.18], [0.78, 0.58, 0.2, 0.24]],
  R: [[0, 0, 0.2, 1], [0.2, 0.8, 0.6, 0.2], [0.2, 0.42, 0.6, 0.18], [0.78, 0.58, 0.2, 0.24], [0.6, 0, 0.25, 0.42]],
  S: [[0, 0.5, 0.2, 0.5], [0.2, 0.8, 0.7, 0.2], [0.2, 0.42, 0.6, 0.18], [0.78, 0, 0.2, 0.45], [0, 0, 0.78, 0.2]],
  T: [[0, 0.8, 1, 0.2], [0.4, 0, 0.2, 0.8]],
  U: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0, 0.6, 0.2]],
  V: [[0, 0.35, 0.2, 0.65], [0.8, 0.35, 0.2, 0.65], [0.2, 0.15, 0.2, 0.25], [0.6, 0.15, 0.2, 0.25], [0.38, 0, 0.24, 0.18]],
  W: [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.4, 0.15, 0.2, 0.45], [0.2, 0, 0.2, 0.2], [0.6, 0, 0.2, 0.2]],
  X: [[0, 0.7, 0.24, 0.3], [0.76, 0.7, 0.24, 0.3], [0.34, 0.36, 0.32, 0.32], [0, 0, 0.24, 0.3], [0.76, 0, 0.24, 0.3]],
  Y: [[0, 0.55, 0.22, 0.45], [0.78, 0.55, 0.22, 0.45], [0.38, 0, 0.24, 0.58]],
  Z: [[0, 0.8, 0.95, 0.2], [0.45, 0.45, 0.3, 0.22], [0.2, 0.22, 0.3, 0.22], [0, 0, 0.95, 0.2]],
  '0': [[0, 0, 0.2, 1], [0.8, 0, 0.2, 1], [0.2, 0.8, 0.6, 0.2], [0.2, 0, 0.6, 0.2]],
  '1': [[0.4, 0, 0.2, 1], [0.2, 0.72, 0.25, 0.2], [0.2, 0, 0.6, 0.2]],
  '2': [[0, 0.8, 0.9, 0.2], [0.72, 0.45, 0.2, 0.35], [0.15, 0.42, 0.65, 0.18], [0, 0, 0.2, 0.45], [0.2, 0, 0.75, 0.2]],
  '3': [[0, 0.8, 0.9, 0.2], [0.72, 0, 0.2, 0.8], [0.25, 0.42, 0.5, 0.18], [0, 0, 0.75, 0.2]],
};

function buildProceduralTextGeometry(text: string, w: number, h: number, d: number): THREE.BufferGeometry {
  const clean = (text || 'MATH').toUpperCase().slice(0, 10);
  const pieces: THREE.BufferGeometry[] = [];
  let cursor = 0;
  for (const ch of clean) {
    if (ch === ' ') {
      cursor += 0.7;
      continue;
    }
    const rects = GLYPH_RECTS[ch] ?? GLYPH_RECTS.O;
    for (const [rx, ry, rw, rh] of rects) {
      const box = new THREE.BoxGeometry(rw, rh, 1);
      box.translate(cursor + rx + rw * 0.5, ry + rh * 0.5, 0);
      pieces.push(normalizeGeometryAttributes(box));
    }
    cursor += 1.25;
  }
  if (pieces.length === 0) {
    return new THREE.BoxGeometry(w, h, d);
  }
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((p) => p.dispose());
  if (!merged) return new THREE.BoxGeometry(w, h, d);
  return fitGeometryToDimensions(merged, w, h, d, true);
}

export function buildCadGeometry(obj: CadObject): THREE.BufferGeometry {
  // Custom serialized mesh (from CSG Booleans, Revolve, Imported STL/OBJ/GLB, or Vertex Edit)
  if (obj.customMesh && obj.customMesh.positions.length >= 9) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(obj.customMesh.positions, 3));
    if (obj.customMesh.normals && obj.customMesh.normals.length === obj.customMesh.positions.length) {
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(obj.customMesh.normals, 3));
    } else {
      geo.computeVertexNormals();
    }
    if (obj.customMesh.uvs && obj.customMesh.uvs.length >= (obj.customMesh.positions.length / 3) * 2) {
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(obj.customMesh.uvs, 2));
    }
    if (obj.customMesh.indices && obj.customMesh.indices.length >= 3) {
      geo.setIndex(obj.customMesh.indices);
    }
    let out = normalizeGeometryAttributes(geo);
    if (obj.params.subdivisionLevel > 0) {
      out = subdivideGeometry(out, obj.params.subdivisionLevel);
    }
    return out;
  }

  const p: CadGeometryParams = obj.params;
  const w = Math.max(0.15, p.width);
  const h = Math.max(0.15, p.height);
  const d = Math.max(0.15, p.depth);
  const seg = Math.max(6, Math.min(64, Math.round(p.segments)));

  let geo: THREE.BufferGeometry;

  switch (obj.kind) {
    case 'cube':
      geo = buildExtrudedBox(w, h, d, p.cornerRadius, p.bevelSize);
      break;
    case 'sphere':
      geo = new THREE.SphereGeometry(0.5, seg, Math.max(8, Math.floor(seg * 0.75)));
      geo.scale(w, h, d);
      break;
    case 'cylinder':
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, seg, 1, false);
      geo.scale(w, h, d);
      break;
    case 'cone':
      geo = new THREE.ConeGeometry(0.5, 1, seg, 1, false);
      geo.scale(w, h, d);
      break;
    case 'pyramid':
      geo = new THREE.ConeGeometry(0.707, 1, Math.max(3, Math.round(p.sides || 4)), 1, false);
      geo.rotateY(Math.PI / 4);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    case 'torus': {
      const major = Math.max(0.25, Math.min(w, d) * 0.5 - p.tubeThickness * 0.5);
      const tubeR = Math.max(0.06, Math.min(major * 0.65, p.tubeThickness * 0.5));
      geo = new THREE.TorusGeometry(major, tubeR, Math.max(10, Math.floor(seg * 0.7)), seg);
      geo.rotateX(Math.PI / 2);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'wedge': {
      const s = new THREE.Shape();
      s.moveTo(-0.5, -0.5);
      s.lineTo(0.5, -0.5);
      s.lineTo(-0.5, 0.5);
      s.closePath();
      geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'roof': {
      const s = new THREE.Shape();
      s.moveTo(-0.5, -0.5);
      s.lineTo(0.5, -0.5);
      s.lineTo(0, 0.5);
      s.closePath();
      geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'tube': {
      const rOut = 0.5;
      const rIn = Math.max(0.12, 0.5 - Math.min(0.35, p.tubeThickness * 0.25));
      const shape = new THREE.Shape();
      shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: seg });
      geo.rotateX(-Math.PI / 2);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'prism':
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1, false);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    case 'polygon': {
      const sides = Math.max(3, Math.min(16, Math.round(p.sides || 6)));
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, sides, 1, false);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'text':
      geo = buildProceduralTextGeometry(p.textValue, w, h, d);
      break;
    case 'custom_poly': {
      const pts = p.profilePoints && p.profilePoints.length >= 3
        ? p.profilePoints
        : [
            [-1, -0.8] as [number, number],
            [1, -0.8] as [number, number],
            [1.2, 0.2] as [number, number],
            [0, 1.1] as [number, number],
            [-1.2, 0.2] as [number, number],
          ];
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      geo = new THREE.ExtrudeGeometry(shape, {
        depth: 1,
        bevelEnabled: p.bevelSize > 0.01,
        bevelSize: Math.min(0.1, p.bevelSize),
        bevelThickness: Math.min(0.1, p.bevelSize),
        bevelSegments: 2,
      });
      geo.rotateX(-Math.PI / 2);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'gear':
      geo = buildGearGeometry(w, h, d, p.teethCount || 14, 0.25);
      break;
    case 'spring': {
      const turns = Math.max(2, Math.min(12, Math.round(p.coilTurns || 5)));
      const pts: THREE.Vector3[] = [];
      const steps = turns * 18;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const angle = t * turns * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(angle) * 0.45, (t - 0.5), Math.sin(angle) * 0.45));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      geo = new THREE.TubeGeometry(curve, steps, Math.max(0.04, Math.min(0.14, p.tubeThickness * 0.3)), 10, false);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'pipe': {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.5, -0.5, 0),
        new THREE.Vector3(-0.5, 0.5, 0),
        new THREE.Vector3(0.5, 0.5, 0)
      );
      geo = new THREE.TubeGeometry(curve, Math.max(12, seg), Math.max(0.12, Math.min(0.32, p.tubeThickness * 0.5)), 16, false);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'wheel': {
      const pts = [
        new THREE.Vector2(0.14, -0.35),
        new THREE.Vector2(0.34, -0.35),
        new THREE.Vector2(0.42, -0.45),
        new THREE.Vector2(0.5, -0.45),
        new THREE.Vector2(0.5, 0.45),
        new THREE.Vector2(0.42, 0.45),
        new THREE.Vector2(0.34, 0.35),
        new THREE.Vector2(0.14, 0.35),
        new THREE.Vector2(0.14, -0.35),
      ];
      geo = new THREE.LatheGeometry(pts, Math.max(16, seg));
      geo.rotateX(Math.PI / 2);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'axle': {
      const shaft = normalizeGeometryAttributes(new THREE.CylinderGeometry(0.18, 0.18, 1, Math.max(12, seg)));
      shaft.rotateZ(Math.PI / 2);
      const c1 = normalizeGeometryAttributes(new THREE.CylinderGeometry(0.35, 0.35, 0.12, Math.max(12, seg)));
      c1.rotateZ(Math.PI / 2);
      c1.translate(-0.36, 0, 0);
      const c2 = normalizeGeometryAttributes(new THREE.CylinderGeometry(0.35, 0.35, 0.12, Math.max(12, seg)));
      c2.rotateZ(Math.PI / 2);
      c2.translate(0.36, 0, 0);
      geo = mergeGeometries([shaft, c1, c2], false) ?? shaft;
      shaft.dispose(); c1.dispose(); c2.dispose();
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'bearing': {
      const parts: THREE.BufferGeometry[] = [];
      const outer = new THREE.TorusGeometry(0.44, 0.08, 12, Math.max(18, seg));
      outer.rotateX(Math.PI / 2);
      parts.push(normalizeGeometryAttributes(outer));
      const inner = new THREE.TorusGeometry(0.22, 0.06, 12, Math.max(18, seg));
      inner.rotateX(Math.PI / 2);
      parts.push(normalizeGeometryAttributes(inner));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ball = new THREE.SphereGeometry(0.075, 10, 10);
        ball.translate(Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33);
        parts.push(normalizeGeometryAttributes(ball));
      }
      geo = mergeGeometries(parts, false) ?? parts[0];
      parts.forEach((pt) => pt.dispose());
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'bridge': {
      const shape = new THREE.Shape();
      shape.moveTo(-0.5, -0.5);
      shape.lineTo(-0.36, -0.5);
      shape.absarc(0, -0.5, 0.36, Math.PI, 0, true);
      shape.lineTo(0.5, -0.5);
      shape.lineTo(0.5, 0.25);
      shape.lineTo(-0.5, 0.25);
      shape.closePath();
      geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: Math.max(12, seg) });
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'stairs': {
      const steps = Math.max(3, Math.min(12, Math.round(p.sides || 6)));
      const shape = new THREE.Shape();
      shape.moveTo(-0.5, -0.5);
      shape.lineTo(0.5, -0.5);
      for (let i = steps; i >= 1; i--) {
        const xRight = -0.5 + (i / steps);
        const xLeft = -0.5 + ((i - 1) / steps);
        const yTop = -0.5 + (i / steps);
        shape.lineTo(xRight, yTop);
        shape.lineTo(xLeft, yTop);
      }
      shape.closePath();
      geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'door': {
      const frame = normalizeGeometryAttributes(new THREE.BoxGeometry(1, 1, 0.55));
      const panel = normalizeGeometryAttributes(new THREE.BoxGeometry(0.76, 0.88, 0.9));
      panel.translate(0, -0.04, 0);
      const knob = normalizeGeometryAttributes(new THREE.SphereGeometry(0.07, 10, 10));
      knob.translate(0.28, -0.05, 0.52);
      geo = mergeGeometries([frame, panel, knob], false) ?? frame;
      frame.dispose(); panel.dispose(); knob.dispose();
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'window': {
      const outer = new THREE.Shape();
      outer.moveTo(-0.5, -0.5); outer.lineTo(0.5, -0.5); outer.lineTo(0.5, 0.5); outer.lineTo(-0.5, 0.5); outer.closePath();
      const hole1 = new THREE.Path();
      hole1.moveTo(-0.4, -0.4); hole1.lineTo(-0.04, -0.4); hole1.lineTo(-0.04, 0.4); hole1.lineTo(-0.4, 0.4); hole1.closePath();
      const hole2 = new THREE.Path();
      hole2.moveTo(0.04, -0.4); hole2.lineTo(0.4, -0.4); hole2.lineTo(0.4, 0.4); hole2.lineTo(0.04, 0.4); hole2.closePath();
      outer.holes.push(hole1, hole2);
      geo = new THREE.ExtrudeGeometry(outer, { depth: 0.4, bevelEnabled: false });
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'robot_arm': {
      const linkShape = new THREE.Shape();
      linkShape.absarc(-0.35, 0, 0.22, Math.PI * 0.5, Math.PI * 1.5, false);
      linkShape.lineTo(0.35, -0.22);
      linkShape.absarc(0.35, 0, 0.22, -Math.PI * 0.5, Math.PI * 0.5, false);
      linkShape.closePath();
      const boss1 = new THREE.Path(); boss1.absarc(-0.35, 0, 0.09, 0, Math.PI * 2, true);
      const boss2 = new THREE.Path(); boss2.absarc(0.35, 0, 0.09, 0, Math.PI * 2, true);
      linkShape.holes.push(boss1, boss2);
      geo = new THREE.ExtrudeGeometry(linkShape, { depth: 0.4, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'mech_bracket': {
      const s = new THREE.Shape();
      s.moveTo(-0.5, -0.5);
      s.lineTo(0.5, -0.5);
      s.lineTo(0.5, -0.28);
      s.lineTo(-0.28, -0.28);
      s.lineTo(-0.28, 0.5);
      s.lineTo(-0.5, 0.5);
      s.closePath();
      geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    case 'revolve_mesh': {
      const pts = (p.profilePoints && p.profilePoints.length >= 3
        ? p.profilePoints
        : [
            [0, -0.5] as [number, number],
            [0.42, -0.5] as [number, number],
            [0.46, -0.1] as [number, number],
            [0.2, 0.25] as [number, number],
            [0.24, 0.5] as [number, number],
            [0, 0.5] as [number, number],
          ]
      ).map(([rx, ry]) => new THREE.Vector2(Math.max(0.01, Math.abs(rx)), ry));
      geo = new THREE.LatheGeometry(pts, seg);
      geo = fitGeometryToDimensions(geo, w, h, d, true);
      break;
    }
    default:
      geo = new THREE.BoxGeometry(w, h, d);
      break;
  }

  let normalized = normalizeGeometryAttributes(geo);
  if (geo !== normalized) geo.dispose();
  if (p.subdivisionLevel > 0) {
    normalized = subdivideGeometry(normalized, p.subdivisionLevel);
  }
  return normalized;
}

export function serializeBufferGeometry(geo: THREE.BufferGeometry): SerializedMeshData {
  const norm = normalizeGeometryAttributes(geo);
  const posAttr = norm.attributes.position;
  const normAttr = norm.attributes.normal;
  const uvAttr = norm.attributes.uv;
  const result: SerializedMeshData = {
    positions: Array.from(posAttr.array as Float32Array),
    normals: normAttr ? Array.from(normAttr.array as Float32Array) : undefined,
    uvs: uvAttr ? Array.from(uvAttr.array as Float32Array) : undefined,
  };
  if (norm !== geo) norm.dispose();
  return result;
}
