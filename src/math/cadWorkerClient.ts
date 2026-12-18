import { validateMeshForStl } from './cadMath';
import { SerializedMeshData, StlValidationReport } from './cadTypes';

const WORKER_SOURCE = `
self.onmessage = function(e) {
  const { id, type, payload } = e.data;
  if (type === 'validate_stl') {
    const mesh = payload;
    if (!mesh || !mesh.positions || mesh.positions.length < 9) {
      self.postMessage({
        id,
        result: {
          isValid: false,
          isManifold: false,
          vertexCount: 0,
          triangleCount: 0,
          boundaryEdges: 0,
          nonManifoldEdges: 0,
          degenerateTriangles: 0,
          issues: ['No mesh geometry present to export.']
        }
      });
      return;
    }
    const pos = mesh.positions;
    const idx = mesh.indices;
    const vertexCount = Math.floor(pos.length / 3);
    const triangleCount = idx ? Math.floor(idx.length / 3) : Math.floor(pos.length / 9);
    const issues = [];
    for (let i = 0; i < pos.length; i++) {
      if (!Number.isFinite(pos[i])) {
        issues.push('Geometry contains NaN or Infinity coordinates.');
        break;
      }
    }
    const keyForVert = (v) =>
      Math.round(pos[v * 3] * 1000) + ',' + Math.round(pos[v * 3 + 1] * 1000) + ',' + Math.round(pos[v * 3 + 2] * 1000);
    const edgeCounts = new Map();
    let degenerateTriangles = 0;
    for (let t = 0; t < triangleCount; t++) {
      const a = idx ? idx[t * 3] : t * 3;
      const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
      const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (Math.sqrt(nx * nx + ny * ny + nz * nz) < 1e-8) degenerateTriangles++;
      const ka = keyForVert(a), kb = keyForVert(b), kc = keyForVert(c);
      const pairs = [[ka, kb], [kb, kc], [kc, ka]];
      for (let p = 0; p < 3; p++) {
        const p1 = pairs[p][0], p2 = pairs[p][1];
        if (p1 === p2) continue;
        const ek = p1 < p2 ? p1 + '|' + p2 : p2 + '|' + p1;
        edgeCounts.set(ek, (edgeCounts.get(ek) || 0) + 1);
      }
    }
    let boundaryEdges = 0;
    let nonManifoldEdges = 0;
    edgeCounts.forEach((count) => {
      if (count === 1) boundaryEdges++;
      else if (count > 2) nonManifoldEdges++;
    });
    if (triangleCount === 0) issues.push('Mesh contains zero triangles.');
    if (degenerateTriangles > 0) issues.push(degenerateTriangles + ' zero-area triangle(s) detected.');
    if (boundaryEdges > 0) issues.push(boundaryEdges + ' open boundary edge(s) — surface is not watertight.');
    if (nonManifoldEdges > 0) issues.push(nonManifoldEdges + ' non-manifold edge(s) shared by >2 faces.');
    self.postMessage({
      id,
      result: {
        isValid: triangleCount > 0 && !issues.some((m) => m.includes('NaN')),
        isManifold: boundaryEdges === 0 && nonManifoldEdges === 0 && triangleCount > 0,
        vertexCount,
        triangleCount,
        boundaryEdges,
        nonManifoldEdges,
        degenerateTriangles,
        issues
      }
    });
  }
};
`;

let cachedWorker: Worker | null = null;
let jobSeq = 1;

function getGeometryWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (cachedWorker) return cachedWorker;
  try {
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    cachedWorker = new Worker(url);
    URL.revokeObjectURL(url);
    return cachedWorker;
  } catch {
    return null;
  }
}

export function validateMeshInWorker(mesh: SerializedMeshData): Promise<StlValidationReport> {
  const worker = getGeometryWorker();
  if (!worker) {
    return Promise.resolve(validateMeshForStl(mesh));
  }
  return new Promise((resolve) => {
    const id = jobSeq++;
    const timeout = window.setTimeout(() => {
      worker.removeEventListener('message', onMsg);
      resolve(validateMeshForStl(mesh));
    }, 2500);
    const onMsg = (e: MessageEvent<{ id: number; result: StlValidationReport }>) => {
      if (e.data?.id !== id) return;
      window.clearTimeout(timeout);
      worker.removeEventListener('message', onMsg);
      resolve(e.data.result);
    };
    worker.addEventListener('message', onMsg);
    worker.postMessage({ id, type: 'validate_stl', payload: mesh });
  });
}
