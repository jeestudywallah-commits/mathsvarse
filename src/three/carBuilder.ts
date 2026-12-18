import * as THREE from 'three';
import {
  CarDesign,
  ExhaustStyle,
  HeadlightTint,
  InteriorTrim,
  RimStyle,
  SpoilerStyle,
  VehicleBodyStyle,
} from '../math/carPhysics';

export interface CarVisualOptions {
  paintFinish?: 'metallic' | 'matte' | 'gloss';
  underglowHex?: string | null;
  windowTint?: number;
}

export interface CarModelRig {
  root: THREE.Group;
  bodyScaleGroup: THREE.Group;
  wheels: THREE.Group[]; // FL, FR, RL, RR spin groups
  wheelPivots: THREE.Group[]; // FL, FR steer pivots
  spoilerFlap: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  shadowPlane: THREE.Mesh;
  setCutaway: (enabled: boolean) => void;
  setExploded: (factor: number) => void;
  updateFromDesign: (design: CarDesign) => void;
  setWheelRotation: (angleRad: number, steerRad?: number) => void;
  setBraking: (intensity: number) => void;
  setSuspension: (pitchRad: number, rollRad: number, heaveM?: number) => void;
  setVisualOptions: (opts: CarVisualOptions) => void;
  dispose: () => void;
}

// =============================================================================
// HIGH-RESOLUTION PROCEDURAL PBR TEXTURES
// =============================================================================

function createCarbonTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = 128;
  b.height = 128;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#0c0f15';
  ctx.fillRect(0, 0, 128, 128);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 128, 128);

  const step = 16;
  for (let y = 0; y < 128; y += step) {
    for (let x = 0; x < 128; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = diag ? '#222836' : '#11151d';
      ctx.fillRect(x + 1, y + 1, step - 2, step / 2 - 1);
      ctx.fillStyle = diag ? '#11151d' : '#2a3142';
      ctx.fillRect(x + 1, y + step / 2 + 1, step - 2, step / 2 - 2);

      bctx.fillStyle = diag ? '#c8c8c8' : '#707070';
      bctx.fillRect(x + 1, y + 1, step - 2, step / 2 - 1);
      bctx.fillStyle = diag ? '#707070' : '#d8d8d8';
      bctx.fillRect(x + 1, y + step / 2 + 1, step - 2, step / 2 - 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(8, 8);

  return { map, bump };
}

function createMetallicFlakeBump(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  // Deterministic pseudo-random flake pattern for clearcoat shimmer
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    const v = 110 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function createHoneycombTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = 128;
  b.height = 64;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, 128, 64);
  bctx.fillStyle = '#181818';
  bctx.fillRect(0, 0, 128, 64);

  const drawGrid = (target: CanvasRenderingContext2D, stroke: string) => {
    target.strokeStyle = stroke;
    target.lineWidth = 2;
    const r = 8;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < 6; row++) {
      for (let col = -1; col < 12; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
        target.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = cx + r * Math.cos(a);
          const py = cy + r * Math.sin(a);
          if (k === 0) target.moveTo(px, py);
          else target.lineTo(px, py);
        }
        target.closePath();
        target.stroke();
      }
    }
  };

  drawGrid(ctx, '#1e2430');
  drawGrid(bctx, '#e0e0e0');

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(5, 2);

  return { map, bump };
}

function createTireTreadTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 512;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#111419';
  ctx.fillRect(0, 0, 256, 512);
  bctx.fillStyle = '#b0b0b0';
  bctx.fillRect(0, 0, 256, 512);

  // Circumferential drainage grooves
  ctx.fillStyle = '#07080b';
  bctx.fillStyle = '#202020';
  for (const gx of [46, 98, 158, 210]) {
    ctx.fillRect(gx, 0, 8, 512);
    bctx.fillRect(gx, 0, 8, 512);
  }
  // Angled shoulder sipes
  ctx.strokeStyle = '#080a0e';
  bctx.strokeStyle = '#282828';
  ctx.lineWidth = 4;
  bctx.lineWidth = 4;
  for (let y = 0; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(44, y + 14);
    ctx.moveTo(256, y);
    ctx.lineTo(212, y + 14);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(44, y + 14);
    bctx.moveTo(256, y);
    bctx.lineTo(212, y + 14);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 1);

  return { map, bump };
}

function createTireSidewallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle ribbed sidewall texture rings
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 3;
  for (const r of [186, 200, 224, 238]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp motorsport sidewall lettering
  ctx.save();
  ctx.translate(256, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  const drawArcText = (text: string, radius: number, startAngle: number, step: number) => {
    for (let i = 0; i < text.length; i++) {
      ctx.save();
      ctx.rotate(startAngle + i * step);
      ctx.fillText(text[i], 0, -radius);
      ctx.restore();
    }
  };
  drawArcText('MATHVERSE GT3', 212, -0.58, 0.095);
  drawArcText('PRO COMPETIZIONE', 212, Math.PI - 0.72, 0.09);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrakeDiscTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6f7887';
  ctx.fillRect(0, 0, 256, 256);

  // Radial brushed rotor grooves
  for (let r = 56; r < 126; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes
  ctx.fillStyle = '#181c24';
  for (let i = 0; i < 12; i++) {
    const baseA = (i * Math.PI * 2) / 12;
    for (let j = 0; j < 3; j++) {
      const rr = 72 + j * 18;
      const a = baseA + j * 0.14;
      ctx.beginPath();
      ctx.arc(128 + rr * Math.cos(a), 128 + rr * Math.sin(a), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MATHVERSE  MOTORSPORT', 256, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =============================================================================
// BODY SILHOUETTE PROFILES (REAL-WORLD PROPORTIONS WITH ARCH CUTOUTS)
// =============================================================================

interface BodyProfileSpec {
  archFrontX: number;
  archRearX: number;
  archR: number;
  centerWidth: number;
  flankX: number;
  flankDepth: number;
  roofY: number;
  roofZ: number;
  windshieldY: number;
  windshieldZ: number;
  windshieldRotX: number;
  headlightY: number;
  headlightZ: number;
  taillightY: number;
  taillightZ: number;
  hasRoofScoop: boolean;
  hasCanards: boolean;
  hasBargeboards: boolean;
  hasFenderLouvers: boolean;
  hasRoofRails: boolean;
  hasHoodVents: boolean;
  makeCenter: () => THREE.Shape;
  makeFlank: () => THREE.Shape;
}

function createProfileSpec(style: VehicleBodyStyle): BodyProfileSpec {
  if (style === 'suv') {
    const af = -1.42;
    const ar = 1.42;
    const r = 0.44;
    const buildCurve = (s: THREE.Shape, withArches: boolean) => {
      s.moveTo(-2.28, 0.2);
      if (withArches) {
        s.lineTo(af - r, 0.2);
        s.absarc(af, 0.28, r, Math.PI, 0, true);
        s.lineTo(ar - r, 0.2);
        s.absarc(ar, 0.28, r, Math.PI, 0, true);
      }
      s.lineTo(2.26, 0.22);
      s.lineTo(2.3, 0.72);
      s.quadraticCurveTo(2.26, 1.18, 2.02, 1.38); // athletic fastback SUV tailgate
      s.lineTo(0.8, 1.44); // long panoramic roof
      s.quadraticCurveTo(-0.15, 1.46, -0.56, 1.38);
      s.lineTo(-1.12, 0.86); // raked SUV windshield
      s.quadraticCurveTo(-1.82, 0.84, -2.2, 0.74); // muscular flat bonnet
      s.quadraticCurveTo(-2.34, 0.56, -2.28, 0.2);
      s.closePath();
      return s;
    };
    return {
      archFrontX: af,
      archRearX: ar,
      archR: r,
      centerWidth: 1.56,
      flankX: 0.88,
      flankDepth: 0.22,
      roofY: 1.44,
      roofZ: 0.25,
      windshieldY: 1.12,
      windshieldZ: -0.84,
      windshieldRotX: -0.78,
      headlightY: 0.64,
      headlightZ: -2.14,
      taillightY: 0.76,
      taillightZ: 2.28,
      hasRoofScoop: false,
      hasCanards: false,
      hasBargeboards: false,
      hasFenderLouvers: false,
      hasRoofRails: true,
      hasHoodVents: false,
      makeCenter: () => buildCurve(new THREE.Shape(), false),
      makeFlank: () => buildCurve(new THREE.Shape(), true),
    };
  }

  if (style === 'sports') {
    const af = -1.32;
    const ar = 1.3;
    const r = 0.39;
    const buildCurve = (s: THREE.Shape, withArches: boolean) => {
      s.moveTo(-2.14, 0.11);
      if (withArches) {
        s.lineTo(af - r, 0.11);
        s.absarc(af, 0.23, r, Math.PI, 0, true);
        s.lineTo(ar - r, 0.11);
        s.absarc(ar, 0.25, r + 0.015, Math.PI, 0, true);
      }
      s.lineTo(2.1, 0.12);
      s.lineTo(2.14, 0.48);
      s.quadraticCurveTo(2.06, 0.72, 1.72, 0.79); // classic coupe rear deck
      s.quadraticCurveTo(1.06, 1.06, 0.44, 1.2); // sweeping fastback
      s.quadraticCurveTo(-0.08, 1.24, -0.44, 1.14); // rounded coupe roof
      s.lineTo(-1.02, 0.64); // windshield
      s.quadraticCurveTo(-1.66, 0.56, -2.06, 0.4); // sleek long bonnet
      s.quadraticCurveTo(-2.22, 0.26, -2.14, 0.11);
      s.closePath();
      return s;
    };
    return {
      archFrontX: af,
      archRearX: ar,
      archR: r,
      centerWidth: 1.46,
      flankX: 0.81,
      flankDepth: 0.19,
      roofY: 1.21,
      roofZ: 0.0,
      windshieldY: 0.89,
      windshieldZ: -0.73,
      windshieldRotX: -0.82,
      headlightY: 0.49,
      headlightZ: -1.9,
      taillightY: 0.54,
      taillightZ: 2.13,
      hasRoofScoop: false,
      hasCanards: false,
      hasBargeboards: false,
      hasFenderLouvers: false,
      hasRoofRails: false,
      hasHoodVents: false,
      makeCenter: () => buildCurve(new THREE.Shape(), false),
      makeFlank: () => buildCurve(new THREE.Shape(), true),
    };
  }

  if (style === 'supercar') {
    const af = -1.34;
    const ar = 1.34;
    const r = 0.39;
    const buildCurve = (s: THREE.Shape, withArches: boolean) => {
      s.moveTo(-2.2, 0.08);
      if (withArches) {
        s.lineTo(af - r, 0.08);
        s.absarc(af, 0.22, r, Math.PI, 0, true);
        s.lineTo(ar - r, 0.08);
        s.absarc(ar, 0.24, r + 0.02, Math.PI, 0, true);
      }
      s.lineTo(2.14, 0.1);
      s.lineTo(2.2, 0.46);
      s.quadraticCurveTo(2.12, 0.68, 1.82, 0.72); // sculpted engine bay deck
      s.quadraticCurveTo(1.18, 0.84, 0.64, 1.04); // flying buttress slope
      s.quadraticCurveTo(0.08, 1.14, -0.34, 1.08); // teardrop canopy apex
      s.lineTo(-1.1, 0.52); // steeply raked hypercar windshield
      s.quadraticCurveTo(-1.68, 0.42, -2.14, 0.28); // razor wedge nose
      s.quadraticCurveTo(-2.28, 0.18, -2.2, 0.08);
      s.closePath();
      return s;
    };
    return {
      archFrontX: af,
      archRearX: ar,
      archR: r,
      centerWidth: 1.5,
      flankX: 0.84,
      flankDepth: 0.22,
      roofY: 1.11,
      roofZ: 0.02,
      windshieldY: 0.8,
      windshieldZ: -0.72,
      windshieldRotX: -0.94,
      headlightY: 0.39,
      headlightZ: -1.96,
      taillightY: 0.48,
      taillightZ: 2.19,
      hasRoofScoop: true,
      hasCanards: false,
      hasBargeboards: true,
      hasFenderLouvers: true,
      hasRoofRails: false,
      hasHoodVents: true,
      makeCenter: () => buildCurve(new THREE.Shape(), false),
      makeFlank: () => buildCurve(new THREE.Shape(), true),
    };
  }

  // Default: 'race' (720S GT3X / GT3 R)
  const af = -1.32;
  const ar = 1.32;
  const r = 0.39;
  const buildCurve = (s: THREE.Shape, withArches: boolean) => {
    s.moveTo(-2.14, 0.08);
    if (withArches) {
      s.lineTo(af - r, 0.08);
      s.absarc(af, 0.22, r, Math.PI, 0, true);
      s.lineTo(ar - r, 0.08);
      s.absarc(ar, 0.24, r + 0.025, Math.PI, 0, true);
    }
    s.lineTo(2.14, 0.09);
    s.lineTo(2.18, 0.39);
    s.quadraticCurveTo(2.14, 0.63, 1.88, 0.69);
    s.quadraticCurveTo(1.22, 0.91, 0.56, 1.08);
    s.quadraticCurveTo(0.06, 1.15, -0.36, 1.05);
    s.lineTo(-0.98, 0.56);
    s.quadraticCurveTo(-1.58, 0.49, -2.04, 0.34);
    s.quadraticCurveTo(-2.22, 0.22, -2.14, 0.08);
    s.closePath();
    return s;
  };
  return {
    archFrontX: af,
    archRearX: ar,
    archR: r,
    centerWidth: 1.48,
    flankX: 0.82,
    flankDepth: 0.21,
    roofY: 1.115,
    roofZ: 0.06,
    windshieldY: 0.81,
    windshieldZ: -0.68,
    windshieldRotX: -0.84,
    headlightY: 0.43,
    headlightZ: -1.86,
    taillightY: 0.46,
    taillightZ: 2.19,
    hasRoofScoop: true,
    hasCanards: true,
    hasBargeboards: true,
    hasFenderLouvers: true,
    hasRoofRails: false,
    hasHoodVents: true,
    makeCenter: () => buildCurve(new THREE.Shape(), false),
    makeFlank: () => buildCurve(new THREE.Shape(), true),
  };
}

// =============================================================================
// MAIN BUILDER
// =============================================================================

export function buildProceduralCar(
  initialDesign: CarDesign,
  contactShadowTex: THREE.CanvasTexture
): CarModelRig {
  const root = new THREE.Group();
  const suspensionGroup = new THREE.Group(); // pitch / roll / heave pivot
  const bodyScaleGroup = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const bodyVariantsGroup = new THREE.Group();
  const spoilerVariantsGroup = new THREE.Group();

  suspensionGroup.add(bodyScaleGroup);
  bodyScaleGroup.add(chassisGroup);
  bodyScaleGroup.add(bodyVariantsGroup);
  bodyScaleGroup.add(spoilerVariantsGroup);
  root.add(suspensionGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Procedural PBR texture set
  const carbon = createCarbonTextures();
  trackTex(carbon.map);
  trackTex(carbon.bump);

  const flakeBump = trackTex(createMetallicFlakeBump());
  const honeycomb = createHoneycombTexture();
  trackTex(honeycomb.map);
  trackTex(honeycomb.bump);

  const tireTread = createTireTreadTextures();
  trackTex(tireTread.map);
  trackTex(tireTread.bump);

  const tireWallTex = trackTex(createTireSidewallTexture());
  const brakeDiscTex = trackTex(createBrakeDiscTexture());
  const bannerTex = trackTex(createBannerTexture());

  // =========================================================================
  // PBR MATERIALS (Automotive Clearcoat, Carbon, Glass, Brushed Alloy, Rubber)
  // =========================================================================
  const paintMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialDesign.paintHex),
      metalness: 0.78,
      roughness: 0.16,
      bumpMap: flakeBump,
      bumpScale: 0.0025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      transparent: true,
      opacity: 1.0,
    })
  );

  const accentTrimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xef233c,
      metalness: 0.45,
      roughness: 0.2,
      clearcoat: 0.8,
    })
  );

  const carbonMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: carbon.map,
      bumpMap: carbon.bump,
      bumpScale: 0.008,
      color: 0x262d3c,
      metalness: 0.46,
      roughness: 0.34,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    })
  );

  const honeycombMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: honeycomb.map,
      bumpMap: honeycomb.bump,
      bumpScale: 0.015,
      roughness: 0.65,
      metalness: 0.35,
    })
  );

  const glossBlackMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x090c11,
      metalness: 0.58,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );

  const aluminumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0d8e4,
      metalness: 0.94,
      roughness: 0.18,
    })
  );

  const coilSpringMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.45,
      roughness: 0.26,
    })
  );

  const engineBlockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      metalness: 0.88,
      roughness: 0.28,
    })
  );

  const matteRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tireTread.map,
      bumpMap: tireTread.bump,
      bumpScale: 0.02,
      color: 0xffffff,
      metalness: 0.05,
      roughness: 0.86,
    })
  );

  const tireSidewallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tireWallTex,
      roughness: 0.78,
      metalness: 0.06,
    })
  );

  const rimDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b24,
      metalness: 0.92,
      roughness: 0.18,
    })
  );

  const alloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.96,
      roughness: 0.12,
    })
  );

  const brakeDiscMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: brakeDiscTex,
      metalness: 0.9,
      roughness: 0.26,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xef233c,
      metalness: 0.5,
      roughness: 0.22,
      clearcoat: 0.9,
    })
  );

  const centerLockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.94,
      roughness: 0.16,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x050d18,
      metalness: 0.28,
      roughness: 0.03,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.82,
    })
  );

  const bannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.2,
      metalness: 0.15,
    })
  );

  const headlightLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 4.0,
      roughness: 0.05,
    })
  );

  const headlightAmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xf59e0b,
      emissiveIntensity: 3.4,
      roughness: 0.08,
    })
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff1730,
      emissive: 0xef233c,
      emissiveIntensity: 3.0,
      roughness: 0.08,
    })
  );

  const chromeDoorHandleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.96,
      roughness: 0.14,
    })
  );

  // =========================================================================
  // INTERNAL ENGINEERING CHASSIS (visible in Cutaway / X-Ray & through glass)
  // =========================================================================
  const railGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.11, 3.64));
  for (const side of [-0.5, 0.5]) {
    const rail = new THREE.Mesh(railGeo, aluminumMat);
    rail.position.set(side, 0.22, 0.04);
    chassisGroup.add(rail);
  }
  const crossGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.09, 0.1));
  for (const z of [-1.42, -0.5, 0.5, 1.42]) {
    const cm = new THREE.Mesh(crossGeo, aluminumMat);
    cm.position.set(0, 0.22, z);
    chassisGroup.add(cm);
  }

  // Tubular Rollcage
  const cageGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 12));
  for (const side of [-0.44, 0.44]) {
    const hoop = new THREE.Mesh(cageGeo, accentTrimMat);
    hoop.position.set(side, 0.74, 0.35);
    chassisGroup.add(hoop);
  }
  const diagGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.15, 10));
  const diagA = new THREE.Mesh(diagGeo, aluminumMat);
  diagA.position.set(0, 0.7, 0.45);
  diagA.rotation.z = Math.PI / 4;
  chassisGroup.add(diagA);
  const diagB = new THREE.Mesh(diagGeo, aluminumMat);
  diagB.position.set(0, 0.7, 0.45);
  diagB.rotation.z = -Math.PI / 4;
  chassisGroup.add(diagB);

  // V8 / Flat-6 Powerplant & Intake Plenum
  const engineBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.34, 0.74)), engineBlockMat);
  engineBlock.position.set(0, 0.34, 1.28);
  chassisGroup.add(engineBlock);
  for (const side of [-0.33, 0.33]) {
    const bank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.66)), aluminumMat);
    bank.position.set(side, 0.42, 1.28);
    chassisGroup.add(bank);
  }
  const radiator = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.94, 0.24, 0.1)), aluminumMat);
  radiator.position.set(0, 0.2, -1.78);
  chassisGroup.add(radiator);

  // Suspension Wishbones & Yellow Coilover Springs
  const springGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 12));
  const wishboneGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.032, 0.18));
  for (const [sx, sz] of [
    [-0.64, -1.32],
    [0.64, -1.32],
    [-0.68, 1.32],
    [0.68, 1.32],
  ]) {
    const sp = new THREE.Mesh(springGeo, coilSpringMat);
    sp.position.set(sx, 0.31, sz);
    sp.rotation.z = sx < 0 ? -0.22 : 0.22;
    chassisGroup.add(sp);

    const wb = new THREE.Mesh(wishboneGeo, aluminumMat);
    wb.position.set(sx < 0 ? sx - 0.1 : sx + 0.1, 0.19, sz);
    chassisGroup.add(wb);
  }

  const interiorTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2532,
      roughness: 0.72,
      metalness: 0.15,
    })
  );

  // Twin Racing Bucket Seats + Steering Wheel + Dashboard
  const seatGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.46, 0.1));
  const seatBolsterGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.22, 0.36));
  for (const side of [-0.28, 0.28]) {
    const seat = new THREE.Mesh(seatGeo, interiorTrimMat);
    seat.position.set(side, 0.52, 0.16);
    seat.rotation.x = -0.2;
    chassisGroup.add(seat);
    const base = new THREE.Mesh(seatBolsterGeo, interiorTrimMat);
    base.position.set(side, 0.32, 0.04);
    chassisGroup.add(base);
  }
  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.14, 0.34)), glossBlackMat);
  dash.position.set(0, 0.58, -0.52);
  chassisGroup.add(dash);
  const clusterScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.08, 0.03)), headlightLedMat);
  clusterScreen.position.set(-0.28, 0.63, -0.44);
  chassisGroup.add(clusterScreen);
  const steerWheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.02, 10, 20)), interiorTrimMat);
  steerWheel.position.set(-0.28, 0.64, -0.36);
  steerWheel.rotation.x = 0.24;
  chassisGroup.add(steerWheel);

  // Flat Undertray, Multi-Fin Diffuser & 3 Replaceable Exhaust Systems (Dual / Quad / Side-Exit)
  const undertray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.045, 4.2)), carbonMat);
  undertray.position.set(0, 0.055, 0.02);
  undertray.castShadow = true;
  undertray.receiveShadow = true;
  bodyScaleGroup.add(undertray);

  const diffuserFinGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.22, 0.5));
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(diffuserFinGeo, carbonMat);
    fin.position.set(i * 0.24, 0.14, 2.02);
    bodyScaleGroup.add(fin);
  }

  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.058, 0.26, 20));
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustInnerGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.27, 16));
  exhaustInnerGeo.rotateX(Math.PI / 2);

  const exhaustDualGroup = new THREE.Group();
  for (const side of [-0.15, 0.15]) {
    const pipe = new THREE.Mesh(exhaustGeo, alloyMat);
    pipe.position.set(side, 0.25, 2.16);
    exhaustDualGroup.add(pipe);
    const hole = new THREE.Mesh(exhaustInnerGeo, glossBlackMat);
    hole.position.set(side, 0.25, 2.165);
    exhaustDualGroup.add(hole);
  }
  bodyScaleGroup.add(exhaustDualGroup);

  const exhaustQuadGroup = new THREE.Group();
  for (const side of [-0.58, -0.42, 0.42, 0.58]) {
    const pipe = new THREE.Mesh(exhaustGeo, centerLockMat);
    pipe.scale.set(0.84, 0.84, 1);
    pipe.position.set(side, 0.24, 2.17);
    exhaustQuadGroup.add(pipe);
    const hole = new THREE.Mesh(exhaustInnerGeo, glossBlackMat);
    hole.scale.set(0.84, 0.84, 1);
    hole.position.set(side, 0.24, 2.175);
    exhaustQuadGroup.add(hole);
  }
  bodyScaleGroup.add(exhaustQuadGroup);

  const exhaustSideGroup = new THREE.Group();
  const sidePipeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.05, 0.22, 18));
  sidePipeGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const z of [0.58, 0.74]) {
      const pipe = new THREE.Mesh(sidePipeGeo, centerLockMat);
      pipe.position.set(side * 1.0, 0.13, z);
      exhaustSideGroup.add(pipe);
    }
  }
  bodyScaleGroup.add(exhaustSideGroup);

  // =========================================================================
  // BUILD ALL 4 SCULPTED VEHICLE BODY CLASSES (swapped instantaneously)
  // =========================================================================
  const bodyGroups = new Map<VehicleBodyStyle, THREE.Group>();

  const buildBodyStyle = (style: VehicleBodyStyle): THREE.Group => {
    const spec = createProfileSpec(style);
    const g = new THREE.Group();

    // Sculpted center fuselage
    const centerGeo = trackGeo(
      new THREE.ExtrudeGeometry(spec.makeCenter(), {
        depth: spec.centerWidth,
        bevelEnabled: true,
        bevelThickness: 0.09,
        bevelSize: 0.055,
        bevelSegments: 6,
        curveSegments: 22,
      })
    );
    centerGeo.translate(0, 0, -spec.centerWidth / 2);
    centerGeo.rotateY(Math.PI / 2);
    centerGeo.rotateY(Math.PI);

    const centerMesh = new THREE.Mesh(centerGeo, paintMaterial);
    centerMesh.castShadow = true;
    centerMesh.receiveShadow = true;
    g.add(centerMesh);

    // Sculpted left & right widebody quarter panels with REAL wheel-well cutouts
    const flankGeo = trackGeo(
      new THREE.ExtrudeGeometry(spec.makeFlank(), {
        depth: spec.flankDepth,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.036,
        bevelSegments: 5,
        curveSegments: 22,
      })
    );
    flankGeo.translate(0, 0, -spec.flankDepth / 2);
    flankGeo.rotateY(Math.PI / 2);
    flankGeo.rotateY(Math.PI);

    for (const side of [-1, 1]) {
      const flank = new THREE.Mesh(flankGeo, paintMaterial);
      flank.position.x = side * spec.flankX;
      flank.castShadow = true;
      flank.receiveShadow = true;
      g.add(flank);

      // Door panel seam + recessed aerodynamic door handle
      const doorCrease = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.015, 0.025, 1.05)), glossBlackMat);
      doorCrease.position.set(side * (spec.flankX + spec.flankDepth / 2 + 0.055), style === 'suv' ? 0.62 : 0.42, 0.02);
      g.add(doorCrease);

      const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.028, 0.16)), chromeDoorHandleMat);
      handle.position.set(side * (spec.flankX + spec.flankDepth / 2 + 0.055), style === 'suv' ? 0.84 : 0.56, 0.34);
      g.add(handle);

      // Teardrop aerodynamic wing mirrors on angled stalks
      const stalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.036, 0.06)), carbonMat);
      stalk.position.set(side * (spec.flankX + 0.04), spec.roofY - 0.39, -0.58);
      g.add(stalk);

      const mirrorCapGeo = trackGeo(new THREE.SphereGeometry(0.088, 16, 12));
      mirrorCapGeo.scale(1.2, 0.62, 0.88);
      const mirrorCap = new THREE.Mesh(mirrorCapGeo, style === 'race' ? carbonMat : paintMaterial);
      mirrorCap.position.set(side * (spec.flankX + 0.16), spec.roofY - 0.37, -0.58);
      g.add(mirrorCap);

      // Carbon Side Skirt Blade
      const sideSkirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.048, 2.04)), carbonMat);
      sideSkirt.position.set(side * (spec.flankX + 0.14), style === 'suv' ? 0.19 : 0.065, 0.0);
      g.add(sideSkirt);
    }

    // Recessed dark wheel-well arch liners
    const wellGeo = trackGeo(new THREE.CylinderGeometry(spec.archR, spec.archR, 0.44, 28, 1, true, 0, Math.PI));
    wellGeo.rotateZ(Math.PI / 2);
    for (const [wx, wy, wz] of [
      [-spec.flankX, style === 'suv' ? 0.28 : 0.23, spec.archFrontX],
      [spec.flankX, style === 'suv' ? 0.28 : 0.23, spec.archFrontX],
      [-spec.flankX - 0.03, style === 'suv' ? 0.28 : 0.25, spec.archRearX],
      [spec.flankX + 0.03, style === 'suv' ? 0.28 : 0.25, spec.archRearX],
    ]) {
      const well = new THREE.Mesh(wellGeo, glossBlackMat);
      well.position.set(wx, wy, wz);
      g.add(well);
    }

    // Exposed Carbon Roof + Optional Snorkel Scoop / SUV Rails
    const carbonRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(style === 'suv' ? 1.48 : 1.2, 0.055, style === 'suv' ? 1.95 : 0.96)),
      style === 'suv' ? glossBlackMat : carbonMat
    );
    carbonRoof.position.set(0, spec.roofY, spec.roofZ);
    g.add(carbonRoof);

    if (spec.hasRoofScoop) {
      const scoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.48)), carbonMat);
      scoop.position.set(0, spec.roofY + 0.07, spec.roofZ + 0.1);
      g.add(scoop);
      const mouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.06)), glossBlackMat);
      mouth.position.set(0, spec.roofY + 0.07, spec.roofZ - 0.12);
      g.add(mouth);
    }

    if (spec.hasRoofRails) {
      const railBarGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.045, 2.0));
      for (const side of [-0.66, 0.66]) {
        const rail = new THREE.Mesh(railBarGeo, aluminumMat);
        rail.position.set(side, spec.roofY + 0.065, spec.roofZ + 0.12);
        g.add(rail);
      }
    }

    // Hood Cooling Vent
    if (spec.hasHoodVents) {
      const hoodVent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.94, 0.055, 0.56)), carbonMat);
      hoodVent.position.set(0, style === 'supercar' ? 0.45 : 0.54, -1.28);
      hoodVent.rotation.x = 0.15;
      g.add(hoodVent);
    }

    // Wide Honeycomb Front Intake Grille + Vertical Strakes
    const grilleH = style === 'suv' ? 0.4 : 0.27;
    const grilleY = style === 'suv' ? 0.46 : 0.2;
    const grilleZ = style === 'suv' ? -2.28 : -2.14;
    const frontGrille = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(style === 'suv' ? 1.56 : 1.76, grilleH, 0.16)),
      honeycombMat
    );
    frontGrille.position.set(0, grilleY, grilleZ);
    g.add(frontGrille);

    for (const sx of [-0.52, 0, 0.52]) {
      const strake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, grilleH, 0.2)), carbonMat);
      strake.position.set(sx, grilleY, grilleZ - 0.02);
      g.add(strake);
    }

    // Carbon Front Splitter
    const splitter = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(style === 'suv' ? 2.04 : 2.12, 0.044, 0.56)),
      carbonMat
    );
    splitter.position.set(0, style === 'suv' ? 0.2 : 0.068, grilleZ + 0.06);
    splitter.castShadow = true;
    g.add(splitter);

    // Optional GT3 Canards, Bargeboards & Fender Louvers
    if (spec.hasCanards) {
      const canardGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.02, 0.16));
      for (const side of [-1, 1]) {
        for (const [cy, cz] of [
          [0.19, -2.08],
          [0.27, -2.0],
          [0.36, -1.91],
        ]) {
          const canard = new THREE.Mesh(canardGeo, carbonMat);
          canard.position.set(side * 0.96, cy, cz);
          canard.rotation.z = side * 0.28;
          canard.rotation.y = side * -0.26;
          g.add(canard);
        }
      }
    }

    if (spec.hasBargeboards) {
      for (const side of [-1, 1]) {
        const bargeboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.44, 0.68)), carbonMat);
        bargeboard.position.set(side * 0.97, 0.27, -0.58);
        bargeboard.rotation.y = side * -0.14;
        g.add(bargeboard);
      }
    }

    if (spec.hasFenderLouvers) {
      for (const side of [-1, 1]) {
        const louverBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.04, 0.46)), carbonMat);
        louverBase.position.set(side * 0.81, 0.62, -1.28);
        g.add(louverBase);
        for (const lz of [-1.42, -1.32, -1.22, -1.12]) {
          const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.025, 0.032)), glossBlackMat);
          fin.position.set(side * 0.81, 0.646, lz);
          g.add(fin);
        }
      }
    }

    // Windshield Glass + Sunstrip Visor Banner + Wiper
    const windshield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(style === 'suv' ? 1.56 : 1.44, style === 'suv' ? 0.68 : 0.62, 0.04)),
      glassMat
    );
    windshield.position.set(0, spec.windshieldY, spec.windshieldZ);
    windshield.rotation.x = spec.windshieldRotX;
    g.add(windshield);

    if (style === 'race') {
      const banner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.125, 0.044)), bannerMat);
      banner.position.set(0, spec.windshieldY + 0.15, spec.windshieldZ + 0.19);
      banner.rotation.x = spec.windshieldRotX;
      g.add(banner);
    }

    const wiper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.46, 0.022)), glossBlackMat);
    wiper.position.set(0.02, spec.windshieldY, spec.windshieldZ - 0.015);
    wiper.rotation.x = spec.windshieldRotX;
    wiper.rotation.z = -0.14;
    g.add(wiper);

    // Side Greenhouse Glass Panels
    const sideGlassGeo = trackGeo(
      new THREE.BoxGeometry(0.04, style === 'suv' ? 0.42 : 0.31, style === 'suv' ? 2.15 : 1.4)
    );
    for (const side of [-1, 1]) {
      const sg = new THREE.Mesh(sideGlassGeo, glassMat);
      sg.position.set(side * (style === 'suv' ? 0.82 : 0.78), spec.roofY - 0.29, style === 'suv' ? 0.28 : 0.2);
      sg.rotation.z = side < 0 ? -0.26 : 0.26;
      g.add(sg);
    }

    // Recessed Dual-Projector LED Headlights (White DRL Brow + Amber Lower Blade + Lenses)
    const projGeo = trackGeo(new THREE.SphereGeometry(0.048, 12, 10));
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.13, 0.22)), glossBlackMat);
      socket.position.set(side * 0.74, spec.headlightY, spec.headlightZ);
      socket.rotation.y = side * -0.22;
      socket.rotation.x = 0.18;
      g.add(socket);

      for (const lx of [-0.08, 0.08]) {
        const lens = new THREE.Mesh(projGeo, headlightLedMat);
        lens.position.set(side * 0.74 + lx, spec.headlightY, spec.headlightZ - 0.09);
        g.add(lens);
      }

      const whiteBrow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.055)), headlightLedMat);
      whiteBrow.position.set(side * 0.74, spec.headlightY + 0.045, spec.headlightZ - 0.095);
      whiteBrow.rotation.y = side * -0.22;
      g.add(whiteBrow);

      const amberBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.024, 0.055)), headlightAmberMat);
      amberBlade.position.set(side * 0.74, spec.headlightY - 0.038, spec.headlightZ - 0.1);
      amberBlade.rotation.y = side * -0.22;
      g.add(amberBlade);
    }

    // Full-Width Glowing Rear LED Lightbar (intensifies under braking!)
    const tailBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(style === 'suv' ? 1.88 : 1.72, 0.052, 0.06)),
      taillightMat
    );
    tailBar.position.set(0, spec.taillightY, spec.taillightZ);
    g.add(tailBar);

    return g;
  };

  (['race', 'supercar', 'sports', 'suv'] as VehicleBodyStyle[]).forEach((style) => {
    const bg = buildBodyStyle(style);
    bodyGroups.set(style, bg);
    bodyVariantsGroup.add(bg);
  });

  // =========================================================================
  // REPLACEABLE REAR SPOILER VARIANTS (Swan-Neck / GT Dual-Plane / Lip / None)
  // =========================================================================
  const spoilerFlap = new THREE.Group();
  spoilerFlap.position.set(0, 1.05, 2.18);

  const swanNeckGroup = new THREE.Group();
  for (const side of [-0.46, 0.46]) {
    const swanVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.56, 0.15)), carbonMat);
    swanVert.position.set(side, 0.85, 1.98);
    swanVert.rotation.x = 0.24;
    swanVert.castShadow = true;
    swanNeckGroup.add(swanVert);
    const swanTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.072, 0.28)), carbonMat);
    swanTop.position.set(side, 1.13, 2.14);
    swanNeckGroup.add(swanTop);
  }
  const endplateGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.34, 0.52));
  for (const side of [-1.02, 1.02]) {
    const ep = new THREE.Mesh(endplateGeo, glossBlackMat);
    ep.position.set(side, 1.03, 2.18);
    ep.castShadow = true;
    swanNeckGroup.add(ep);
    const epTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.032, 0.48)), accentTrimMat);
    epTrim.position.set(side, 1.17, 2.18);
    swanNeckGroup.add(epTrim);
  }
  const flapMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.044, 0.38)), carbonMat);
  flapMain.castShadow = true;
  spoilerFlap.add(flapMain);
  const flapEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.026, 0.052)), accentTrimMat);
  flapEdge.position.set(0, 0.02, 0.18);
  spoilerFlap.add(flapEdge);
  swanNeckGroup.add(spoilerFlap);

  const gtDualGroup = new THREE.Group();
  for (const side of [-0.54, 0.54]) {
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.62, 0.2)), carbonMat);
    pylon.position.set(side, 0.88, 2.02);
    pylon.rotation.x = 0.2;
    gtDualGroup.add(pylon);
  }
  const lowerPlane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.08, 0.042, 0.3)), carbonMat);
  lowerPlane.position.set(0, 1.06, 2.16);
  gtDualGroup.add(lowerPlane);
  const upperPlane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.12, 0.038, 0.24)), carbonMat);
  upperPlane.position.set(0, 1.21, 2.26);
  upperPlane.rotation.x = -0.22;
  gtDualGroup.add(upperPlane);
  for (const side of [-1.06, 1.06]) {
    const ep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.44, 0.56)), glossBlackMat);
    ep.position.set(side, 1.12, 2.2);
    gtDualGroup.add(ep);
  }

  const lipGroup = new THREE.Group();
  const lipBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.08, 0.22)), carbonMat);
  lipBlade.position.set(0, 0.72, 2.08);
  lipBlade.rotation.x = -0.35;
  lipGroup.add(lipBlade);

  spoilerVariantsGroup.add(swanNeckGroup);
  spoilerVariantsGroup.add(gtDualGroup);
  spoilerVariantsGroup.add(lipGroup);

  // =========================================================================
  // HIGH-DETAIL WHEELS WITH 3 REPLACEABLE RIM STYLES
  // =========================================================================
  const frontTireGeo = trackGeo(new THREE.CylinderGeometry(1.0, 1.0, 0.36, 40));
  frontTireGeo.rotateZ(Math.PI / 2);
  const rearTireGeo = trackGeo(new THREE.CylinderGeometry(1.0, 1.0, 0.44, 40));
  rearTireGeo.rotateZ(Math.PI / 2);
  const wallRingGeo = trackGeo(new THREE.RingGeometry(0.69, 0.99, 40));
  const rimBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.69, 0.69, 0.38, 32));
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = trackGeo(new THREE.TorusGeometry(0.69, 0.03, 10, 32));
  rimLipGeo.rotateY(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 20));
  hubGeo.rotateZ(Math.PI / 2);
  const spokeForgedGeo = trackGeo(new THREE.BoxGeometry(0.39, 1.28, 0.046));
  const spokeStarGeo = trackGeo(new THREE.BoxGeometry(0.4, 1.28, 0.095));
  const turbofanGeo = trackGeo(new THREE.CylinderGeometry(0.67, 0.67, 0.05, 32));
  turbofanGeo.rotateZ(Math.PI / 2);
  const discGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 28));
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.3, 0.26));

  const wheelConfigs = [
    { name: 'FL', x: -0.94, z: -1.32, steer: true, rear: false },
    { name: 'FR', x: 0.94, z: -1.32, steer: true, rear: false },
    { name: 'RL', x: -0.98, z: 1.32, steer: false, rear: true },
    { name: 'RR', x: 0.98, z: 1.32, steer: false, rear: true },
  ];

  const wheels: THREE.Group[] = [];
  const wheelPivots: THREE.Group[] = [];
  const wheelMountNodes: THREE.Group[] = [];
  const caliperMeshes: THREE.Mesh[] = [];
  const discMeshes: THREE.Mesh[] = [];
  const rimSets: { forged: THREE.Group; star: THREE.Group; aero: THREE.Group }[] = [];

  wheelConfigs.forEach((cfg) => {
    const pivot = new THREE.Group();
    pivot.position.set(cfg.x, initialDesign.wheelRadius, cfg.z);

    // 6-Piston Painted Brake Caliper (stationary with steering knuckle)
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(cfg.x < 0 ? 0.05 : -0.05, 0.14, 0.34);
    pivot.add(caliper);
    caliperMeshes.push(caliper);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(cfg.rear ? rearTireGeo : frontTireGeo, matteRubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinGroup.add(tire);

    const outerSign = cfg.x < 0 ? -1 : 1;
    const halfWidth = cfg.rear ? 0.222 : 0.182;

    const wall = new THREE.Mesh(wallRingGeo, tireSidewallMat);
    wall.rotation.y = outerSign < 0 ? -Math.PI / 2 : Math.PI / 2;
    wall.position.x = outerSign * halfWidth;
    spinGroup.add(wall);

    const rim = new THREE.Mesh(rimBarrelGeo, rimDarkMat);
    spinGroup.add(rim);

    const lip = new THREE.Mesh(rimLipGeo, alloyMat);
    lip.position.x = outerSign * (halfWidth - 0.002);
    spinGroup.add(lip);

    const disc = new THREE.Mesh(discGeo, brakeDiscMat);
    disc.position.x = outerSign * -0.05;
    spinGroup.add(disc);
    discMeshes.push(disc);

    // Rim Variant 1: Forged 10-Spoke Motorsport
    const forged = new THREE.Group();
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeForgedGeo, rimDarkMat);
      sp.rotation.x = (s * Math.PI) / 5;
      forged.add(sp);
    }
    spinGroup.add(forged);

    // Rim Variant 2: 5-Spoke Brushed Alloy Star
    const star = new THREE.Group();
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeStarGeo, alloyMat);
      sp.rotation.x = (s * Math.PI * 2) / 5;
      star.add(sp);
    }
    spinGroup.add(star);

    // Rim Variant 3: Aero Carbon Turbofan Disc
    const aero = new THREE.Group();
    const fan = new THREE.Mesh(turbofanGeo, carbonMat);
    fan.position.x = outerSign * (halfWidth - 0.04);
    aero.add(fan);
    const fanRing = new THREE.Mesh(rimLipGeo, accentTrimMat);
    fanRing.position.x = outerSign * (halfWidth - 0.015);
    aero.add(fanRing);
    spinGroup.add(aero);

    rimSets.push({ forged, star, aero });

    const hub = new THREE.Mesh(hubGeo, centerLockMat);
    spinGroup.add(hub);

    pivot.add(spinGroup);
    root.add(pivot);

    wheels.push(spinGroup);
    wheelMountNodes.push(pivot);
    if (cfg.steer) wheelPivots.push(pivot);
  });

  // Grounded Contact Shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.86,
    })
  );
  const shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.6, 6.4)), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.018;
  root.add(shadowPlane);

  // Neon Underglow Strip & Ground Bounce Light
  const underglowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const underglowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.65, 4.95)), underglowMat);
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.y = 0.026;
  root.add(underglowPlane);

  const underglowLight = new THREE.PointLight(0x00e5ff, 0, 8, 1.8);
  underglowLight.position.set(0, 0.16, 0);
  root.add(underglowLight);

  const setVisualOptions = (opts: CarVisualOptions) => {
    if (opts.paintFinish) {
      if (opts.paintFinish === 'matte') {
        paintMaterial.metalness = 0.18;
        paintMaterial.roughness = 0.68;
        paintMaterial.clearcoat = 0.08;
        paintMaterial.clearcoatRoughness = 0.65;
      } else if (opts.paintFinish === 'gloss') {
        paintMaterial.metalness = 0.25;
        paintMaterial.roughness = 0.1;
        paintMaterial.clearcoat = 1.0;
        paintMaterial.clearcoatRoughness = 0.02;
      } else {
        paintMaterial.metalness = 0.78;
        paintMaterial.roughness = 0.16;
        paintMaterial.clearcoat = 1.0;
        paintMaterial.clearcoatRoughness = 0.035;
      }
      paintMaterial.needsUpdate = true;
    }

    if (typeof opts.windowTint === 'number') {
      glassMat.opacity = Math.max(0.25, Math.min(0.95, opts.windowTint));
    }

    if (opts.underglowHex !== undefined) {
      if (opts.underglowHex) {
        const c = new THREE.Color(opts.underglowHex);
        underglowMat.color.copy(c);
        underglowMat.opacity = 0.42;
        underglowLight.color.copy(c);
        underglowLight.intensity = 6.5;
      } else {
        underglowMat.opacity = 0;
        underglowLight.intensity = 0;
      }
    }
  };

  let explodedFactor = 0;
  let lastDesign: CarDesign = initialDesign;

  const setExploded = (factor: number) => {
    explodedFactor = Math.max(0, Math.min(1, factor));
    updateFromDesign(lastDesign);
  };

  const setCutaway = (enabled: boolean) => {
    paintMaterial.opacity = enabled ? 0.18 : 1.0;
    paintMaterial.depthWrite = !enabled;
    glassMat.opacity = enabled ? 0.2 : 0.82;
    chassisGroup.visible = true;
  };

  const updateFromDesign = (d: CarDesign) => {
    lastDesign = d;
    const bodyStyle: VehicleBodyStyle = d.bodyStyle ?? 'race';
    const rimStyle: RimStyle = d.rimStyle ?? 'forged';
    const spoilerStyle: SpoilerStyle = d.spoilerStyle ?? (bodyStyle === 'suv' ? 'lip' : 'swan-neck');
    const exhaustStyle: ExhaustStyle = d.exhaustStyle ?? 'dual';
    const headlightTint: HeadlightTint = d.headlightTint ?? 'xenon';
    const interiorTrim: InteriorTrim = d.interiorTrim ?? 'carbon';
    const brakeScale = 0.78 + ((d.brakeLevel ?? 3) - 1) * 0.095;
    const rideOffset = d.rideHeightOffset ?? 0;

    paintMaterial.color.set(d.paintHex);
    if (d.paintFinish) {
      setVisualOptions({ paintFinish: d.paintFinish });
    }

    const isLime = d.paintHex.toLowerCase() === '#d9f900';
    accentTrimMat.color.set(isLime ? 0x0052d4 : 0xef233c);
    caliperMat.color.set((d.brakeLevel ?? 3) >= 4 ? 0xf59e0b : isLime ? 0x0052d4 : 0xef233c);

    // Headlight tint
    const hlColor =
      headlightTint === 'laser-blue'
        ? 0x38bdf8
        : headlightTint === 'amber'
        ? 0xf59e0b
        : headlightTint === 'violet'
        ? 0xa855f7
        : 0xe0f2fe;
    headlightLedMat.emissive.setHex(hlColor);

    // Interior trim
    const trimHex =
      interiorTrim === 'crimson'
        ? 0x991b1b
        : interiorTrim === 'cobalt'
        ? 0x1d4ed8
        : interiorTrim === 'tan'
        ? 0xb45309
        : 0x1e2532;
    interiorTrimMat.color.setHex(trimHex);

    // Activate selected body class
    bodyGroups.forEach((grp, key) => {
      grp.visible = key === bodyStyle;
    });

    // Activate selected spoiler & exhaust variants
    swanNeckGroup.visible = spoilerStyle === 'swan-neck';
    gtDualGroup.visible = spoilerStyle === 'gt-dual';
    lipGroup.visible = spoilerStyle === 'lip';
    exhaustDualGroup.visible = exhaustStyle === 'dual';
    exhaustQuadGroup.visible = exhaustStyle === 'quad';
    exhaustSideGroup.visible = exhaustStyle === 'side';

    // Activate selected rim variant
    for (const set of rimSets) {
      set.forged.visible = rimStyle === 'forged';
      set.star.visible = rimStyle === 'star';
      set.aero.visible = rimStyle === 'aero';
    }

    for (const cal of caliperMeshes) {
      cal.scale.setScalar(brakeScale);
    }
    for (const disc of discMeshes) {
      disc.scale.set(1, brakeScale, brakeScale);
    }

    const baseW = bodyStyle === 'suv' ? 2.08 : 1.98;
    const baseH = bodyStyle === 'suv' ? 1.44 : 1.14;
    const baseL = bodyStyle === 'suv' ? 4.86 : 4.52;

    const scaleX = d.bodyWidth / baseW;
    const scaleY = d.bodyHeight / baseH;
    const scaleZ = d.bodyLength / baseL;
    const r = d.wheelRadius;

    const rideHeight =
      (bodyStyle === 'suv' ? Math.max(0.1, r * 0.42) : Math.max(0.045, r * 0.28)) +
      rideOffset;
    bodyScaleGroup.scale.set(scaleX, scaleY, scaleZ);
    bodyScaleGroup.position.set(0, rideHeight, 0);

    // Exploded assembly view separates body shell upward, spoiler rearward, and wheels outward
    bodyVariantsGroup.position.y = explodedFactor * 0.62;
    spoilerVariantsGroup.position.set(0, explodedFactor * 0.48, explodedFactor * 0.55);
    exhaustDualGroup.position.z = explodedFactor * 0.45;
    exhaustQuadGroup.position.z = explodedFactor * 0.45;

    spoilerFlap.rotation.x = -(d.spoilerAngle * Math.PI) / 180;

    const spec = createProfileSpec(bodyStyle);
    const wheelXs = [-spec.flankX - 0.12, spec.flankX + 0.12, -spec.flankX - 0.15, spec.flankX + 0.15];
    const wheelZs = [spec.archFrontX, spec.archFrontX, spec.archRearX, spec.archRearX];

    wheelConfigs.forEach((cfg, idx) => {
      const mount = wheelMountNodes[idx];
      const latSign = cfg.x < 0 ? -1 : 1;
      mount.position.set(wheelXs[idx] * scaleX + latSign * explodedFactor * 0.45, r, wheelZs[idx] * scaleZ);
      mount.scale.set(1, r, r);
    });

    shadowPlane.scale.set(scaleX * 1.06, scaleZ * 1.08, 1);
  };

  updateFromDesign(initialDesign);

  const setWheelRotation = (angleRad: number, steerRad = 0) => {
    for (const w of wheels) {
      w.rotation.x = -angleRad;
    }
    for (const p of wheelPivots) {
      p.rotation.y = steerRad;
    }
    steerWheel.rotation.z = steerRad * 2.2;
  };

  const setBraking = (intensity: number) => {
    const clamped = Math.max(0, Math.min(1, intensity));
    taillightMat.emissiveIntensity = 3.0 + clamped * 6.5;
  };

  const setSuspension = (pitchRad: number, rollRad: number, heaveM = 0) => {
    suspensionGroup.rotation.x = pitchRad;
    suspensionGroup.rotation.z = rollRad;
    suspensionGroup.position.y = heaveM;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    bodyScaleGroup,
    wheels,
    wheelPivots,
    spoilerFlap,
    paintMaterial,
    shadowPlane,
    setCutaway,
    setExploded,
    updateFromDesign,
    setWheelRotation,
    setBraking,
    setSuspension,
    setVisualOptions,
    dispose,
  };
}
