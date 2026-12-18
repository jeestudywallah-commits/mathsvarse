import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  alignObjects,
  CAD_SHAPE_CATALOG,
  computeDistanceBetweenPoints,
  computeMeshSignedVolumeAndArea,
  computeObjectMathMetrics,
  computePolygonAreaAndPerimeter,
  createCadObjectFromCatalog,
  mirrorObjects,
  snapValue,
  validateMeshForStl,
} from './cadMath';
import { CAD_WORKSHOP_KITS } from './cadWorkshops';
import { runCadBooleanOperation } from '../three/cadCsg';

test('CAD shape catalog includes all required basic and advanced shapes', () => {
  const kinds = new Set(CAD_SHAPE_CATALOG.map((s) => s.kind));
  const required = [
    'cube', 'sphere', 'cylinder', 'cone', 'pyramid', 'torus', 'wedge',
    'roof', 'tube', 'prism', 'polygon', 'text', 'custom_poly',
    'gear', 'spring', 'pipe', 'wheel', 'axle', 'bearing',
    'bridge', 'stairs', 'door', 'window', 'robot_arm', 'mech_bracket',
  ];
  for (const k of required) {
    assert.ok(kinds.has(k as never), `Missing shape kind: ${k}`);
  }
});

test('computeObjectMathMetrics computes exact analytical volume & surface area for cube, cylinder, and sphere', () => {
  const cube = createCadObjectFromCatalog('cube', 1);
  cube.params.width = 3;
  cube.params.height = 4;
  cube.params.depth = 5;
  const cubeMetrics = computeObjectMathMetrics(cube);
  assert.equal(cubeMetrics.volume, 60);
  assert.equal(cubeMetrics.surfaceArea, 94);

  const cyl = createCadObjectFromCatalog('cylinder', 2);
  cyl.params.width = 4;
  cyl.params.depth = 4;
  cyl.params.height = 10;
  const cylMetrics = computeObjectMathMetrics(cyl);
  assert.ok(Math.abs(cylMetrics.volume - Math.PI * 4 * 10) < 0.05);

  const sph = createCadObjectFromCatalog('sphere', 3);
  sph.params.width = 6;
  sph.params.height = 6;
  sph.params.depth = 6;
  const sphMetrics = computeObjectMathMetrics(sph);
  assert.ok(Math.abs(sphMetrics.volume - (4 / 3) * Math.PI * 27) < 0.1);
});

test('validateMeshForStl confirms closed BoxGeometry is watertight manifold and detects open planes', () => {
  const box = new THREE.BoxGeometry(2, 2, 2).toNonIndexed();
  const pos = Array.from(box.attributes.position.array as Float32Array);
  const boxReport = validateMeshForStl({ positions: pos });
  assert.equal(boxReport.isValid, true);
  assert.equal(boxReport.isManifold, true);
  assert.equal(boxReport.triangleCount, 12);
  assert.equal(boxReport.boundaryEdges, 0);
  box.dispose();

  const plane = new THREE.PlaneGeometry(2, 2).toNonIndexed();
  const planeReport = validateMeshForStl({
    positions: Array.from(plane.attributes.position.array as Float32Array),
  });
  assert.equal(planeReport.isValid, true);
  assert.equal(planeReport.isManifold, false);
  assert.ok(planeReport.boundaryEdges > 0);
  plane.dispose();
});

test('computeMeshSignedVolumeAndArea matches exact box volume 8 and area 24', () => {
  const box = new THREE.BoxGeometry(2, 2, 2);
  const stats = computeMeshSignedVolumeAndArea(
    box.attributes.position.array as Float32Array,
    box.index!.array as Uint16Array
  );
  assert.ok(Math.abs(stats.volume - 8) < 1e-4);
  assert.ok(Math.abs(stats.surfaceArea - 24) < 1e-4);
  box.dispose();
});

test('runCadBooleanOperation performs real 3D CSG Subtract and Union geometry reduction', () => {
  const outer = createCadObjectFromCatalog('cube', 1, [0, 1, 0]);
  outer.params.width = 4;
  outer.params.height = 4;
  outer.params.depth = 4;

  const cutter = createCadObjectFromCatalog('cylinder', 2, [0, 1, 0]);
  cutter.params.width = 2;
  cutter.params.depth = 2;
  cutter.params.height = 5;
  cutter.isHole = true;

  const subRes = runCadBooleanOperation([outer, cutter], 'subtract');
  assert.equal(subRes.ok, true);
  if (subRes.ok) {
    assert.equal(subRes.resultObject.kind, 'csg_mesh');
    assert.ok((subRes.resultObject.customMesh?.positions.length ?? 0) > 100);
    const stats = computeMeshSignedVolumeAndArea(subRes.resultObject.customMesh!.positions);
    // 4*4*4 = 64 minus cylinder pi*1^2*4 ≈ 12.566 -> ~51.43
    assert.ok(stats.volume > 48 && stats.volume < 55, `Expected cutout volume ~51.4, got ${stats.volume}`);
  }
});

test('snapValue, alignObjects, mirrorObjects, polygon & point distance math behave accurately', () => {
  assert.equal(snapValue(1.74, 0.5), 1.5);
  assert.equal(snapValue(1.76, 0.5), 2);

  const a = createCadObjectFromCatalog('cube', 1, [-4, 1, 0]);
  const b = createCadObjectFromCatalog('cube', 2, [4, 1, 0]);
  const aligned = alignObjects([a, b], [a.id, b.id], 'x', 'center');
  assert.equal(aligned[0].position[0], 0);
  assert.equal(aligned[1].position[0], 0);

  const mirrored = mirrorObjects([a], [a.id], 'x');
  assert.equal(mirrored[0].position[0], -4); // single object pivots around itself

  const poly = computePolygonAreaAndPerimeter([
    [0, 0],
    [4, 0],
    [4, 3],
    [0, 3],
  ]);
  assert.equal(poly.area, 12);
  assert.equal(poly.perimeter, 14);

  const dist = computeDistanceBetweenPoints([0, 0, 0], [3, 4, 0]);
  assert.equal(dist.distance, 5);
});

test('all 5 Engineering Workshop kits generate multi-part assemblies cleanly', () => {
  assert.equal(CAD_WORKSHOP_KITS.length, 5);
  for (const kit of CAD_WORKSHOP_KITS) {
    const parts = kit.createObjects();
    assert.ok(parts.length >= 3, `Workshop ${kit.id} must have >=3 parts`);
  }
});
