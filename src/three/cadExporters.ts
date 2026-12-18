import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_CAD_PARAMS } from '../math/cadMath';
import { CadObject, SerializedMeshData } from '../math/cadTypes';
import {
  buildCadGeometry,
  createCadMaterial,
  normalizeGeometryAttributes,
  serializeBufferGeometry,
} from './cadGeometries';

export function buildExportSceneGroup(objects: CadObject[]): THREE.Group {
  const group = new THREE.Group();
  for (const obj of objects) {
    if (!obj.visible || obj.isHole) continue;
    const geo = buildCadGeometry(obj);
    const mat = createCadMaterial(obj, true, false);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = obj.name;
    mesh.position.set(obj.position[0], obj.position[1], obj.position[2]);
    mesh.rotation.set(
      THREE.MathUtils.degToRad(obj.rotation[0]),
      THREE.MathUtils.degToRad(obj.rotation[1]),
      THREE.MathUtils.degToRad(obj.rotation[2])
    );
    mesh.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    mesh.updateMatrixWorld(true);
    group.add(mesh);
  }
  return group;
}

export function collectCombinedWorldMeshData(objects: CadObject[]): SerializedMeshData {
  const geos: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();

  for (const obj of objects) {
    if (!obj.visible || obj.isHole) continue;
    const geo = normalizeGeometryAttributes(buildCadGeometry(obj));
    pos.set(obj.position[0], obj.position[1], obj.position[2]);
    euler.set(
      THREE.MathUtils.degToRad(obj.rotation[0]),
      THREE.MathUtils.degToRad(obj.rotation[1]),
      THREE.MathUtils.degToRad(obj.rotation[2])
    );
    quat.setFromEuler(euler);
    scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
    mat4.compose(pos, quat, scale);
    geo.applyMatrix4(mat4);
    geos.push(geo);
  }

  if (geos.length === 0) {
    return { positions: [] };
  }

  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  const data = merged ? serializeBufferGeometry(merged) : { positions: [] };
  geos.forEach((g) => g.dispose());
  if (merged && !geos.includes(merged)) merged.dispose();
  return data;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function disposeGroup(group: THREE.Group) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export function exportSceneToStl(objects: CadObject[], filename = 'mathverse-model.stl'): void {
  const group = buildExportSceneGroup(objects);
  const exporter = new STLExporter();
  const buffer = exporter.parse(group, { binary: true });
  const bytes =
    buffer instanceof ArrayBuffer
      ? new Uint8Array(buffer)
      : new Uint8Array(buffer.buffer as ArrayBuffer, buffer.byteOffset, buffer.byteLength);
  const blob = new Blob([bytes.slice()], { type: 'application/octet-stream' });
  triggerDownload(blob, filename.endsWith('.stl') ? filename : `${filename}.stl`);
  disposeGroup(group);
}

export function exportSceneToObj(objects: CadObject[], filename = 'mathverse-model.obj'): void {
  const group = buildExportSceneGroup(objects);
  const exporter = new OBJExporter();
  const text = exporter.parse(group);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename.endsWith('.obj') ? filename : `${filename}.obj`);
  disposeGroup(group);
}

export async function exportSceneToGltf(
  objects: CadObject[],
  binary: boolean,
  filename = 'mathverse-model'
): Promise<void> {
  const group = buildExportSceneGroup(objects);
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      group,
      (res) => {
        if (res instanceof ArrayBuffer) {
          const blob = new Blob([res], { type: 'model/gltf-binary' });
          triggerDownload(blob, filename.endsWith('.glb') ? filename : `${filename}.glb`);
        } else {
          const json = JSON.stringify(res, null, 2);
          const blob = new Blob([json], { type: 'model/gltf+json' });
          triggerDownload(blob, filename.endsWith('.gltf') ? filename : `${filename}.gltf`);
        }
        disposeGroup(group);
        resolve();
      },
      (err) => {
        disposeGroup(group);
        reject(err);
      },
      { binary }
    );
  });
}

function geometryToImportedCadObject(rawGeo: THREE.BufferGeometry, name: string): CadObject {
  const geo = normalizeGeometryAttributes(rawGeo);
  geo.computeBoundingBox();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  geo.boundingBox?.getSize(size);
  geo.boundingBox?.getCenter(center);
  geo.translate(-center.x, -center.y, -center.z);

  // Normalize huge imported CAD models (e.g., millimeter STLs) into comfortable workspace units
  const maxDim = Math.max(size.x, size.y, size.z);
  if (maxDim > 14 || (maxDim > 0 && maxDim < 0.35)) {
    const normScale = maxDim > 14 ? 6 / maxDim : 2 / maxDim;
    geo.scale(normScale, normScale, normScale);
    size.multiplyScalar(normScale);
  }

  const serialized = serializeBufferGeometry(geo);
  geo.dispose();

  const w = Number(Math.max(0.2, size.x).toFixed(3));
  const h = Number(Math.max(0.2, size.y).toFixed(3));
  const d = Number(Math.max(0.2, size.z).toFixed(3));

  return {
    id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.replace(/\.(stl|obj|glb|gltf)$/i, '').slice(0, 42) || 'Imported 3D Mesh',
    kind: 'imported_mesh',
    position: [0, Number((h * 0.5).toFixed(3)), 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: '#38bdf8',
    material: 'plastic',
    roughness: 0.42,
    metalness: 0.08,
    opacity: 1,
    isHole: false,
    locked: false,
    visible: true,
    groupId: null,
    params: {
      ...DEFAULT_CAD_PARAMS,
      width: w,
      height: h,
      depth: d,
    },
    customMesh: serialized,
  };
}

export async function importModelFile(file: File): Promise<CadObject[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.stl')) {
    const buffer = await file.arrayBuffer();
    const loader = new STLLoader();
    const geo = loader.parse(buffer);
    return [geometryToImportedCadObject(geo, file.name)];
  }

  if (lower.endsWith('.obj')) {
    const text = await file.text();
    const loader = new OBJLoader();
    const group = loader.parse(text);
    const geos: THREE.BufferGeometry[] = [];
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.updateMatrixWorld(true);
        const g = normalizeGeometryAttributes(child.geometry);
        g.applyMatrix4(child.matrixWorld);
        geos.push(g);
      }
    });
    if (geos.length === 0) throw new Error('OBJ file contains no mesh geometry.');
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) throw new Error('Could not merge OBJ sub-meshes.');
    const obj = geometryToImportedCadObject(merged, file.name);
    geos.forEach((g) => g.dispose());
    if (!geos.includes(merged)) merged.dispose();
    return [obj];
  }

  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const buffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      loader.parse(buffer, '', (res) => resolve(res), (err) => reject(err));
    });
    gltf.scene.updateMatrixWorld(true);
    const geos: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const g = normalizeGeometryAttributes(child.geometry);
        g.applyMatrix4(child.matrixWorld);
        geos.push(g);
      }
    });
    if (geos.length === 0) throw new Error('GLB/GLTF file contains no mesh geometry.');
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) throw new Error('Could not combine GLTF meshes.');
    const obj = geometryToImportedCadObject(merged, file.name);
    geos.forEach((g) => g.dispose());
    if (!geos.includes(merged)) merged.dispose();
    return [obj];
  }

  throw new Error('Unsupported 3D file format. Please upload .stl, .obj, .glb, or .gltf.');
}
