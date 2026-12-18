import {
  CadAlignAxis,
  CadAlignMode,
  CadGeometryParams,
  CadObject,
  CadObjectMathMetrics,
  CadShapeCatalogItem,
  CadShapeKind,
  SerializedMeshData,
  StlValidationReport,
} from './cadTypes';

export const DEFAULT_CAD_PARAMS: CadGeometryParams = {
  width: 2,
  height: 2,
  depth: 2,
  segments: 24,
  cornerRadius: 0,
  bevelSize: 0.08,
  tubeThickness: 0.35,
  teethCount: 14,
  coilTurns: 5,
  sides: 6,
  textValue: 'MATH',
  subdivisionLevel: 0,
};

export const CAD_SHAPE_CATALOG: CadShapeCatalogItem[] = [
  // Basic Shapes
  {
    kind: 'cube',
    label: 'Box / Cube',
    category: 'basic',
    defaultColor: '#38bdf8',
    formulaHint: 'V = w·h·d, A = 2(wh + hd + wd)',
    summary: 'Editable rectangular prism with optional rounded corner bevel.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2, height: 2, depth: 2 },
  },
  {
    kind: 'sphere',
    label: 'Sphere',
    category: 'basic',
    defaultColor: '#a855f7',
    formulaHint: 'V = (4/3)πr³, A = 4πr²',
    summary: 'Smooth parametric sphere with adjustable radial segments.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2, height: 2, depth: 2, segments: 28 },
  },
  {
    kind: 'cylinder',
    label: 'Cylinder',
    category: 'basic',
    defaultColor: '#f97316',
    formulaHint: 'V = πr²h, A = 2πr(r + h)',
    summary: 'Circular column with editable radius, height, and segments.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2, height: 2.5, depth: 2, segments: 32 },
  },
  {
    kind: 'cone',
    label: 'Cone',
    category: 'basic',
    defaultColor: '#eab308',
    formulaHint: 'V = (1/3)πr²h, l = √(r² + h²)',
    summary: 'Right circular cone showing slant height and conical volume.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2, height: 2.4, depth: 2, segments: 32 },
  },
  {
    kind: 'pyramid',
    label: 'Pyramid',
    category: 'basic',
    defaultColor: '#10b981',
    formulaHint: 'V = (1/3)B·h',
    summary: 'Square-based pyramid with 4 triangular lateral faces.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 2.2, depth: 2.2, sides: 4 },
  },
  {
    kind: 'torus',
    label: 'Torus',
    category: 'basic',
    defaultColor: '#ec4899',
    formulaHint: 'V = 2π²Rr², A = 4π²Rr',
    summary: 'Ring torus with customizable major radius and tube thickness.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.4, height: 0.7, depth: 2.4, tubeThickness: 0.35, segments: 28 },
  },
  {
    kind: 'wedge',
    label: 'Wedge',
    category: 'basic',
    defaultColor: '#0ea5e9',
    formulaHint: 'V = ½·w·h·d',
    summary: 'Right-triangular ramp prism for inclines and aerodynamics.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.4, height: 1.6, depth: 2 },
  },
  {
    kind: 'roof',
    label: 'Roof',
    category: 'basic',
    defaultColor: '#f43f5e',
    formulaHint: 'V = ½·w·h·d',
    summary: 'Symmetric gable roof prism for architecture and shelters.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.6, height: 1.5, depth: 2.4 },
  },
  {
    kind: 'tube',
    label: 'Hollow Tube',
    category: 'basic',
    defaultColor: '#14b8a6',
    formulaHint: 'V = π(R² - r²)h',
    summary: 'Hollow cylindrical sleeve with controllable wall thickness.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 2, depth: 2.2, tubeThickness: 0.35, segments: 32 },
  },
  {
    kind: 'prism',
    label: 'Triangular Prism',
    category: 'basic',
    defaultColor: '#6366f1',
    formulaHint: 'V = (√3/4)a²·h',
    summary: 'Equilateral 3-sided prism with exact cross-section area.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2, height: 2.4, depth: 2, sides: 3 },
  },
  {
    kind: 'polygon',
    label: 'N-Gon Prism',
    category: 'basic',
    defaultColor: '#8b5cf6',
    formulaHint: 'V = ½·n·R²·sin(2π/n)·h',
    summary: 'Regular N-sided extruded polygon (pentagon, hexagon, octagon).',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 1.5, depth: 2.2, sides: 6 },
  },
  {
    kind: 'text',
    label: '3D Text',
    category: 'basic',
    defaultColor: '#f59e0b',
    formulaHint: 'V ≈ ∑ A_glyph · depth',
    summary: 'Procedural 3D extruded geometric lettering for labels & parts.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 3.6, height: 1.1, depth: 0.45, textValue: 'MATH' },
  },
  {
    kind: 'custom_poly',
    label: 'Custom Polygon',
    category: 'basic',
    defaultColor: '#22d3ee',
    formulaHint: 'A = ½|∑(xᵢyᵢ₊₁ - xᵢ₊₁yᵢ)|',
    summary: 'Extruded custom 2D polygon defined by coordinate vertices.',
    defaultParams: {
      ...DEFAULT_CAD_PARAMS,
      width: 2.4,
      height: 1.2,
      depth: 2.4,
      profilePoints: [
        [-1, -0.8],
        [1, -0.8],
        [1.2, 0.2],
        [0, 1.1],
        [-1.2, 0.2],
      ],
    },
  },
  // Advanced Engineering Shapes
  {
    kind: 'gear',
    label: 'Spur Gear',
    category: 'advanced',
    defaultColor: '#94a3b8',
    formulaHint: 'd_pitch = m·Z, ω₁/ω₂ = Z₂/Z₁',
    summary: 'Involute-profile toothed spur gear with central shaft bore.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.6, height: 0.55, depth: 2.6, teethCount: 14, tubeThickness: 0.35 },
  },
  {
    kind: 'spring',
    label: 'Helical Spring',
    category: 'advanced',
    defaultColor: '#60a5fa',
    formulaHint: 'L_wire = n·√((2πR)² + p²)',
    summary: '3D coiled compression spring with adjustable turn count.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 1.6, height: 2.6, depth: 1.6, coilTurns: 5, tubeThickness: 0.14 },
  },
  {
    kind: 'pipe',
    label: '90° Elbow Pipe',
    category: 'advanced',
    defaultColor: '#fb923c',
    formulaHint: 'V_arc = ¼·(2πR)·πr²',
    summary: 'Swept cylindrical elbow conduit for fluid and frame routing.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.4, height: 2.4, depth: 0.9, tubeThickness: 0.35, segments: 24 },
  },
  {
    kind: 'wheel',
    label: 'Car Wheel & Tire',
    category: 'advanced',
    defaultColor: '#334155',
    formulaHint: 'C = 2πR, v = ω·R',
    summary: 'Profiled tire tread and flanged rim hub for vehicles.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 1.8, height: 1.8, depth: 0.75, segments: 28 },
  },
  {
    kind: 'axle',
    label: 'Drive Axle',
    category: 'advanced',
    defaultColor: '#cbd5e1',
    formulaHint: 'τ = F·r, J = ½πr⁴',
    summary: 'Stepped mechanical drive shaft with mounting collars.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 4.2, height: 0.42, depth: 0.42, segments: 24 },
  },
  {
    kind: 'bearing',
    label: 'Ball Bearing',
    category: 'advanced',
    defaultColor: '#e2e8f0',
    formulaHint: 'R_pitch = ½(R_out + R_in)',
    summary: 'Precision inner/outer race ring assembly with ball elements.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 0.65, depth: 2.2, segments: 24 },
  },
  {
    kind: 'bridge',
    label: 'Arch Bridge Span',
    category: 'advanced',
    defaultColor: '#38bdf8',
    formulaHint: 'y = h(1 - (x/a)²)',
    summary: 'Parabolic arch deck segment for civil structural engineering.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 5.5, height: 2.2, depth: 2.0, segments: 24 },
  },
  {
    kind: 'stairs',
    label: 'Staircase',
    category: 'advanced',
    defaultColor: '#a3e635',
    formulaHint: 'Slope tan θ = Rise / Run',
    summary: 'Stepped architectural staircase with configurable tread count.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 2.0, depth: 3.0, sides: 6 },
  },
  {
    kind: 'door',
    label: 'Door Frame',
    category: 'advanced',
    defaultColor: '#b45309',
    formulaHint: 'A_opening = w·h',
    summary: 'Architectural door slab with perimeter casing.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 1.6, height: 2.8, depth: 0.35 },
  },
  {
    kind: 'window',
    label: 'Window Frame',
    category: 'advanced',
    defaultColor: '#7dd3fc',
    formulaHint: 'P_frame = 2(w + h)',
    summary: 'Mullioned architectural window frame ready for cutouts.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 1.8, depth: 0.32 },
  },
  {
    kind: 'robot_arm',
    label: 'Robotic Arm Link',
    category: 'advanced',
    defaultColor: '#f59e0b',
    formulaHint: '(x,y) = (L₁cosθ₁ + L₂cos(θ₁+θ₂), ...)',
    summary: 'Articulated robot linkage with dual pivot bosses.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 3.4, height: 0.75, depth: 0.85, segments: 20 },
  },
  {
    kind: 'mech_bracket',
    label: 'L-Bracket Mount',
    category: 'advanced',
    defaultColor: '#64748b',
    formulaHint: 'σ_bend = M·y / I',
    summary: '90-degree structural gusseted angle bracket.',
    defaultParams: { ...DEFAULT_CAD_PARAMS, width: 2.2, height: 2.2, depth: 1.2 },
  },
];

export function snapValue(value: number, step: number): number {
  if (step <= 0) return Number(value.toFixed(3));
  return Number((Math.round(value / step) * step).toFixed(4));
}

export function createCadObjectFromCatalog(
  kind: CadShapeKind,
  index: number,
  position: [number, number, number] = [0, 1, 0]
): CadObject {
  const spec = CAD_SHAPE_CATALOG.find((s) => s.kind === kind) ?? CAD_SHAPE_CATALOG[0];
  const h = spec.defaultParams.height;
  return {
    id: `obj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `${spec.label} ${index}`,
    kind,
    position: [position[0], position[1] === 0 ? h * 0.5 : position[1], position[2]],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: spec.defaultColor,
    material: kind === 'wheel' ? 'rubber' : kind === 'gear' || kind === 'axle' || kind === 'bearing' ? 'metallic' : 'plastic',
    roughness: kind === 'gear' || kind === 'axle' || kind === 'bearing' ? 0.25 : 0.45,
    metalness: kind === 'gear' || kind === 'axle' || kind === 'bearing' ? 0.82 : 0.08,
    opacity: 1,
    isHole: false,
    locked: false,
    visible: true,
    groupId: null,
    params: { ...spec.defaultParams },
  };
}

export function computeMeshSignedVolumeAndArea(positions: Float32Array | number[], indices?: Uint32Array | Uint16Array | number[] | null): {
  volume: number;
  surfaceArea: number;
  triangleCount: number;
} {
  let volume6 = 0;
  let area2 = 0;
  const triCount = indices ? Math.floor(indices.length / 3) : Math.floor(positions.length / 9);

  for (let t = 0; t < triCount; t++) {
    const i0 = indices ? indices[t * 3] * 3 : t * 9;
    const i1 = indices ? indices[t * 3 + 1] * 3 : t * 9 + 3;
    const i2 = indices ? indices[t * 3 + 2] * 3 : t * 9 + 6;

    const ax = positions[i0];
    const ay = positions[i0 + 1];
    const az = positions[i0 + 2];
    const bx = positions[i1];
    const by = positions[i1 + 1];
    const bz = positions[i1 + 2];
    const cx = positions[i2];
    const cy = positions[i2 + 1];
    const cz = positions[i2 + 2];

    // Cross product (b - a) x (c - a) for surface area
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;

    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    area2 += Math.sqrt(nx * nx + ny * ny + nz * nz);

    // Signed tetrahedron volume: a . (b x c) / 6
    const bcx = by * cz - bz * cy;
    const bcy = bz * cx - bx * cz;
    const bcz = bx * cy - by * cx;
    volume6 += ax * bcx + ay * bcy + az * bcz;
  }

  return {
    volume: Math.abs(volume6) / 6,
    surfaceArea: area2 / 2,
    triangleCount: triCount,
  };
}

export function computePolygonAreaAndPerimeter(points: [number, number][]): {
  area: number;
  perimeter: number;
} {
  if (points.length < 3) return { area: 0, perimeter: 0 };
  let sum = 0;
  let perim = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
    perim += Math.hypot(x2 - x1, y2 - y1);
  }
  return { area: Math.abs(sum) / 2, perimeter: perim };
}

export function computeObjectMathMetrics(obj: CadObject, meshStats?: { volume: number; surfaceArea: number; triangleCount: number }): CadObjectMathMetrics {
  const w = Math.abs(obj.params.width * obj.scale[0]);
  const h = Math.abs(obj.params.height * obj.scale[1]);
  const d = Math.abs(obj.params.depth * obj.scale[2]);
  const r = Math.min(w, d) / 2;

  let volume = w * h * d;
  let surfaceArea = 2 * (w * h + h * d + w * d);
  let perimeter: number | null = 2 * (w + d);
  let formulaTitle = 'Rectangular Prism (Cuboid)';
  let formulaText = 'V = w · h · d   |   A = 2(wh + hd + wd)';
  let substitutionText = `V = ${w.toFixed(2)}×${h.toFixed(2)}×${d.toFixed(2)} = ${(w * h * d).toFixed(2)} cm³`;

  switch (obj.kind) {
    case 'cube': {
      formulaTitle = 'Cuboid / Cube Geometry';
      formulaText = 'V = w · h · d   |   A = 2(wh + hd + wd)';
      substitutionText = `V = ${w.toFixed(2)} · ${h.toFixed(2)} · ${d.toFixed(2)} = ${volume.toFixed(2)} u³`;
      break;
    }
    case 'sphere': {
      const rx = w / 2;
      const ry = h / 2;
      const rz = d / 2;
      volume = (4 / 3) * Math.PI * rx * ry * rz;
      const p = 1.6075;
      surfaceArea = 4 * Math.PI * Math.pow((Math.pow(rx * ry, p) + Math.pow(rx * rz, p) + Math.pow(ry * rz, p)) / 3, 1 / p);
      perimeter = 2 * Math.PI * r;
      formulaTitle = 'Sphere / Ellipsoid Geometry';
      formulaText = 'V = (4/3)πr³   |   A = 4πr²   |   C = 2πr';
      substitutionText = `r = ${r.toFixed(2)} ⇒ V = ${volume.toFixed(2)} u³, A = ${surfaceArea.toFixed(2)} u²`;
      break;
    }
    case 'cylinder': {
      volume = Math.PI * r * r * h;
      surfaceArea = 2 * Math.PI * r * (r + h);
      perimeter = 2 * Math.PI * r;
      formulaTitle = 'Right Circular Cylinder';
      formulaText = 'V = πr²h   |   A = 2πr(r + h)   |   C = 2πr';
      substitutionText = `r = ${r.toFixed(2)}, h = ${h.toFixed(2)} ⇒ V = ${volume.toFixed(2)} u³`;
      break;
    }
    case 'cone': {
      const l = Math.sqrt(r * r + h * h);
      volume = (1 / 3) * Math.PI * r * r * h;
      surfaceArea = Math.PI * r * (r + l);
      perimeter = 2 * Math.PI * r;
      formulaTitle = 'Right Circular Cone';
      formulaText = 'V = (1/3)πr²h   |   l = √(r² + h²)   |   A = πr(r + l)';
      substitutionText = `l = ${l.toFixed(2)}, V = ${volume.toFixed(2)} u³, A = ${surfaceArea.toFixed(2)} u²`;
      break;
    }
    case 'pyramid': {
      const slant = Math.sqrt((w / 2) * (w / 2) + h * h);
      volume = (1 / 3) * w * d * h;
      surfaceArea = w * d + w * slant + d * Math.sqrt((d / 2) * (d / 2) + h * h);
      perimeter = 2 * (w + d);
      formulaTitle = 'Square Pyramid';
      formulaText = 'V = (1/3)B·h   |   A = w·d + lateral faces';
      substitutionText = `B = ${(w * d).toFixed(2)}, V = ${volume.toFixed(2)} u³`;
      break;
    }
    case 'torus': {
      const tubeR = Math.max(0.05, Math.min(r * 0.6, obj.params.tubeThickness * Math.max(obj.scale[0], obj.scale[1])));
      const majorR = Math.max(tubeR + 0.05, r - tubeR);
      volume = 2 * Math.PI * Math.PI * majorR * tubeR * tubeR;
      surfaceArea = 4 * Math.PI * Math.PI * majorR * tubeR;
      perimeter = 2 * Math.PI * majorR;
      formulaTitle = 'Ring Torus';
      formulaText = 'V = 2π²Rr²   |   A = 4π²Rr';
      substitutionText = `R = ${majorR.toFixed(2)}, r = ${tubeR.toFixed(2)} ⇒ V = ${volume.toFixed(2)} u³`;
      break;
    }
    case 'wedge':
    case 'roof': {
      volume = 0.5 * w * h * d;
      const hyp = Math.hypot(w, h);
      surfaceArea = w * d + h * d + hyp * d + w * h;
      perimeter = 2 * (w + d);
      formulaTitle = obj.kind === 'roof' ? 'Gable Roof Triangular Prism' : 'Right Triangular Wedge';
      formulaText = 'V = ½·w·h·d   |   c = √(w² + h²)';
      substitutionText = `V = ½(${w.toFixed(2)}×${h.toFixed(2)}×${d.toFixed(2)}) = ${volume.toFixed(2)} u³`;
      break;
    }
    case 'tube': {
      const rIn = Math.max(0.05, r - obj.params.tubeThickness);
      volume = Math.PI * (r * r - rIn * rIn) * h;
      surfaceArea = 2 * Math.PI * (r + rIn) * h + 2 * Math.PI * (r * r - rIn * rIn);
      perimeter = 2 * Math.PI * r;
      formulaTitle = 'Hollow Cylindrical Tube';
      formulaText = 'V = π(R² - r²)h';
      substitutionText = `R = ${r.toFixed(2)}, r_in = ${rIn.toFixed(2)} ⇒ V = ${volume.toFixed(2)} u³`;
      break;
    }
    case 'polygon':
    case 'prism': {
      const n = Math.max(3, Math.round(obj.kind === 'prism' ? 3 : obj.params.sides));
      const baseArea = 0.5 * n * r * r * Math.sin((2 * Math.PI) / n);
      const sideLen = 2 * r * Math.sin(Math.PI / n);
      volume = baseArea * h;
      perimeter = n * sideLen;
      surfaceArea = 2 * baseArea + perimeter * h;
      formulaTitle = `Regular ${n}-Sided Prism`;
      formulaText = 'B = ½·n·R²·sin(2π/n)   |   V = B·h';
      substitutionText = `n = ${n}, P = ${perimeter.toFixed(2)}, V = ${volume.toFixed(2)} u³`;
      break;
    }
    default: {
      if (meshStats && meshStats.triangleCount > 0) {
        volume = meshStats.volume * obj.scale[0] * obj.scale[1] * obj.scale[2];
        surfaceArea = meshStats.surfaceArea * Math.pow(obj.scale[0] * obj.scale[1] * obj.scale[2], 2 / 3);
      }
      const catalog = CAD_SHAPE_CATALOG.find((s) => s.kind === obj.kind);
      formulaTitle = catalog?.label ?? 'Custom 3D Mesh';
      formulaText = catalog?.formulaHint ?? 'V = (1/6)|∑ v₀·(v₁ × v₂)| (Divergence Theorem)';
      substitutionText = `Mesh Tris: ${meshStats?.triangleCount ?? 0} | V ≈ ${volume.toFixed(2)} u³`;
      break;
    }
  }

  return {
    width: Number(w.toFixed(2)),
    height: Number(h.toFixed(2)),
    depth: Number(d.toFixed(2)),
    volume: Number(volume.toFixed(3)),
    surfaceArea: Number(surfaceArea.toFixed(3)),
    perimeter: perimeter !== null ? Number(perimeter.toFixed(3)) : null,
    formulaTitle,
    formulaText,
    substitutionText,
    coordinates: [
      Number(obj.position[0].toFixed(2)),
      Number(obj.position[1].toFixed(2)),
      Number(obj.position[2].toFixed(2)),
    ],
    triangleCount: meshStats?.triangleCount ?? 0,
  };
}

export function validateMeshForStl(mesh: SerializedMeshData | null | undefined): StlValidationReport {
  if (!mesh || !mesh.positions || mesh.positions.length < 9) {
    return {
      isValid: false,
      isManifold: false,
      vertexCount: 0,
      triangleCount: 0,
      boundaryEdges: 0,
      nonManifoldEdges: 0,
      degenerateTriangles: 0,
      issues: ['No mesh geometry present to export.'],
    };
  }

  const pos = mesh.positions;
  const idx = mesh.indices;
  const vertexCount = Math.floor(pos.length / 3);
  const triangleCount = idx ? Math.floor(idx.length / 3) : Math.floor(pos.length / 9);
  const issues: string[] = [];

  for (let i = 0; i < pos.length; i++) {
    if (!Number.isFinite(pos[i])) {
      issues.push('Geometry contains NaN or Infinity coordinates.');
      break;
    }
  }

  // Quantize vertex positions so non-indexed triangles share edge keys accurately
  const keyForVert = (vIndex: number) => {
    const x = Math.round(pos[vIndex * 3] * 1000);
    const y = Math.round(pos[vIndex * 3 + 1] * 1000);
    const z = Math.round(pos[vIndex * 3 + 2] * 1000);
    return `${x},${y},${z}`;
  };

  const edgeCounts = new Map<string, number>();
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
    const area2 = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (area2 < 1e-8) {
      degenerateTriangles++;
    }

    const ka = keyForVert(a);
    const kb = keyForVert(b);
    const kc = keyForVert(c);
    const pairs: [string, string][] = [
      [ka, kb],
      [kb, kc],
      [kc, ka],
    ];
    for (const [p1, p2] of pairs) {
      if (p1 === p2) continue;
      const edgeKey = p1 < p2 ? `${p1}|${p2}` : `${p2}|${p1}`;
      edgeCounts.set(edgeKey, (edgeCounts.get(edgeKey) ?? 0) + 1);
    }
  }

  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of edgeCounts.values()) {
    if (count === 1) boundaryEdges++;
    else if (count > 2) nonManifoldEdges++;
  }

  if (triangleCount === 0) issues.push('Mesh contains zero triangles.');
  if (degenerateTriangles > 0) issues.push(`${degenerateTriangles} zero-area triangle(s) detected.`);
  if (boundaryEdges > 0) issues.push(`${boundaryEdges} open boundary edge(s) — surface is not watertight.`);
  if (nonManifoldEdges > 0) issues.push(`${nonManifoldEdges} non-manifold edge(s) shared by >2 faces.`);

  const isManifold = boundaryEdges === 0 && nonManifoldEdges === 0 && triangleCount > 0;
  return {
    isValid: triangleCount > 0 && !issues.some((m) => m.includes('NaN')),
    isManifold,
    vertexCount,
    triangleCount,
    boundaryEdges,
    nonManifoldEdges,
    degenerateTriangles,
    issues,
  };
}

export function alignObjects(
  objects: CadObject[],
  selectedIds: string[],
  axis: CadAlignAxis,
  mode: CadAlignMode
): CadObject[] {
  const targets = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (targets.length < 2) return objects;

  const axisIdx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const halfExtent = (o: CadObject) => {
    const dim = axis === 'x' ? o.params.width : axis === 'y' ? o.params.height : o.params.depth;
    return Math.abs(dim * o.scale[axisIdx]) * 0.5;
  };

  const bounds = targets.map((o) => {
    const center = o.position[axisIdx];
    const half = halfExtent(o);
    return { id: o.id, min: center - half, center, max: center + half, half };
  });

  const globalMin = Math.min(...bounds.map((b) => b.min));
  const globalMax = Math.max(...bounds.map((b) => b.max));
  const globalCenter = (globalMin + globalMax) * 0.5;

  if (mode === 'distribute' && bounds.length >= 3) {
    const sorted = [...bounds].sort((a, b) => a.center - b.center);
    const first = sorted[0].center;
    const last = sorted[sorted.length - 1].center;
    const step = (last - first) / (sorted.length - 1);
    const centerMap = new Map<string, number>();
    sorted.forEach((b, idx) => centerMap.set(b.id, Number((first + idx * step).toFixed(3))));
    return objects.map((o) => {
      const nextCenter = centerMap.get(o.id);
      if (nextCenter === undefined) return o;
      const nextPos: [number, number, number] = [...o.position];
      nextPos[axisIdx] = nextCenter;
      return { ...o, position: nextPos };
    });
  }

  return objects.map((o) => {
    if (!selectedIds.includes(o.id) || o.locked) return o;
    const half = halfExtent(o);
    const nextPos: [number, number, number] = [...o.position];
    if (mode === 'min') nextPos[axisIdx] = Number((globalMin + half).toFixed(3));
    else if (mode === 'max') nextPos[axisIdx] = Number((globalMax - half).toFixed(3));
    else nextPos[axisIdx] = Number(globalCenter.toFixed(3));
    return { ...o, position: nextPos };
  });
}

export function mirrorObjects(
  objects: CadObject[],
  selectedIds: string[],
  axis: CadAlignAxis
): CadObject[] {
  const targets = objects.filter((o) => selectedIds.includes(o.id) && !o.locked);
  if (targets.length === 0) return objects;
  const axisIdx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const pivot = targets.reduce((acc, o) => acc + o.position[axisIdx], 0) / targets.length;

  return objects.map((o) => {
    if (!selectedIds.includes(o.id) || o.locked) return o;
    const nextPos: [number, number, number] = [...o.position];
    nextPos[axisIdx] = Number((2 * pivot - o.position[axisIdx]).toFixed(3));
    const nextRot: [number, number, number] = [...o.rotation];
    if (axis === 'x') {
      nextRot[1] = -nextRot[1];
      nextRot[2] = -nextRot[2];
    } else if (axis === 'y') {
      nextRot[0] = -nextRot[0];
      nextRot[2] = -nextRot[2];
    } else {
      nextRot[0] = -nextRot[0];
      nextRot[1] = -nextRot[1];
    }
    return { ...o, position: nextPos, rotation: nextRot };
  });
}

export function computeDistanceBetweenPoints(
  a: [number, number, number],
  b: [number, number, number]
): {
  distance: number;
  dx: number;
  dy: number;
  dz: number;
  angleDegXY: number;
} {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const angleDegXY = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  return {
    distance: Number(distance.toFixed(3)),
    dx: Number(dx.toFixed(3)),
    dy: Number(dy.toFixed(3)),
    dz: Number(dz.toFixed(3)),
    angleDegXY: Number(angleDegXY.toFixed(2)),
  };
}
