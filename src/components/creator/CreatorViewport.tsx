import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeMeshSignedVolumeAndArea, snapValue } from '../../math/cadMath';
import {
  CadCameraMode,
  CadCameraPreset,
  CadObject,
  CadShapeKind,
  CadTransformMode,
} from '../../math/cadTypes';
import { buildCadGeometry, createCadMaterial, serializeBufferGeometry } from '../../three/cadGeometries';

export interface CreatorViewportProps {
  objects: CadObject[];
  selectedIds: string[];
  transformMode: CadTransformMode;
  cameraMode: CadCameraMode;
  cameraSignal: { preset: CadCameraPreset; seq: number };
  snapStep: number;
  showWireframe: boolean;
  vertexEditMode: boolean;
  selectedVertexIndex: number | null;
  onSelectIds: (ids: string[]) => void;
  onSelectVertex: (index: number | null, coords: [number, number, number] | null) => void;
  onTransformCommit: (
    id: string,
    patch: Partial<Pick<CadObject, 'position' | 'rotation' | 'scale'>>
  ) => void;
  onDropCatalogShape: (kind: CadShapeKind, worldPos: [number, number, number]) => void;
  onUpdateMeshStats: (statsById: Record<string, { volume: number; surfaceArea: number; triangleCount: number }>) => void;
  onNudgeSelectedVertex?: (dx: number, dy: number, dz: number) => void;
}

export const CreatorViewport: React.FC<CreatorViewportProps> = ({
  objects,
  selectedIds,
  transformMode,
  cameraMode,
  cameraSignal,
  snapStep,
  showWireframe,
  vertexEditMode,
  selectedVertexIndex,
  onSelectIds,
  onSelectVertex,
  onTransformCommit,
  onDropCatalogShape,
  onUpdateMeshStats,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Refs to keep Three.js instance stable across React re-renders
  const objectsRef = useRef(objects);
  objectsRef.current = objects;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const transformModeRef = useRef(transformMode);
  transformModeRef.current = transformMode;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const snapStepRef = useRef(snapStep);
  snapStepRef.current = snapStep;
  const showWireframeRef = useRef(showWireframe);
  showWireframeRef.current = showWireframe;
  const vertexEditRef = useRef(vertexEditMode);
  vertexEditRef.current = vertexEditMode;
  const selectedVertexRef = useRef(selectedVertexIndex);
  selectedVertexRef.current = selectedVertexIndex;

  const callbacksRef = useRef({
    onSelectIds,
    onSelectVertex,
    onTransformCommit,
    onDropCatalogShape,
    onUpdateMeshStats,
  });
  callbacksRef.current = {
    onSelectIds,
    onSelectVertex,
    onTransformCommit,
    onDropCatalogShape,
    onUpdateMeshStats,
  };

  const apiRef = useRef<{
    syncScene: () => void;
    syncCameraMode: (mode: CadCameraMode) => void;
    applyCameraPreset: (preset: CadCameraPreset) => void;
    syncTransformAttachment: () => void;
    requestRender: () => void;
    dropShapeAtClientPoint: (kind: CadShapeKind, clientX: number, clientY: number) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b162a);
    scene.fog = new THREE.Fog(0x0b162a, 45, 130);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const perspCamera = new THREE.PerspectiveCamera(44, width / height, 0.1, 400);
    perspCamera.position.set(11, 8.5, 12.5);

    const frustum = 14;
    const aspect = width / height;
    const orthoCamera = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.1,
      400
    );
    orthoCamera.position.copy(perspCamera.position);

    let activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera =
      cameraModeRef.current === 'orthographic' ? orthoCamera : perspCamera;

    // Studio 3-point lighting
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    keyLight.position.set(14, 22, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 22;
    keyLight.shadow.camera.bottom = -22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Workplane slab + infinite-style metric grid + XYZ axes
    const workplaneMat = new THREE.MeshStandardMaterial({
      color: 0x0f213d,
      roughness: 0.92,
      metalness: 0.05,
    });
    const workplane = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), workplaneMat);
    workplane.rotation.x = -Math.PI / 2;
    workplane.position.y = -0.02;
    workplane.receiveShadow = true;
    scene.add(workplane);

    const majorGrid = new THREE.GridHelper(60, 60, 0x38bdf8, 0x1e3a5f);
    majorGrid.position.y = 0.002;
    scene.add(majorGrid);

    const minorGrid = new THREE.GridHelper(24, 48, 0x1d4ed8, 0x152c4a);
    minorGrid.position.y = 0.004;
    scene.add(minorGrid);

    const axesHelper = new THREE.AxesHelper(6);
    axesHelper.position.y = 0.015;
    scene.add(axesHelper);

    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);

    const selectionHelperGroup = new THREE.Group();
    scene.add(selectionHelperGroup);

    const vertexOverlayGroup = new THREE.Group();
    scene.add(vertexOverlayGroup);

    // Controls
    const orbit = new OrbitControls(activeCamera, renderer.domElement);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 2;
    orbit.maxDistance = 90;
    orbit.maxPolarAngle = Math.PI * 0.495;
    orbit.target.set(0, 1, 0);

    const transformControls = new TransformControls(activeCamera, renderer.domElement);
    transformControls.setSize(1.1);
    const gizmoHelper = transformControls.getHelper();
    gizmoHelper.traverse((child) => {
      child.renderOrder = 999;
      if ('material' in child && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          m.depthTest = false;
          m.depthWrite = false;
        });
      }
    });
    scene.add(gizmoHelper);

    // Coalesced on-demand renderer + software WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        orbit.update();
        renderer.render(scene, activeCamera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    orbit.addEventListener('change', requestRender);

    transformControls.addEventListener('dragging-changed', (e) => {
      orbit.enabled = !e.value;
      if (!e.value) {
        const attached = transformControls.object as THREE.Mesh | undefined;
        if (attached && attached.userData.cadId) {
          const step = snapStepRef.current;
          const pos: [number, number, number] = [
            snapValue(attached.position.x, step),
            snapValue(attached.position.y, step),
            snapValue(attached.position.z, step),
          ];
          attached.position.set(pos[0], pos[1], pos[2]);
          const rot: [number, number, number] = [
            Number(THREE.MathUtils.radToDeg(attached.rotation.x).toFixed(1)),
            Number(THREE.MathUtils.radToDeg(attached.rotation.y).toFixed(1)),
            Number(THREE.MathUtils.radToDeg(attached.rotation.z).toFixed(1)),
          ];
          const scl: [number, number, number] = [
            Number(Math.max(0.1, attached.scale.x).toFixed(3)),
            Number(Math.max(0.1, attached.scale.y).toFixed(3)),
            Number(Math.max(0.1, attached.scale.z).toFixed(3)),
          ];
          callbacksRef.current.onTransformCommit(attached.userData.cadId, {
            position: pos,
            rotation: rot,
            scale: scl,
          });
        }
      }
      requestRender();
    });

    transformControls.addEventListener('objectChange', () => {
      const attached = transformControls.object as THREE.Mesh | undefined;
      if (attached && snapStepRef.current > 0 && transformModeRef.current === 'translate') {
        const step = snapStepRef.current;
        attached.position.set(
          snapValue(attached.position.x, step),
          snapValue(attached.position.y, step),
          snapValue(attached.position.z, step)
        );
      }
      requestRender();
    });

    const meshById = new Map<string, THREE.Mesh>();
    const signatureById = new Map<string, string>();

    const rebuildSelectionHelpers = () => {
      while (selectionHelperGroup.children.length > 0) {
        const ch = selectionHelperGroup.children[0];
        selectionHelperGroup.remove(ch);
        if (ch instanceof THREE.Box3Helper || ch instanceof THREE.BoxHelper) ch.dispose();
      }
      while (vertexOverlayGroup.children.length > 0) {
        const ch = vertexOverlayGroup.children[0];
        vertexOverlayGroup.remove(ch);
        if (ch instanceof THREE.Points || ch instanceof THREE.Mesh) {
          ch.geometry.dispose();
          if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
          else ch.material.dispose();
        }
      }

      for (const id of selectedIdsRef.current) {
        const mesh = meshById.get(id);
        if (!mesh || !mesh.visible) continue;
        const box3 = new THREE.Box3().setFromObject(mesh).expandByScalar(0.035);
        const box = new THREE.Box3Helper(box3, 0xfacc15);
        selectionHelperGroup.add(box);
      }

      // Vertex Edit highlight cloud on primary selected object
      if (vertexEditRef.current && selectedIdsRef.current.length === 1) {
        const primary = meshById.get(selectedIdsRef.current[0]);
        if (primary && primary.visible) {
          primary.updateMatrixWorld(true);
          const posAttr = primary.geometry.attributes.position;
          if (posAttr) {
            const ptsGeo = new THREE.BufferGeometry();
            const count = Math.min(posAttr.count, 1200);
            const arr = new Float32Array(count * 3);
            const v = new THREE.Vector3();
            for (let i = 0; i < count; i++) {
              v.fromBufferAttribute(posAttr, i).applyMatrix4(primary.matrixWorld);
              arr[i * 3] = v.x;
              arr[i * 3 + 1] = v.y;
              arr[i * 3 + 2] = v.z;
            }
            ptsGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
            const ptsMat = new THREE.PointsMaterial({ color: 0xfacc15, size: 0.14 });
            vertexOverlayGroup.add(new THREE.Points(ptsGeo, ptsMat));

            if (selectedVertexRef.current !== null && selectedVertexRef.current < posAttr.count) {
              const sv = new THREE.Vector3()
                .fromBufferAttribute(posAttr, selectedVertexRef.current)
                .applyMatrix4(primary.matrixWorld);
              const marker = new THREE.Mesh(
                new THREE.SphereGeometry(0.11, 10, 10),
                new THREE.MeshBasicMaterial({ color: 0xf43f5e })
              );
              marker.position.copy(sv);
              vertexOverlayGroup.add(marker);
            }
          }
        }
      }
    };

    const syncTransformAttachment = () => {
      transformControls.setMode(transformModeRef.current);
      if (snapStepRef.current > 0) {
        transformControls.setTranslationSnap(snapStepRef.current);
        transformControls.setRotationSnap(THREE.MathUtils.degToRad(15));
      } else {
        transformControls.setTranslationSnap(null);
        transformControls.setRotationSnap(null);
      }

      const sel = selectedIdsRef.current;
      if (sel.length === 1 && !vertexEditRef.current) {
        const objData = objectsRef.current.find((o) => o.id === sel[0]);
        const mesh = meshById.get(sel[0]);
        if (mesh && objData && !objData.locked && objData.visible) {
          transformControls.attach(mesh);
        } else {
          transformControls.detach();
        }
      } else {
        transformControls.detach();
      }
      rebuildSelectionHelpers();
      requestRender();
    };

    const syncScene = () => {
      const currentList = objectsRef.current;
      const activeIds = new Set(currentList.map((o) => o.id));
      const statsUpdate: Record<string, { volume: number; surfaceArea: number; triangleCount: number }> = {};

      // Remove deleted objects
      for (const [id, mesh] of meshById.entries()) {
        if (!activeIds.has(id)) {
          if (transformControls.object === mesh) transformControls.detach();
          objectsGroup.remove(mesh);
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
          meshById.delete(id);
          signatureById.delete(id);
        }
      }

      for (const obj of currentList) {
        const geoSig = JSON.stringify({
          kind: obj.kind,
          params: obj.params,
          customLen: obj.customMesh?.positions.length ?? 0,
          customFirst: obj.customMesh?.positions[0] ?? 0,
        });
        const isSel = selectedIdsRef.current.includes(obj.id);
        let mesh = meshById.get(obj.id);

        if (!mesh || signatureById.get(obj.id) !== geoSig) {
          const newGeo = buildCadGeometry(obj);
          const newMat = createCadMaterial(obj, isSoftwareGl, isSel);
          if ('wireframe' in newMat) {
            (newMat as THREE.MeshStandardMaterial).wireframe = showWireframeRef.current;
          }
          if (mesh) {
            mesh.geometry.dispose();
            mesh.geometry = newGeo;
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
            else mesh.material.dispose();
            mesh.material = newMat;
          } else {
            mesh = new THREE.Mesh(newGeo, newMat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.cadId = obj.id;
            objectsGroup.add(mesh);
            meshById.set(obj.id, mesh);
          }
          signatureById.set(obj.id, geoSig);
        } else {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
          const newMat = createCadMaterial(obj, isSoftwareGl, isSel);
          if ('wireframe' in newMat) {
            (newMat as THREE.MeshStandardMaterial).wireframe = showWireframeRef.current;
          }
          mesh.material = newMat;
        }

        mesh.visible = obj.visible;
        mesh.position.set(obj.position[0], obj.position[1], obj.position[2]);
        mesh.rotation.set(
          THREE.MathUtils.degToRad(obj.rotation[0]),
          THREE.MathUtils.degToRad(obj.rotation[1]),
          THREE.MathUtils.degToRad(obj.rotation[2])
        );
        mesh.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);
        mesh.updateMatrixWorld(true);

        const posAttr = mesh.geometry.attributes.position;
        if (posAttr) {
          const computed = computeMeshSignedVolumeAndArea(
            posAttr.array as Float32Array,
            mesh.geometry.index?.array as Uint16Array | Uint32Array | undefined
          );
          statsUpdate[obj.id] = computed;
        }
      }

      callbacksRef.current.onUpdateMeshStats(statsUpdate);
      syncTransformAttachment();
    };

    const syncCameraMode = (mode: CadCameraMode) => {
      const targetCam = mode === 'orthographic' ? orthoCamera : perspCamera;
      if (targetCam === activeCamera) return;
      targetCam.position.copy(activeCamera.position);
      targetCam.quaternion.copy(activeCamera.quaternion);
      activeCamera = targetCam;
      orbit.object = activeCamera;
      transformControls.camera = activeCamera;
      orbit.update();
      requestRender();
    };

    const applyCameraPreset = (preset: CadCameraPreset) => {
      const target = new THREE.Vector3(0, 1, 0);
      if (preset === 'top') activeCamera.position.set(0, 20, 0.01);
      else if (preset === 'front') activeCamera.position.set(0, 3, 18);
      else if (preset === 'right') activeCamera.position.set(18, 3, 0);
      else activeCamera.position.set(11, 8.5, 12.5);
      orbit.target.copy(target);
      orbit.update();
      requestRender();
    };

    // Raycasting for object click & vertex pick
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (transformControls.dragging) return;
      const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      if (moved > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, activeCamera);

      const candidates = Array.from(meshById.values()).filter((m) => m.visible);
      const hits = raycaster.intersectObjects(candidates, false);

      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const hitId = hitMesh.userData.cadId as string | undefined;
        if (!hitId) return;

        if (vertexEditRef.current && selectedIdsRef.current.length === 1 && selectedIdsRef.current[0] === hitId) {
          // Pick closest vertex to ray hit point
          const posAttr = hitMesh.geometry.attributes.position;
          if (posAttr) {
            hitMesh.updateMatrixWorld(true);
            const localHit = hitMesh.worldToLocal(hits[0].point.clone());
            let bestIdx = 0;
            let bestDist = Infinity;
            const v = new THREE.Vector3();
            for (let i = 0; i < posAttr.count; i++) {
              v.fromBufferAttribute(posAttr, i);
              const d2 = v.distanceToSquared(localHit);
              if (d2 < bestDist) {
                bestDist = d2;
                bestIdx = i;
              }
            }
            const picked = new THREE.Vector3().fromBufferAttribute(posAttr, bestIdx);
            callbacksRef.current.onSelectVertex(bestIdx, [
              Number(picked.x.toFixed(3)),
              Number(picked.y.toFixed(3)),
              Number(picked.z.toFixed(3)),
            ]);
          }
          return;
        }

        if (e.shiftKey || e.ctrlKey || e.metaKey) {
          const prev = selectedIdsRef.current;
          const next = prev.includes(hitId) ? prev.filter((id) => id !== hitId) : [...prev, hitId];
          callbacksRef.current.onSelectIds(next);
        } else {
          callbacksRef.current.onSelectIds([hitId]);
        }
      } else if (!e.shiftKey) {
        callbacksRef.current.onSelectIds([]);
        callbacksRef.current.onSelectVertex(null, null);
      }
    };

    const dropShapeAtClientPoint = (kind: CadShapeKind, clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, activeCamera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const out = new THREE.Vector3();
      const hit = raycaster.ray.intersectPlane(plane, out);
      if (hit) {
        const step = snapStepRef.current;
        callbacksRef.current.onDropCatalogShape(kind, [
          snapValue(THREE.MathUtils.clamp(out.x, -18, 18), step),
          0,
          snapValue(THREE.MathUtils.clamp(out.z, -18, 18), step),
        ]);
      } else {
        callbacksRef.current.onDropCatalogShape(kind, [0, 0, 0]);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 540;
      const asp = w / h;
      perspCamera.aspect = asp;
      perspCamera.updateProjectionMatrix();
      orthoCamera.left = (-frustum * asp) / 2;
      orthoCamera.right = (frustum * asp) / 2;
      orthoCamera.top = frustum / 2;
      orthoCamera.bottom = -frustum / 2;
      orthoCamera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    apiRef.current = {
      syncScene,
      syncCameraMode,
      applyCameraPreset,
      syncTransformAttachment,
      requestRender,
      dropShapeAtClientPoint,
    };

    syncScene();
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      orbit.dispose();
      transformControls.dispose();
      meshById.forEach((m) => {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      });
      workplane.geometry.dispose();
      workplaneMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current?.syncScene();
  }, [objects, selectedIds, showWireframe, vertexEditMode, selectedVertexIndex]);

  useEffect(() => {
    apiRef.current?.syncTransformAttachment();
  }, [selectedIds, transformMode, snapStep, vertexEditMode]);

  useEffect(() => {
    apiRef.current?.syncCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    if (cameraSignal.seq > 0) {
      apiRef.current?.applyCameraPreset(cameraSignal.preset);
    }
  }, [cameraSignal]);

  // Expose serialized geometry getter on window-free ref? Not needed, exporters build directly from objects!
  return (
    <div
      ref={mountRef}
      data-testid="creator-3d-viewport"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const kind = e.dataTransfer.getData('application/x-mathverse-shape') as CadShapeKind;
        if (kind && apiRef.current) {
          apiRef.current.dropShapeAtClientPoint(kind, e.clientX, e.clientY);
        }
      }}
      className="relative w-full h-full bg-[#0b162a] overflow-hidden select-none"
    />
  );
};

// Re-export helper so callers can create custom vertex edits cleanly
export { serializeBufferGeometry };
