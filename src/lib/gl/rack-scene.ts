import * as THREE from 'three';
import {
  GARMENTS,
  type GarmentCategoryId,
  type GarmentItem,
} from '@/data/garments';
import {
  loadGarmentModel,
  loadRackModel,
  type LoadedGarmentAsset,
} from '@/lib/gl/models';
import { clamp, createSpring, damp, springStep, type Spring1D } from '@/lib/gl/noise';
import type { StageKit, StageView } from '@/lib/gl/stage';

const MAX_DT = 1 / 20;
const RAIL_Y = 0.60;
const SIDE_REST_YAW = Math.PI * 0.44;
const RAIL_EXIT_X = 3.2;

interface HangerSlot {
  item: GarmentItem;
  asset: LoadedGarmentAsset;
  group: THREE.Group;
  mode: 'hidden' | 'active' | 'exiting';
  posX: Spring1D;
  rotY: Spring1D;
  swayZ: Spring1D;
  swayX: Spring1D;
  prevVelX: number;
  exitDir: number;
}

export interface RackSceneHandle extends StageView {
  setCategory: (category: GarmentCategoryId) => void;
  focusGarment: (id: string | null) => void;
  setEnter: (v: number) => void;
}

export interface RackCallbacks {
  onHoverChange?: (item: GarmentItem | null) => void;
  onSelectChange?: (item: GarmentItem | null) => void;
  onProgress?: (fraction: number) => void;
}

export async function createRackScene(
  kit: StageKit,
  initialCategory: GarmentCategoryId,
  callbacks: RackCallbacks = {}
): Promise<RackSceneHandle> {
  const scene = new THREE.Scene();
  scene.environment = kit.env;
  scene.environmentIntensity = 0.38;

  // Calibrated luxury boutique lighting: rich blacks, sculpted whites, soft shadows
  const key = new THREE.DirectionalLight('#FFF6EC', 2.05);
  key.position.set(2.5, 3.9, 4.3);
  key.castShadow = true;
  key.shadow.camera.left = -2.9;
  key.shadow.camera.right = 2.9;
  key.shadow.camera.top = 2.0;
  key.shadow.camera.bottom = -1.6;
  key.shadow.camera.near = 1.0;
  key.shadow.camera.far = 14;
  key.shadow.mapSize.set(kit.mobile ? 1024 : 2048, kit.mobile ? 1024 : 2048);
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.018;
  key.shadow.radius = 3.0;

  const rim = new THREE.DirectionalLight('#DCE6F7', 1.35);
  rim.position.set(-3.8, 2.5, -3.5);

  const fill = new THREE.HemisphereLight('#EDEAE4', '#111114', 0.34);
  const frontSoft = new THREE.DirectionalLight('#FFFFFF', 0.34);
  frontSoft.position.set(0, 0.55, 5.5);

  scene.add(key, key.target, rim, fill, frontSoft);

  // Subtle shadow-catcher back wall & showroom floor
  const wallShadowMat = new THREE.ShadowMaterial({ opacity: 0.32, color: 0x000000 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), wallShadowMat);
  backWall.position.set(0, 0.1, -0.82);
  backWall.receiveShadow = true;

  const floorShadowMat = new THREE.ShadowMaterial({ opacity: 0.26, color: 0x000000 });
  const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), floorShadowMat);
  floorPlane.rotation.x = -Math.PI * 0.5;
  floorPlane.position.set(0, -0.74, 0);
  floorPlane.receiveShadow = true;
  scene.add(backWall, floorPlane);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);

  const totalLoads = 1 + GARMENTS.length;
  let loadedCount = 0;
  const tickProgress = () => {
    loadedCount++;
    callbacks.onProgress?.(loadedCount / totalLoads);
  };

  const [rackModel, loadedGarments] = await Promise.all([
    loadRackModel().then((r) => {
      tickProgress();
      return r;
    }),
    Promise.all(
      GARMENTS.map((item, idx) =>
        loadGarmentModel(item, idx).then((asset) => {
          tickProgress();
          return { item, asset };
        })
      )
    ),
  ]);

  const rackHolder = new THREE.Group();
  rackHolder.position.y = RAIL_Y;
  rackHolder.add(rackModel);
  scene.add(rackHolder);

  const slots: HangerSlot[] = loadedGarments.map(({ item, asset }) => {
    const group = new THREE.Group();
    group.add(asset.root);
    group.position.set(RAIL_EXIT_X, RAIL_Y, 0);
    group.rotation.y = SIDE_REST_YAW;
    group.visible = false;
    scene.add(group);

    return {
      item,
      asset,
      group,
      mode: 'hidden',
      posX: createSpring(RAIL_EXIT_X),
      rotY: createSpring(SIDE_REST_YAW),
      swayZ: createSpring(0),
      swayX: createSpring(0),
      prevVelX: 0,
      exitDir: -1,
    };
  });

  let activeCategory: GarmentCategoryId = initialCategory;
  let hoveredId: string | null = null;
  let pinnedId: string | null = null;
  let lastReportedHover: string | null = null;
  let enterProgress = 1;
  let warming = false;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const rackPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const worldHit = new THREE.Vector3();
 const ptr = {
    x: 0,
    y: 0,
    active: false,
    down: false,
    worldX: 99,
    worldY: 99,
    prevWorldX: 99,
    velX: 0,
    fastSweepLock: 0,
  };

  const camX = createSpring(0);
  const camY = createSpring(0);

  const getActiveSlots = () => slots.filter((s) => s.mode === 'active');

  function computeRestingTargets(active: HangerSlot[], focusIdx: number, narrow: boolean): number[] {
    const n = active.length;
    if (n === 0) return [];
    const baseGap = narrow ? 0.31 : 0.40;
    const base = active.map((_, i) => (i - (n - 1) * 0.5) * baseGap);
    if (focusIdx < 0 || focusIdx >= n) return base;

    const out = base.slice();
    const focused = active[focusIdx];
    const centerBias = clamp(out[focusIdx] * 0.70, -0.82, 0.82);
    out[focusIdx] = centerBias;

    for (let i = focusIdx - 1; i >= 0; i--) {
      const rightSlot = active[i + 1];
      const clearance =
        i === focusIdx - 1
          ? focused.item.frontWidth * 0.54 + active[i].item.sideSpacing * 0.5 + 0.12
          : Math.max(baseGap * 0.86, (rightSlot.item.sideSpacing + active[i].item.sideSpacing) * 0.5 + 0.11);
      out[i] = Math.min(out[i], out[i + 1] - clearance);
    }

    for (let i = focusIdx + 1; i < n; i++) {
      const leftSlot = active[i - 1];
      const clearance =
        i === focusIdx + 1
          ? focused.item.frontWidth * 0.54 + active[i].item.sideSpacing * 0.5 + 0.12
          : Math.max(baseGap * 0.86, (leftSlot.item.sideSpacing + active[i].item.sideSpacing) * 0.5 + 0.11);
      out[i] = Math.max(out[i], out[i - 1] + clearance);
    }

    return out;
  }

  function activateCategory(nextCat: GarmentCategoryId, immediate = false) {
    const isSame = nextCat === activeCategory && !immediate;
    if (isSame) return;

    activeCategory = nextCat;
    hoveredId = null;
    pinnedId = null;
    if (lastReportedHover !== null) {
      lastReportedHover = null;
      callbacks.onHoverChange?.(null);
    }
    callbacks.onSelectChange?.(null);

    const incoming = slots.filter((s) => s.item.category === nextCat);
    const baseTargets = computeRestingTargets(incoming, -1, kit.mobile);

    for (const s of slots) {
      if (s.item.category === nextCat) {
        const idx = incoming.indexOf(s);
        s.mode = 'active';
        s.group.visible = true;
        if (immediate) {
          s.posX.x = baseTargets[idx] ?? 0;
          s.posX.v = 0;
          s.rotY.x = SIDE_REST_YAW;
          s.rotY.v = 0;
          s.swayZ.x = 0;
          s.swayZ.v = 0;
        } else {
          s.posX.x = RAIL_EXIT_X + idx * 0.28;
          s.posX.v = -2.2;
          s.rotY.x = SIDE_REST_YAW;
          s.rotY.v = 0;
          s.swayZ.v = 1.6;
        }
      } else if (s.mode === 'active') {
        if (immediate) {
          s.mode = 'hidden';
          s.group.visible = false;
        } else {
          s.mode = 'exiting';
          s.exitDir = -1;
          s.posX.v -= 2.4;
          s.swayZ.v -= 1.8;
        }
      }
    }
  }

  activateCategory(initialCategory, true);

  function resolveHoveredSlot(active: HangerSlot[], narrow: boolean): string | null {
    if (!ptr.active || ptr.fastSweepLock > 0) return hoveredId;
    if (ptr.worldY > RAIL_Y + 0.14 || ptr.worldY < RAIL_Y - 1.02) return null;

    const baseGap = narrow ? 0.31 : 0.40;
    let bestId: string | null = null;
    let bestDist = Infinity;

    for (const s of active) {
      const isCurrent = s.item.id === hoveredId;
      const halfCapture = isCurrent ? s.item.frontWidth * 0.54 : baseGap * 0.49;
      const dx = Math.abs(ptr.worldX - s.posX.x);
      if (dx < halfCapture && dx < bestDist) {
        bestDist = dx;
        bestId = s.item.id;
      }
    }
    return bestId;
  }

  return {
    scene,
    camera,
    setCategory(category) {
      activateCategory(category, false);
    },
    focusGarment(id) {
      pinnedId = id;
      const found = id ? slots.find((s) => s.item.id === id)?.item ?? null : null;
      callbacks.onSelectChange?.(found);
    },
    setEnter(v) {
      enterProgress = clamp(v, 0, 1);
    },
    warm(on) {
      warming = on;
      slots.forEach((s, idx) => {
        if (on) {
          s.group.visible = true;
          s.group.position.set((idx - slots.length * 0.5) * 0.25, RAIL_Y, 0);
        } else {
          s.group.visible = s.mode === 'active';
        }
      });
    },
    pointer(x, y, w, h, active, isDown = false) {
      if (!w || !h) return;
      const justPressed = isDown && !ptr.down;
      ptr.down = isDown;
      ptr.active = active;
      if (!active) {
        ptr.prevWorldX = 99;
        ptr.velX = 0;
        hoveredId = null;
        return;
      }
      ptr.x = (x / w) * 2 - 1;
      ptr.y = (y / h) * 2 - 1;

      ndc.set(ptr.x, -ptr.y);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(rackPlane, worldHit)) {
        if (ptr.prevWorldX < 50) {
          ptr.velX = clamp(worldHit.x - ptr.prevWorldX, -0.6, 0.6);
        }
        ptr.prevWorldX = worldHit.x;
        ptr.worldX = worldHit.x;
        ptr.worldY = worldHit.y;

        if (Math.abs(ptr.velX) > 0.14 || (isDown && Math.abs(ptr.velX) > 0.04)) {
          ptr.fastSweepLock = 0.085;
          for (const s of getActiveSlots()) {
            const dist = Math.abs(worldHit.x - s.posX.x);
            if (dist < 0.38) {
              const k = (0.38 - dist) / 0.38;
              const invM = 1 / Math.sqrt(Math.max(0.25, s.asset.mass));
              s.swayZ.v += clamp(ptr.velX * 14 * k * invM, -4.5, 4.5);
              s.rotY.v += clamp(-ptr.velX * 8 * k * invM, -4.0, 4.0);
            }
          }
        }

        if (justPressed) {
          const hitId = resolveHoveredSlot(getActiveSlots(), w / h < 0.9);
          pinnedId = hitId && hitId === pinnedId ? null : hitId;
          const selectedItem = pinnedId ? slots.find((s) => s.item.id === pinnedId)?.item ?? null : null;
          callbacks.onSelectChange?.(selectedItem);
        }
      }
    },
    update(rawDt, t, w, h) {
      if (!w || !h) return;
      const dt = Number.isFinite(rawDt) ? clamp(rawDt, 0, MAX_DT) : 0;
      const aspect = w / h;
      const portrait = aspect < 0.88;

      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      if (warming) return;

      if (ptr.fastSweepLock > 0) {
        ptr.fastSweepLock = Math.max(0, ptr.fastSweepLock - dt);
      }

      springStep(camX, ptr.active ? ptr.x : 0, 18, 6.5, dt, 5);
      springStep(camY, ptr.active ? ptr.y : 0, 18, 6.5, dt, 5);

      const camZ = portrait ? 4.55 : 3.35;
      const enterLift = (1 - enterProgress) * 0.45;
      camera.position.set(camX.x * 0.22, 0.20 - camY.x * 0.10 + enterLift, camZ);
      camera.lookAt(camX.x * 0.06, 0.12, 0);

      const active = getActiveSlots();
      hoveredId = resolveHoveredSlot(active, portrait);

      const focusedId = hoveredId ?? pinnedId;
      if (focusedId !== lastReportedHover) {
        lastReportedHover = focusedId;
        const found = focusedId ? active.find((s) => s.item.id === focusedId)?.item ?? null : null;
        callbacks.onHoverChange?.(found);
      }

      const focusIdx = focusedId ? active.findIndex((s) => s.item.id === focusedId) : -1;
      const targets = computeRestingTargets(active, focusIdx, portrait);

      for (const s of slots) {
        if (s.mode === 'hidden') continue;

        const invSqrtMass = 1 / Math.sqrt(Math.max(0.25, s.asset.mass));
        const isFocused = s.mode === 'active' && s.item.id === focusedId;

        if (s.mode === 'active') {
          const idx = active.indexOf(s);
          const targetX = targets[idx] ?? 0;
          const slideStiff = 46 * invSqrtMass;
          const slideDamp = 9.4 * Math.sqrt(invSqrtMass);
          springStep(s.posX, targetX, slideStiff, slideDamp, dt, 10);

          const targetRotY = isFocused ? 0 : SIDE_REST_YAW;
          const flipStiff = (isFocused ? 54 : 38) * invSqrtMass;
          const flipDamp = (isFocused ? 7.6 : 7.0) * Math.sqrt(invSqrtMass);
          springStep(s.rotY, targetRotY, flipStiff, flipDamp, dt, 14);
        } else if (s.mode === 'exiting') {
          const exitTarget = s.exitDir * (RAIL_EXIT_X + 0.5);
          springStep(s.posX, exitTarget, 34, 6.2, dt, 12);
          springStep(s.rotY, SIDE_REST_YAW, 30, 6.5, dt, 10);
          if (Math.abs(s.posX.x) > RAIL_EXIT_X + 0.15) {
            s.mode = 'hidden';
            s.group.visible = false;
            continue;
          }
        }

        const accelX = dt > 1e-4 ? clamp((s.posX.v - s.prevVelX) / dt, -26, 26) : 0;
        s.prevVelX = s.posX.v;
        s.swayZ.v += accelX * 0.082 * invSqrtMass * dt * 16;

        const windTargetZ = Math.sin(t * 0.95 + s.posX.x * 1.6) * 0.014 * invSqrtMass;
        const windTargetX = Math.cos(t * 0.72 + s.posX.x * 1.2) * 0.012 * invSqrtMass + (isFocused ? 0.032 : 0);

        springStep(s.swayZ, windTargetZ, 26 * invSqrtMass, 3.6, dt, 7);
        springStep(s.swayX, windTargetX, 22 * invSqrtMass, 3.8, dt, 6);
        s.swayZ.x = clamp(s.swayZ.x, -0.34, 0.34);
        s.swayX.x = clamp(s.swayX.x, -0.22, 0.22);

        s.group.position.set(s.posX.x, RAIL_Y, 0);
        s.group.rotation.set(s.swayX.x, s.rotY.x, s.swayZ.x);

        if (s.asset.hook) {
          s.asset.hook.rotation.y = -s.rotY.x;
        }

        for (const u of s.asset.clothUniforms) {
          u.uTime.value = t;
          u.uFlipVel.value = damp(u.uFlipVel.value, s.rotY.v, 14, dt);
          u.uSwayVel.value = damp(u.uSwayVel.value, s.posX.v + s.swayZ.v * 0.65, 12, dt);
        }
      }

      ptr.velX *= Math.exp(-16 * dt);
    },
    dispose() {
      scene.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      });
    },
  };
}