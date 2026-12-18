import * as THREE from 'three';
import { ADDITION, Brush, Evaluator, INTERSECTION, SUBTRACTION } from 'three-bvh-csg';
import { BooleanOpType, CadObject } from '../math/cadTypes';
import { buildCadGeometry, normalizeGeometryAttributes, serializeBufferGeometry } from './cadGeometries';

function makeBrush(obj: CadObject): Brush {
  const geo = normalizeGeometryAttributes(buildCadGeometry(obj));
  const brush = new Brush(geo);
  brush.position.set(obj.position[0], obj.position[1], obj.position[2]);
  brush.rotation.set(
    THREE.MathUtils.degToRad(obj.rotation[0]),
    THREE.MathUtils.degToRad(obj.rotation[1]),
    THREE.MathUtils.degToRad(obj.rotation[2])
  );
  brush.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
  brush.updateMatrixWorld(true);
  return brush;
}

/**
 * Performs real 3D CSG Boolean operation across selected objects.
 * Supports Union, Subtract (or Tinkercad Solid-minus-Hole smart grouping), and Intersect.
 */
export function runCadBooleanOperation(
  selectedObjects: CadObject[],
  op: BooleanOpType
): { ok: true; resultObject: CadObject } | { ok: false; error: string } {
  if (selectedObjects.length < 2) {
    return { ok: false, error: 'Select at least 2 objects to run a 3D Boolean operation.' };
  }

  const evaluator = new Evaluator();
  evaluator.useGroups = false;
  evaluator.attributes = ['position', 'normal', 'uv'];

  const createdBrushes: Brush[] = [];
  const disposeAll = () => {
    createdBrushes.forEach((b) => {
      b.geometry.dispose();
    });
  };

  try {
    let resultBrush: Brush;

    if (op === 'union') {
      // Tinkercad-style smart Boolean: solids are unioned together, then any holes are subtracted from them
      const solids = selectedObjects.filter((o) => !o.isHole);
      const holes = selectedObjects.filter((o) => o.isHole);
      if (solids.length === 0) {
        return { ok: false, error: 'At least one Solid object is required to combine with Hole objects.' };
      }

      let base = makeBrush(solids[0]);
      createdBrushes.push(base);
      for (let i = 1; i < solids.length; i++) {
        const next = makeBrush(solids[i]);
        createdBrushes.push(next);
        const out = evaluator.evaluate(base, next, ADDITION);
        createdBrushes.push(out);
        base = out;
      }
      for (const holeObj of holes) {
        const holeBrush = makeBrush(holeObj);
        createdBrushes.push(holeBrush);
        const out = evaluator.evaluate(base, holeBrush, SUBTRACTION);
        createdBrushes.push(out);
        base = out;
      }
      resultBrush = base;
    } else if (op === 'subtract') {
      // Prefer Solid base minus remaining Holes/Cutters; fallback to selection order
      const solids = selectedObjects.filter((o) => !o.isHole);
      const holes = selectedObjects.filter((o) => o.isHole);
      const ordered = solids.length > 0 && holes.length > 0 ? [...solids, ...holes] : selectedObjects;

      let base = makeBrush(ordered[0]);
      createdBrushes.push(base);
      for (let i = 1; i < ordered.length; i++) {
        const cutter = makeBrush(ordered[i]);
        createdBrushes.push(cutter);
        const out = evaluator.evaluate(base, cutter, SUBTRACTION);
        createdBrushes.push(out);
        base = out;
      }
      resultBrush = base;
    } else {
      let base = makeBrush(selectedObjects[0]);
      createdBrushes.push(base);
      for (let i = 1; i < selectedObjects.length; i++) {
        const next = makeBrush(selectedObjects[i]);
        createdBrushes.push(next);
        const out = evaluator.evaluate(base, next, INTERSECTION);
        createdBrushes.push(out);
        base = out;
      }
      resultBrush = base;
    }

    const outGeo = normalizeGeometryAttributes(resultBrush.geometry);
    outGeo.computeBoundingBox();
    const posAttr = outGeo.attributes.position;
    if (!posAttr || posAttr.count < 3) {
      outGeo.dispose();
      disposeAll();
      return { ok: false, error: 'Boolean operation produced an empty mesh (objects did not overlap).' };
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    outGeo.boundingBox?.getCenter(center);
    outGeo.boundingBox?.getSize(size);
    outGeo.translate(-center.x, -center.y, -center.z);
    outGeo.computeBoundingBox();
    outGeo.computeBoundingSphere();

    const serialized = serializeBufferGeometry(outGeo);
    outGeo.dispose();
    disposeAll();

    const primary = selectedObjects.find((o) => !o.isHole) ?? selectedObjects[0];
    const labelMap: Record<BooleanOpType, string> = {
      union: 'Combined',
      subtract: 'Cutout',
      intersect: 'Intersection',
    };

    const resultObject: CadObject = {
      ...primary,
      id: `csg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${primary.name.split(' ')[0]} ${labelMap[op]}`,
      kind: 'csg_mesh',
      position: [Number(center.x.toFixed(3)), Number(center.y.toFixed(3)), Number(center.z.toFixed(3))],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      isHole: false,
      groupId: null,
      params: {
        ...primary.params,
        width: Number(Math.max(0.1, size.x).toFixed(3)),
        height: Number(Math.max(0.1, size.y).toFixed(3)),
        depth: Number(Math.max(0.1, size.z).toFixed(3)),
        subdivisionLevel: 0,
      },
      customMesh: serialized,
    };

    return { ok: true, resultObject };
  } catch (err) {
    disposeAll();
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'CSG Boolean operation failed on these shapes.',
    };
  }
}
