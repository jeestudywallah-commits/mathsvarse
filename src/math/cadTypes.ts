export type CadBasicShapeKind =
  | 'cube'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'pyramid'
  | 'torus'
  | 'wedge'
  | 'roof'
  | 'tube'
  | 'prism'
  | 'polygon'
  | 'text'
  | 'custom_poly';

export type CadAdvancedShapeKind =
  | 'gear'
  | 'spring'
  | 'pipe'
  | 'wheel'
  | 'axle'
  | 'bearing'
  | 'bridge'
  | 'stairs'
  | 'door'
  | 'window'
  | 'robot_arm'
  | 'mech_bracket';

export type CadSpecialShapeKind = 'csg_mesh' | 'revolve_mesh' | 'imported_mesh';

export type CadShapeKind = CadBasicShapeKind | CadAdvancedShapeKind | CadSpecialShapeKind;

export type CadMaterialPreset =
  | 'plastic'
  | 'metallic'
  | 'glass'
  | 'wood'
  | 'rubber'
  | 'concrete'
  | 'chrome';

export type CadWorkshopId = 'car' | 'bridge' | 'robotics' | 'architecture' | 'product';

export type CadTransformMode = 'translate' | 'rotate' | 'scale';

export type CadCameraMode = 'perspective' | 'orthographic';

export type CadCameraPreset = 'iso' | 'top' | 'front' | 'right';

export type CadAlignAxis = 'x' | 'y' | 'z';
export type CadAlignMode = 'min' | 'center' | 'max' | 'distribute';

export type BooleanOpType = 'union' | 'subtract' | 'intersect';

export interface SerializedMeshData {
  positions: number[];
  normals?: number[];
  uvs?: number[];
  indices?: number[];
}

export interface CadGeometryParams {
  width: number;
  height: number;
  depth: number;
  segments: number;
  cornerRadius: number;
  bevelSize: number;
  tubeThickness: number;
  teethCount: number;
  coilTurns: number;
  sides: number;
  textValue: string;
  subdivisionLevel: number;
  profilePoints?: [number, number][];
}

export interface CadObject {
  id: string;
  name: string;
  kind: CadShapeKind;
  position: [number, number, number];
  rotation: [number, number, number]; // degrees
  scale: [number, number, number];
  color: string;
  material: CadMaterialPreset;
  roughness: number;
  metalness: number;
  opacity: number;
  isHole: boolean;
  locked: boolean;
  visible: boolean;
  groupId: string | null;
  params: CadGeometryParams;
  customMesh?: SerializedMeshData;
}

export interface CadGroup {
  id: string;
  name: string;
  color: string;
}

export interface CadHistorySnapshot {
  id: string;
  label: string;
  timestamp: number;
  objects: CadObject[];
  groups: CadGroup[];
}

export interface CadProjectRecord {
  id: string;
  name: string;
  workshop: CadWorkshopId | 'freeform';
  createdAt: number;
  updatedAt: number;
  objects: CadObject[];
  groups: CadGroup[];
  history: CadHistorySnapshot[];
}

export interface CadSavedAsset {
  id: string;
  name: string;
  savedAt: number;
  object: CadObject;
}

export interface CadShapeCatalogItem {
  kind: CadShapeKind;
  label: string;
  category: 'basic' | 'advanced';
  defaultColor: string;
  formulaHint: string;
  summary: string;
  defaultParams: CadGeometryParams;
}

export interface StlValidationReport {
  isValid: boolean;
  isManifold: boolean;
  vertexCount: number;
  triangleCount: number;
  boundaryEdges: number;
  nonManifoldEdges: number;
  degenerateTriangles: number;
  issues: string[];
}

export interface CadObjectMathMetrics {
  width: number;
  height: number;
  depth: number;
  volume: number;
  surfaceArea: number;
  perimeter: number | null;
  formulaTitle: string;
  formulaText: string;
  substitutionText: string;
  coordinates: [number, number, number];
  triangleCount: number;
}
