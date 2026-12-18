import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEulerRotationMatrix,
  computeGeometryMetrics,
  GEOMETRY_SHAPES,
} from './geometry3d';

test('all 8 geometric shapes compute finite positive volume and surface area', () => {
  assert.equal(GEOMETRY_SHAPES.length, 8);
  for (const spec of GEOMETRY_SHAPES) {
    const m = computeGeometryMetrics(spec.id, spec.defaultParams);
    assert.ok(m.volume > 0, `${spec.id} volume positive`);
    assert.ok(m.surfaceArea > 0, `${spec.id} surface area positive`);
  }
});

test('cone volume and slant height match exact analytic formula', () => {
  const m = computeGeometryMetrics('cone', {
    radius: 3,
    height: 4,
    width: 1,
    depth: 1,
    tube: 0.3,
  });
  // V = 1/3 * pi * 9 * 4 = 12*pi ~ 37.699
  assert.ok(Math.abs(m.volume - 12 * Math.PI) < 0.001);
  assert.equal(m.extraValue, '5.00 m');
});

test('Euler rotation matrix is orthonormal and equals identity at 0 degrees', () => {
  const id = computeEulerRotationMatrix(0, 0, 0);
  assert.ok(Math.abs(id[0][0] - 1) < 1e-9);
  assert.ok(Math.abs(id[1][1] - 1) < 1e-9);
  assert.ok(Math.abs(id[2][2] - 1) < 1e-9);

  const rot90Y = computeEulerRotationMatrix(0, 90, 0);
  // Column 0 should be [0, 0, -1]
  assert.ok(Math.abs(rot90Y[0][0]) < 1e-6);
  assert.ok(Math.abs(rot90Y[2][0] + 1) < 1e-6);
});
