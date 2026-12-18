export type GeometryShapeId =
  | 'cone'
  | 'cube'
  | 'cuboid'
  | 'cylinder'
  | 'sphere'
  | 'pyramid'
  | 'prism'
  | 'torus';

export interface GeometryParams {
  radius: number; // used by cone, cylinder, sphere, torus, prism, pyramid (half-base)
  height: number; // used by cone, cylinder, cuboid, pyramid, prism
  width: number; // used by cube, cuboid
  depth: number; // used by cuboid, prism
  tube: number; // used by torus
}

export interface GeometryShapeSpec {
  id: GeometryShapeId;
  name: string;
  formulaVolume: string;
  formulaArea: string;
  carEngineeringUse: string;
  defaultParams: GeometryParams;
  activeSliders: (keyof GeometryParams)[];
}

export interface GeometryMetrics {
  volume: number;
  surfaceArea: number;
  lateralArea: number;
  extraLabel: string;
  extraValue: string;
}

export const GEOMETRY_SHAPES: GeometryShapeSpec[] = [
  {
    id: 'cone',
    name: 'Cone',
    formulaVolume: 'V = (1/3) · π · r² · h',
    formulaArea: 'A = π · r · (r + l), l = √(r² + h²)',
    carEngineeringUse: 'Aerodynamic nosecone & turbo intake velocity stack',
    defaultParams: { radius: 1.2, height: 2.4, width: 2.0, depth: 2.0, tube: 0.42 },
    activeSliders: ['radius', 'height'],
  },
  {
    id: 'cube',
    name: 'Cube',
    formulaVolume: 'V = a³',
    formulaArea: 'A = 6 · a²',
    carEngineeringUse: 'Battery cell module & structural ECU housing',
    defaultParams: { radius: 1.2, height: 2.0, width: 2.0, depth: 2.0, tube: 0.42 },
    activeSliders: ['width'],
  },
  {
    id: 'cuboid',
    name: 'Cuboid (Box)',
    formulaVolume: 'V = w · h · d',
    formulaArea: 'A = 2(wh + hd + wd)',
    carEngineeringUse: 'Monocoque chassis core & radiator intercooler',
    defaultParams: { radius: 1.2, height: 1.4, width: 2.6, depth: 1.8, tube: 0.42 },
    activeSliders: ['width', 'height', 'depth'],
  },
  {
    id: 'cylinder',
    name: 'Cylinder',
    formulaVolume: 'V = π · r² · h',
    formulaArea: 'A = 2πr(r + h)',
    carEngineeringUse: 'Engine combustion piston, damper strut & drive axle',
    defaultParams: { radius: 1.1, height: 2.4, width: 2.0, depth: 2.0, tube: 0.42 },
    activeSliders: ['radius', 'height'],
  },
  {
    id: 'sphere',
    name: 'Sphere',
    formulaVolume: 'V = (4/3) · π · r³',
    formulaArea: 'A = 4 · π · r²',
    carEngineeringUse: 'Suspension ball-joint & differential bearing',
    defaultParams: { radius: 1.35, height: 2.0, width: 2.0, depth: 2.0, tube: 0.42 },
    activeSliders: ['radius'],
  },
  {
    id: 'pyramid',
    name: 'Square Pyramid',
    formulaVolume: 'V = (1/3) · b² · h',
    formulaArea: 'A = b² + 2b · √((b/2)² + h²)',
    carEngineeringUse: 'Center-lock hub spike & impact crash cone',
    defaultParams: { radius: 1.3, height: 2.4, width: 2.2, depth: 2.2, tube: 0.42 },
    activeSliders: ['radius', 'height'],
  },
  {
    id: 'prism',
    name: 'Triangular Prism',
    formulaVolume: 'V = (√3 / 4) · a² · h',
    formulaArea: 'A = 3ah + (√3 / 2) · a²',
    carEngineeringUse: 'Front splitter ramp & rear diffuser strake wedge',
    defaultParams: { radius: 1.25, height: 2.4, width: 2.0, depth: 2.0, tube: 0.42 },
    activeSliders: ['radius', 'height'],
  },
  {
    id: 'torus',
    name: 'Torus (Ring)',
    formulaVolume: 'V = (π · r_tube²) · (2π · R)',
    formulaArea: 'A = 4 · π² · R · r_tube',
    carEngineeringUse: 'Racing tyre carcass & steering wheel rim',
    defaultParams: { radius: 1.35, height: 2.0, width: 2.0, depth: 2.0, tube: 0.45 },
    activeSliders: ['radius', 'tube'],
  },
];

export function computeGeometryMetrics(
  shape: GeometryShapeId,
  params: GeometryParams
): GeometryMetrics {
  const r = Math.max(0.2, params.radius);
  const h = Math.max(0.2, params.height);
  const w = Math.max(0.2, params.width);
  const d = Math.max(0.2, params.depth);
  const tube = Math.max(0.1, Math.min(r * 0.75, params.tube));

  switch (shape) {
    case 'cone': {
      const slant = Math.hypot(r, h);
      const lateralArea = Math.PI * r * slant;
      const surfaceArea = lateralArea + Math.PI * r * r;
      const volume = (1 / 3) * Math.PI * r * r * h;
      return {
        volume,
        surfaceArea,
        lateralArea,
        extraLabel: 'Slant Height (l)',
        extraValue: `${slant.toFixed(2)} m`,
      };
    }
    case 'cube': {
      const volume = w * w * w;
      const surfaceArea = 6 * w * w;
      const lateralArea = 4 * w * w;
      return {
        volume,
        surfaceArea,
        lateralArea,
        extraLabel: 'Space Diagonal',
        extraValue: `${(w * Math.sqrt(3)).toFixed(2)} m`,
      };
    }
    case 'cuboid': {
      const volume = w * h * d;
      const surfaceArea = 2 * (w * h + h * d + w * d);
      const lateralArea = 2 * (w + d) * h;
      return {
        volume,
        surfaceArea,
        lateralArea,
        extraLabel: 'Space Diagonal',
        extraValue: `${Math.hypot(w, h, d).toFixed(2)} m`,
      };
    }
    case 'cylinder': {
      const volume = Math.PI * r * r * h;
      const lateralArea = 2 * Math.PI * r * h;
      const surfaceArea = lateralArea + 2 * Math.PI * r * r;
      return {
        volume,
        surfaceArea,
        lateralArea,
        extraLabel: 'Circumference',
        extraValue: `${(2 * Math.PI * r).toFixed(2)} m`,
      };
    }
    case 'sphere': {
      const volume = (4 / 3) * Math.PI * r * r * r;
      const surfaceArea = 4 * Math.PI * r * r;
      return {
        volume,
        surfaceArea,
        lateralArea: surfaceArea,
        extraLabel: 'Great Circle Area',
        extraValue: `${(Math.PI * r * r).toFixed(2)} m²`,
      };
    }
    case 'pyramid': {
      // r represents half-side or circumradius of square base -> side b = r * sqrt(2)
      const baseSide = r * Math.SQRT2;
      const slant = Math.hypot(baseSide / 2, h);
      const lateralArea = 2 * baseSide * slant;
      const surfaceArea = baseSide * baseSide + lateralArea;
      const volume = (1 / 3) * baseSide * baseSide * h;
      return {
        volume,
        surfaceArea,
        lateralArea,
        extraLabel: 'Base Side / Slant',
        extraValue: `${baseSide.toFixed(2)} / ${slant.toFixed(2)} m`,
      };
    }
    case 'prism': {
      // Equilateral triangular prism: circumradius r => side a = r * sqrt(3)
      const side = r * Math.sqrt(3);
      const baseArea = (Math.sqrt(3) / 4) * side * side;
      const lateralArea = 3 * side * h;
      const surfaceArea = 2 * baseArea + lateralArea;
      const volume = baseArea * h;
      return {
        volume,
        surfaceArea,
        lateralArea,
        extraLabel: 'Base Triangle Area',
        extraValue: `${baseArea.toFixed(2)} m²`,
      };
    }
    case 'torus': {
      const volume = Math.PI * tube * tube * (2 * Math.PI * r);
      const surfaceArea = 4 * Math.PI * Math.PI * r * tube;
      return {
        volume,
        surfaceArea,
        lateralArea: surfaceArea,
        extraLabel: 'Outer Diameter',
        extraValue: `${(2 * (r + tube)).toFixed(2)} m`,
      };
    }
  }
}

/**
 * Computes the 3x3 Euler XYZ rotation matrix R = Rz(rz) * Ry(ry) * Rx(rx)
 * in degrees for real-time educational matrix display.
 */
export function computeEulerRotationMatrix(
  rxDeg: number,
  ryDeg: number,
  rzDeg: number
): number[][] {
  const rx = (rxDeg * Math.PI) / 180;
  const ry = (ryDeg * Math.PI) / 180;
  const rz = (rzDeg * Math.PI) / 180;

  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  return [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
}
