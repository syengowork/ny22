import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import type { GarmentItem } from '@/data/garments';
import { attachClothShader, type ClothUniforms } from '@/lib/gl/cloth-shader';

export interface LoadedGarmentAsset {
  root: THREE.Group;
  hook: THREE.Object3D | null;
  clothUniforms: ClothUniforms[];
  mass: number;
  clothStiffness: number;
}

let gltfLoader: GLTFLoader | null = null;
let dracoLoader: DRACOLoader | null = null;
let loaderRefCount = 0;

export function acquireModelLoader(): GLTFLoader {
  loaderRefCount++;
  if (gltfLoader) return gltfLoader;
  gltfLoader = new GLTFLoader();
  dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  gltfLoader.setDRACOLoader(dracoLoader);
  return gltfLoader;
}

export function releaseModelLoader(): void {
  loaderRefCount = Math.max(0, loaderRefCount - 1);
  if (loaderRefCount > 0) return;
  if (dracoLoader) {
    dracoLoader.dispose();
    dracoLoader = null;
  }
  gltfLoader = null;
}

function getLoader(): GLTFLoader {
  if (!gltfLoader) {
    gltfLoader = new GLTFLoader();
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    gltfLoader.setDRACOLoader(dracoLoader);
  }
  return gltfLoader;
}

function buildClothWeightFallback(geo: THREE.BufferGeometry, topY = -0.14, bottomY = -0.82): void {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  const span = Math.max(0.05, topY - bottomY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (topY - y) / span));
    const hang = t * t * (3 - 2 * t);
    const edge = Math.max(0, Math.min(1, Math.abs(x) / 0.34));
    const isSleeve = Math.abs(x) > 0.27 ? 1 : 0;
    arr[i * 3] = hang;
    arr[i * 3 + 1] = edge;
    arr[i * 3 + 2] = isSleeve;
  }
  geo.setAttribute('aClothWeight', new THREE.BufferAttribute(arr, 3));
}

function isClothMeshName(name: string): boolean {
  const n = name.toLowerCase();
  if (n.includes('hanger') || n.includes('hook') || n.includes('tag') || n.includes('zipper')) {
    return false;
  }
  return true;
}

function prepareGarmentScene(
  rawScene: THREE.Group,
  item: GarmentItem,
  phase: number
): LoadedGarmentAsset {
  const wrapper = new THREE.Group();
  wrapper.add(rawScene);
  wrapper.updateMatrixWorld(true);

  let pivotObj: THREE.Object3D | null = null;
  let hookObj: THREE.Object3D | null = null;
  let mass = item.mass;
  let clothStiffness = item.clothStiffness;

  rawScene.traverse((obj) => {
    if (obj.name === 'Anchor_HookPivot') pivotObj = obj;
    if (obj.name === 'HangerHook') hookObj = obj;
    if (obj.userData && typeof obj.userData.physics_mass === 'number') {
      mass = obj.userData.physics_mass;
    }
    if (obj.userData && typeof obj.userData.cloth_stiffness === 'number') {
      clothStiffness = obj.userData.cloth_stiffness;
    }
  });

  if (pivotObj) {
    const pWorld = new THREE.Vector3();
    (pivotObj as THREE.Object3D).getWorldPosition(pWorld);
    rawScene.position.sub(pWorld);
    wrapper.updateMatrixWorld(true);
  }

  const clothUniforms: ClothUniforms[] = [];

  rawScene.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const cloth = isClothMeshName(mesh.name);
    const geo = mesh.geometry;

    if (cloth) {
      const colorAttr = geo.getAttribute('color');
      if (colorAttr && colorAttr.itemSize >= 3) {
        geo.setAttribute('aClothWeight', colorAttr);
        geo.deleteAttribute('color');
      } else {
        console.warn(`[models.ts] Missing COLOR_0 cloth weights on ${item.id}/${mesh.name}; using fallback.`);
        buildClothWeightFallback(geo);
      }
    } else if (!geo.attributes.aClothWeight) {
      const zeros = new Float32Array(geo.attributes.position.count * 3);
      geo.setAttribute('aClothWeight', new THREE.BufferAttribute(zeros, 3));
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if (!m) return;
      const std = m as THREE.MeshPhysicalMaterial;
      if ('vertexColors' in std) std.vertexColors = false;
      if ('aoMapIntensity' in std) std.aoMapIntensity = 0.92;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap'] as const) {
        const tex = std[k];
        if (tex && typeof tex.anisotropy === 'number') {
          tex.anisotropy = Math.max(tex.anisotropy, 8);
        }
      }
      if (cloth && ('isMeshStandardMaterial' in std || 'isMeshPhysicalMaterial' in std)) {
        std.side = THREE.DoubleSide;
        std.shadowSide = THREE.FrontSide;
        std.envMapIntensity = 0.65;
        if (std.normalMap && std.normalScale) {
          std.normalScale.set(1.05, 1.05);
        }
        clothUniforms.push(attachClothShader(std, clothStiffness, phase, mass));
      } else {
        std.envMapIntensity = 1.25;
      }
      std.needsUpdate = true;
    });
  });

  return {
    root: wrapper,
    hook: hookObj,
    clothUniforms,
    mass,
    clothStiffness,
  };
}

export function buildFallbackRack(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xb4b6ba, roughness: 0.28, metalness: 0.92 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.45, metalness: 0.82 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 4.5, 36), steel);
  pole.rotation.z = Math.PI * 0.5;
  pole.castShadow = true;
  pole.receiveShadow = true;
  g.add(pole);

  for (const s of [-1, 1]) {
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.065, 24), iron);
    clamp.rotation.z = Math.PI * 0.5;
    clamp.position.set(s * 1.92, 0, 0);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 1.45, 16), iron);
    rod.position.set(s * 1.92, 0.725, 0);
    g.add(clamp, rod);
  }
  return g;
}

function buildFallbackGarment(item: GarmentItem, phase: number): LoadedGarmentAsset {
  const root = new THREE.Group();

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdcdde0, roughness: 0.12, metalness: 0.96 });
  const hangerMat = new THREE.MeshStandardMaterial({ color: 0x121215, roughness: 0.6, metalness: 0.08 });
  const fabricMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(item.fallbackColor),
    roughness: 0.88,
    metalness: 0,
    sheen: 0.28,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(item.fallbackColor).lerp(new THREE.Color('#ffffff'), 0.25),
    side: THREE.DoubleSide,
    shadowSide: THREE.FrontSide,
  });

  const clothUniforms = [attachClothShader(fabricMat, item.clothStiffness, phase, item.mass)];

  const hookGroup = new THREE.Group();
  hookGroup.name = 'HangerHook';
  const hookArc = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0036, 10, 20, Math.PI * 1.25), chromeMat);
  hookArc.rotation.y = Math.PI * 0.5;
  hookArc.rotation.x = -0.2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.085, 10), chromeMat);
  stem.position.y = -0.055;
  hookGroup.add(hookArc, stem);
  root.add(hookGroup);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.44, 16), hangerMat);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.y = -0.145;
  root.add(bar);

  const len = item.silhouette === 'jacket' ? 0.76 : item.silhouette === 'hoodie' ? 0.75 : 0.72;
  const width = item.frontWidth * 0.62;
  const depth = item.silhouette === 'tee' ? 0.085 : 0.14;

  const torsoGeo = new THREE.BoxGeometry(width, len, depth, 14, 18, 6);
  torsoGeo.translate(0, -0.135 - len * 0.5, 0);
  const pos = torsoGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (-0.135 - y) / len));
    const flute = Math.sin(x * 26 + phase) * 0.009 * t * t;
    pos.setXYZ(i, x * (1 + t * 0.02), y, z * (0.78 + t * 0.25) + flute);
  }
  torsoGeo.computeVertexNormals();
  buildClothWeightFallback(torsoGeo, -0.14, -0.135 - len);
  const torso = new THREE.Mesh(torsoGeo, fabricMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  root.add(torso);

  const slvLen = item.silhouette === 'tee' ? 0.24 : 0.54;
  for (const s of [-1, 1]) {
    const slvGeo = new THREE.CylinderGeometry(0.062, 0.056, slvLen, 14, 10);
    slvGeo.rotateZ(s * 0.52);
    slvGeo.translate(s * (width * 0.5 + 0.058), -0.18 - slvLen * 0.44, 0);
    buildClothWeightFallback(slvGeo, -0.16, -0.135 - len);
    const slv = new THREE.Mesh(slvGeo, fabricMat);
    slv.castShadow = true;
    slv.receiveShadow = true;
    root.add(slv);
  }

  if (item.silhouette === 'hoodie') {
    const hoodGeo = new THREE.SphereGeometry(0.115, 18, 12);
    hoodGeo.scale(1.15, 0.9, 0.95);
    hoodGeo.translate(0, -0.11, -0.055);
    buildClothWeightFallback(hoodGeo, -0.04, -0.35);
    const hood = new THREE.Mesh(hoodGeo, fabricMat);
    hood.castShadow = true;
    root.add(hood);
  }

  const printGeo = new THREE.PlaneGeometry(width * 0.44, 0.14, 6, 4);
  printGeo.translate(0, -0.34, depth * 0.56);
  buildClothWeightFallback(printGeo, -0.14, -0.135 - len);
  const printMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(item.fallbackAccent),
    roughness: 0.65,
  });
  clothUniforms.push(attachClothShader(printMat, item.clothStiffness, phase, item.mass));
  const printMesh = new THREE.Mesh(printGeo, printMat);
  root.add(printMesh);

  return {
    root,
    hook: hookGroup,
    clothUniforms,
    mass: item.mass,
    clothStiffness: item.clothStiffness,
  };
}

export async function loadRackModel(): Promise<THREE.Group> {
  try {
    const gltf = await getLoader().loadAsync('/models/rack.glb');
    const g = gltf.scene;
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return g;
  } catch {
    return buildFallbackRack();
  }
}

export async function loadGarmentModel(item: GarmentItem, index: number): Promise<LoadedGarmentAsset> {
  const phase = index * 1.37 + 0.5;
  if (item.hasModel === false) {
    return buildFallbackGarment(item, phase);
  }
  try {
    const gltf = await getLoader().loadAsync(item.modelUrl);
    return prepareGarmentScene(gltf.scene, item, phase);
  } catch (err) {
    console.warn(`[models.ts] Failed to load ${item.modelUrl}, falling back:`, err);
    return buildFallbackGarment(item, phase);
  }
}