import * as THREE from 'three';
import { CITY_MATH_LANDMARKS, CityMathLandmark } from '../math/cityDiscovery';

export interface CityMathOverlaysHandle {
  overlayGroup: THREE.Group;
  clickTargets: THREE.Mesh[];
  setVisible: (visible: boolean) => void;
  setActiveLandmark: (landmarkId: string | null) => void;
  update: (t: number) => void;
  dispose: () => void;
}

/**
 * Creates world-space 3D Math Vision geometric overlays (circles, radii, tangents,
 * truss triangles, wireframe prisms, coordinate axes, parallel lines, curved arcs)
 * plus fast simplified raycast hit boxes mapped by `userData.landmarkId`.
 */
export function buildCityMathOverlays(): CityMathOverlaysHandle {
  const overlayGroup = new THREE.Group();
  overlayGroup.visible = false;

  const clickTargets: THREE.Mesh[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const landmarkGroups = new Map<string, { group: THREE.Group; baseMat: THREE.LineBasicMaterial; accentMat: THREE.LineBasicMaterial }>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const hitMat = trackMat(
    new THREE.MeshBasicMaterial({
      visible: false,
    })
  );

  const buildCirclePoints = (radius: number, y: number, segments = 48): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
    }
    return pts;
  };

  const addLine = (
    parent: THREE.Group,
    points: THREE.Vector3[],
    mat: THREE.LineBasicMaterial
  ) => {
    const geo = trackGeo(new THREE.BufferGeometry().setFromPoints(points));
    const line = new THREE.Line(geo, mat);
    parent.add(line);
  };

  for (const lm of CITY_MATH_LANDMARKS) {
    const grp = new THREE.Group();
    grp.position.set(lm.x, 0, lm.z);

    const baseColor = new THREE.Color(lm.colorHex);
    const lineMat = trackMat(
      new THREE.LineBasicMaterial({ color: baseColor, transparent: true, opacity: 0.92 })
    );
    const accentMat = trackMat(
      new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 })
    );

    const w = lm.dimensions.widthM ?? 22;
    const h = lm.dimensions.heightM ?? 14;
    const d = lm.dimensions.depthM ?? 22;
    const r = lm.dimensions.radiusM ?? 18;

    if (lm.overlayKind === 'circle' || lm.overlayKind === 'curve') {
      addLine(grp, buildCirclePoints(r, 0.35), lineMat);
      if (lm.dimensions.innerRadiusM) {
        addLine(grp, buildCirclePoints(lm.dimensions.innerRadiusM, 0.35), accentMat);
      }
      // Radius + Diameter + Tangent line overlay
      addLine(grp, [new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(r, 0.5, 0)], accentMat);
      addLine(
        grp,
        [new THREE.Vector3(r, 0.5, -r * 0.7), new THREE.Vector3(r, 0.5, r * 0.7)],
        lineMat
      );
    } else if (lm.overlayKind === 'truss') {
      const span = lm.dimensions.spanM ?? lm.dimensions.lengthM ?? w;
      const half = span / 2;
      // Overhead steel triangle trusses + median altitude
      addLine(
        grp,
        [
          new THREE.Vector3(-half, 0.6, 0),
          new THREE.Vector3(0, h + 1.5, 0),
          new THREE.Vector3(half, 0.6, 0),
          new THREE.Vector3(-half, 0.6, 0),
        ],
        accentMat
      );
      addLine(grp, [new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0, h + 1.5, 0)], lineMat);
      addLine(
        grp,
        [
          new THREE.Vector3(-half * 0.5, (h + 1.5) * 0.5, 0),
          new THREE.Vector3(half * 0.5, (h + 1.5) * 0.5, 0),
        ],
        lineMat
      );
    } else if (lm.overlayKind === 'cuboid') {
      const box = trackGeo(new THREE.BoxGeometry(w + 1.5, h + 1.5, d + 1.5));
      const edges = trackGeo(new THREE.EdgesGeometry(box));
      const segs = new THREE.LineSegments(edges, lineMat);
      segs.position.y = (h + 1.5) / 2;
      grp.add(segs);
      // Elevation trig sight-line triangle from street level
      addLine(
        grp,
        [
          new THREE.Vector3(w / 2 + 16, 0.5, 0),
          new THREE.Vector3(0, 0.5, 0),
          new THREE.Vector3(0, h, 0),
          new THREE.Vector3(w / 2 + 16, 0.5, 0),
        ],
        accentMat
      );
    } else if (lm.overlayKind === 'cylinder') {
      const cylR = lm.dimensions.radiusM ?? w / 2;
      addLine(grp, buildCirclePoints(cylR, 0.4, 28), lineMat);
      addLine(grp, buildCirclePoints(cylR, h, 28), lineMat);
      for (const ang of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        addLine(
          grp,
          [
            new THREE.Vector3(Math.cos(ang) * cylR, 0.4, Math.sin(ang) * cylR),
            new THREE.Vector3(Math.cos(ang) * cylR, h, Math.sin(ang) * cylR),
          ],
          accentMat
        );
      }
    } else if (lm.overlayKind === 'axes') {
      addLine(grp, [new THREE.Vector3(-24, 0.4, 0), new THREE.Vector3(24, 0.4, 0)], accentMat);
      addLine(grp, [new THREE.Vector3(0, 0.4, -24), new THREE.Vector3(0, 0.4, 24)], lineMat);
      addLine(grp, [new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(0, h + 6, 0)], accentMat);
    } else {
      // Parallel lines + transversal overlay
      const len = lm.dimensions.lengthM ?? 44;
      addLine(
        grp,
        [new THREE.Vector3(-len / 2, 0.45, -3), new THREE.Vector3(len / 2, 0.45, -3)],
        lineMat
      );
      addLine(
        grp,
        [new THREE.Vector3(-len / 2, 0.45, 3), new THREE.Vector3(len / 2, 0.45, 3)],
        lineMat
      );
      addLine(
        grp,
        [new THREE.Vector3(-12, 0.5, -16), new THREE.Vector3(12, 0.5, 16)],
        accentMat
      );
    }

    // Subtle floating beacon diamond above each structure when Math Vision is ON
    const diamondGeo = trackGeo(new THREE.OctahedronGeometry(2.1, 0));
    const diamondMat = trackMat(
      new THREE.MeshBasicMaterial({ color: baseColor, wireframe: true })
    );
    const diamond = new THREE.Mesh(diamondGeo, diamondMat);
    diamond.position.y = Math.max(12, h + 6);
    diamond.name = 'beacon-diamond';
    grp.add(diamond);

    overlayGroup.add(grp);
    landmarkGroups.set(lm.id, { group: grp, baseMat: lineMat, accentMat });

    // Always-present invisible raycast proxy box in world space so tap/click selection
    // works reliably regardless of whether Math Vision lines are visible!
    const hitW = Math.max(20, lm.overlayKind === 'circle' || lm.overlayKind === 'curve' ? r * 1.9 : w + 6);
    const hitH = Math.max(16, h + 6);
    const hitD = Math.max(20, lm.overlayKind === 'circle' || lm.overlayKind === 'curve' ? r * 1.9 : d + 6);
    const hitBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hitW, hitH, hitD)), hitMat);
    hitBox.position.set(lm.x, hitH / 2, lm.z);
    hitBox.userData.landmarkId = lm.id;
    clickTargets.push(hitBox);
  }

  // Attach hitboxes to overlayGroup parent cleanly? No: keep clickTargets in a dedicated always-mounted group!
  const hitGroup = new THREE.Group();
  clickTargets.forEach((m) => hitGroup.add(m));
  const root = new THREE.Group();
  root.add(overlayGroup, hitGroup);

  let activeId: string | null = null;

  const setVisible = (visible: boolean) => {
    overlayGroup.visible = visible;
  };

  const setActiveLandmark = (landmarkId: string | null) => {
    activeId = landmarkId;
    landmarkGroups.forEach((entry, id) => {
      const isSelected = id === activeId;
      entry.baseMat.opacity = isSelected ? 1.0 : 0.72;
      entry.accentMat.color.setHex(isSelected ? 0xffffff : 0xfde047);
    });
  };

  const update = (t: number) => {
    if (!overlayGroup.visible) return;
    landmarkGroups.forEach((entry, id) => {
      const d = entry.group.getObjectByName('beacon-diamond');
      if (d) {
        d.rotation.y = t * 1.4;
        const sc = id === activeId ? 1.35 + Math.sin(t * 5) * 0.15 : 1.0;
        d.scale.setScalar(sc);
      }
    });
  };

  const dispose = () => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  return {
    overlayGroup: root,
    clickTargets,
    setVisible,
    setActiveLandmark,
    update,
    dispose,
  };
}

export function getLandmarkById(id: string): CityMathLandmark | undefined {
  return CITY_MATH_LANDMARKS.find((l) => l.id === id);
}
