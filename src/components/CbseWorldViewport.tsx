import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SimVisualKind, WorldId } from '../math/cbseCurriculum';

interface CbseWorldViewportProps {
  world: WorldId;
  visualKind: SimVisualKind;
  paramA: number;
  paramB: number;
  accentHex: string;
}

export const CbseWorldViewport: React.FC<CbseWorldViewportProps> = ({
  world,
  visualKind,
  paramA,
  paramB,
  accentHex,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ world, visualKind, paramA, paramB, accentHex });
  stateRef.current = { world, visualKind, paramA, paramB, accentHex };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    const glCtx = renderer.getContext();
    const dbg = glCtx.getExtension('WEBGL_debug_renderer_info');
    const glRendererName = dbg ? String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe/i.test(glRendererName);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050d1e);
    scene.fog = new THREE.FogExp2(0x050d1e, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(6.2, 4.4, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.2;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.49;

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.9);
    dirLight.position.set(6, 10, 6);
    scene.add(dirLight);
    scene.add(new THREE.HemisphereLight(0x60a5fa, 0x0b1730, 0.7));

    const grid = new THREE.GridHelper(20, 20, 0x2563eb, 0x102749);
    grid.position.y = -0.02;
    scene.add(grid);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const tm = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const accentMat = tm(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.7, emissive: 0x0c4a6e, emissiveIntensity: 0.45 })
    );
    const steelMat = tm(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 }));
    const darkMat = tm(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.3 }));
    const orangeMat = tm(
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3, metalness: 0.5, emissive: 0x7c2d12, emissiveIntensity: 0.35 })
    );
    const purpleMat = tm(
      new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.25, metalness: 0.65, emissive: 0x4c1d95, emissiveIntensity: 0.4 })
    );

    // 1. Smart City World Group (bridge + tower + skyline backdrop)
    const cityGroup = new THREE.Group();
    const deck = new THREE.Mesh(tg(new THREE.BoxGeometry(7.2, 0.22, 2.2)), darkMat);
    deck.position.y = 0.6;
    cityGroup.add(deck);
    const towerPillarL = new THREE.Mesh(tg(new THREE.BoxGeometry(0.42, 3.2, 0.42)), steelMat);
    towerPillarL.position.set(-2.3, 1.6, 0);
    const towerPillarR = new THREE.Mesh(tg(new THREE.BoxGeometry(0.42, 3.2, 0.42)), steelMat);
    towerPillarR.position.set(2.3, 1.6, 0);
    cityGroup.add(towerPillarL, towerPillarR);
    const dynamicSpanBeam = new THREE.Mesh(tg(new THREE.BoxGeometry(4.6, 0.14, 0.14)), accentMat);
    dynamicSpanBeam.position.set(0, 1.7, 0);
    const measureTower = new THREE.Mesh(tg(new THREE.BoxGeometry(1.1, 1, 1.1)), accentMat);
    measureTower.position.set(0, 0.5, 0);
    cityGroup.add(dynamicSpanBeam, measureTower);
    for (let i = -3; i <= 3; i += 2) {
      const b = new THREE.Mesh(tg(new THREE.BoxGeometry(0.85, 1.8 + (Math.abs(i) % 3) * 0.7, 0.85)), darkMat);
      b.position.set(i * 1.15, (1.8 + (Math.abs(i) % 3) * 0.7) / 2, -2.7);
      cityGroup.add(b);
    }
    scene.add(cityGroup);

    // 2. Automotive World Group (wheel + rotor + dynamic tangent bar + ramp)
    const autoGroup = new THREE.Group();
    const tireMesh = new THREE.Mesh(tg(new THREE.CylinderGeometry(1.3, 1.3, 0.55, 32)), darkMat);
    tireMesh.rotation.z = Math.PI / 2;
    tireMesh.position.set(-0.6, 1.45, 0);
    const rimMesh = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.82, 0.82, 0.58, 16)), steelMat);
    rimMesh.rotation.z = Math.PI / 2;
    rimMesh.position.copy(tireMesh.position);
    const rotorDisk = new THREE.Mesh(tg(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 28)), orangeMat);
    rotorDisk.rotation.z = Math.PI / 2;
    rotorDisk.position.set(-0.24, 1.45, 0);
    const tangentBeam = new THREE.Mesh(tg(new THREE.BoxGeometry(0.14, 0.14, 3.2)), accentMat);
    tangentBeam.position.set(-0.24, 2.75, 0.8);
    const trackRamp = new THREE.Mesh(tg(new THREE.BoxGeometry(4.2, 0.16, 1.4)), purpleMat);
    trackRamp.position.set(1.5, 0.65, 0);
    autoGroup.add(tireMesh, rimMesh, rotorDisk, tangentBeam, trackRamp);
    scene.add(autoGroup);

    // 3. Engineering World Group (robot arm + meshed gear + harmonic wave bars)
    const engGroup = new THREE.Group();
    const armBase = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.85, 1.05, 0.4, 24)), steelMat);
    armBase.position.y = 0.2;
    const armShoulder = new THREE.Group();
    armShoulder.position.y = 0.4;
    const lowerLink = new THREE.Mesh(tg(new THREE.BoxGeometry(0.32, 2.1, 0.32)), accentMat);
    lowerLink.position.y = 1.05;
    const armElbow = new THREE.Group();
    armElbow.position.y = 2.05;
    const upperLink = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 1.8, 0.24)), orangeMat);
    upperLink.position.y = 0.9;
    armElbow.add(upperLink);
    armShoulder.add(lowerLink, armElbow);
    const gearWheel = new THREE.Mesh(tg(new THREE.TorusGeometry(0.95, 0.18, 12, 24)), purpleMat);
    gearWheel.position.set(-2.1, 1.35, 0);
    const waveBars: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const bar = new THREE.Mesh(tg(new THREE.BoxGeometry(0.28, 1, 0.28)), accentMat);
      bar.position.set(-2.4 + i * 0.6, 0.5, 1.7);
      waveBars.push(bar);
      engGroup.add(bar);
    }
    engGroup.add(armBase, armShoulder, gearWheel);
    scene.add(engGroup);

    // 4. Business World Group (3D financial bar pillars + mall tower)
    const bizGroup = new THREE.Group();
    const bizBars: THREE.Mesh[] = [];
    const barMats = [accentMat, orangeMat, purpleMat, steelMat];
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(tg(new THREE.BoxGeometry(0.75, 1, 0.75)), barMats[i % barMats.length]);
      b.position.set(-2.2 + i * 1.1, 0.5, 0);
      bizBars.push(b);
      bizGroup.add(b);
    }
    const mallBase = new THREE.Mesh(tg(new THREE.BoxGeometry(6.4, 0.2, 3.2)), darkMat);
    mallBase.position.y = 0.1;
    bizGroup.add(mallBase);
    scene.add(bizGroup);

    // 5. Space World Group (central planet, orbital ring, orbiting satellite, capsule tank, starfield)
    const spaceGroup = new THREE.Group();
    const planet = new THREE.Mesh(tg(new THREE.SphereGeometry(1.05, 28, 28)), accentMat);
    planet.position.y = 1.65;
    const orbitRing = new THREE.Mesh(tg(new THREE.TorusGeometry(2.6, 0.045, 10, 64)), purpleMat);
    orbitRing.rotation.x = Math.PI / 2;
    orbitRing.position.y = 1.65;
    const satMesh = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.28, 0)), orangeMat);
    const rocketCone = new THREE.Mesh(tg(new THREE.ConeGeometry(0.85, 2.2, 24)), steelMat);
    rocketCone.position.set(-2.4, 1.3, 0);
    const starPts = new Float32Array(180);
    for (let i = 0; i < 60; i++) {
      starPts[i * 3] = (Math.random() - 0.5) * 24;
      starPts[i * 3 + 1] = Math.random() * 10 + 0.5;
      starPts[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const starGeo = tg(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPts, 3));
    const stars = new THREE.Points(starGeo, tm(new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.1 })));
    spaceGroup.add(planet, orbitRing, satMesh, rocketCone, stars);
    scene.add(spaceGroup);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let simTime = 0;
    let lastTs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl2 = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) return;
            const st = gl2.clientWaitSync(sync, 0, 0);
            if (st === gl2.UNSIGNALED) {
              frameId = window.setTimeout(poll, 8);
            } else {
              gl2.deleteSync(sync);
              frameId = window.setTimeout(cb, 85);
            }
          };
          frameId = window.setTimeout(poll, 8);
          return;
        }
      }
      frameId = window.setTimeout(cb, 90);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;
      simTime += dt;

      const { world: curWorld, visualKind: vk, paramA: a, paramB: b, accentHex: hex } = stateRef.current;
      accentMat.color.set(hex);

      cityGroup.visible = curWorld === 'city';
      autoGroup.visible = curWorld === 'automotive';
      engGroup.visible = curWorld === 'engineering';
      bizGroup.visible = curWorld === 'business';
      spaceGroup.visible = curWorld === 'space';

      const normA = Math.max(0.25, Math.min(2.6, Math.abs(a) / Math.max(1, Math.abs(a) > 15 ? 25 : 4)));
      const normB = Math.max(0.25, Math.min(2.6, Math.abs(b) / Math.max(1, Math.abs(b) > 15 ? 25 : 5)));

      if (curWorld === 'city') {
        measureTower.visible = vk === 'tower';
        deck.visible = vk !== 'tower';
        towerPillarL.visible = vk !== 'tower';
        towerPillarR.visible = vk !== 'tower';
        dynamicSpanBeam.visible = vk !== 'tower';
        if (vk === 'tower') {
          const h = 1.2 + normB * 1.4;
          measureTower.scale.set(0.8 + normA * 0.4, h, 0.8 + normA * 0.4);
          measureTower.position.y = h / 2;
        } else {
          dynamicSpanBeam.rotation.z = Math.sin(simTime * 0.8) * 0.04 + (normB - 1) * 0.28;
          dynamicSpanBeam.scale.x = 0.7 + normA * 0.35;
        }
      } else if (curWorld === 'automotive') {
        tireMesh.rotation.x += dt * (1.2 + normA * 0.8);
        rimMesh.rotation.x = tireMesh.rotation.x;
        rotorDisk.rotation.x = tireMesh.rotation.x;
        const sc = 0.65 + normA * 0.35;
        tireMesh.scale.set(1, sc, sc);
        rimMesh.scale.set(1, sc, sc);
        trackRamp.rotation.z = (normB - 0.8) * 0.35;
      } else if (curWorld === 'engineering') {
        armShoulder.rotation.z = Math.sin(simTime * 0.9) * 0.25 + (normA - 1) * 0.45;
        armElbow.rotation.z = Math.cos(simTime * 1.1) * 0.3 - (normB - 1) * 0.5;
        gearWheel.rotation.z -= dt * (0.9 + normA * 0.6);
        waveBars.forEach((bar, idx) => {
          const h = Math.max(0.25, 1.1 + Math.sin(simTime * (1.5 + normB) + idx * 0.65) * 0.7 * normA);
          bar.scale.y = h;
          bar.position.y = h / 2;
        });
      } else if (curWorld === 'business') {
        bizBars.forEach((bar, idx) => {
          const target = 0.6 + ((idx % 2 === 0 ? normA : normB) * (1.1 + idx * 0.22));
          const cur = bar.scale.y;
          const next = cur + (target - cur) * Math.min(1, dt * 6);
          bar.scale.y = next;
          bar.position.y = next / 2 + 0.2;
        });
      } else if (curWorld === 'space') {
        planet.rotation.y += dt * 0.35;
        const rx = 1.9 + normA * 0.6;
        const rz = 1.4 + normB * 0.5;
        orbitRing.scale.set(rx / 2.6, rz / 2.6, 1);
        const angle = simTime * 1.15;
        satMesh.position.set(Math.cos(angle) * rx, 1.65, Math.sin(angle) * rz);
        satMesh.rotation.y += dt * 1.5;
        rocketCone.visible = vk === 'tank';
        if (vk === 'tank') {
          rocketCone.scale.set(0.7 + normA * 0.4, 0.7 + normB * 0.5, 0.7 + normA * 0.4);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full" />;
};
