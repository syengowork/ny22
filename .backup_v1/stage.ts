import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { disposeModelLoader } from '@/lib/gl/models';

export interface StageKit {
  renderer: THREE.WebGLRenderer;
  env: THREE.Texture;
  mobile: boolean;
}

export interface StageView {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (dt: number, t: number, w: number, h: number) => void;
  pointer?: (x: number, y: number, w: number, h: number, active: boolean, isDown?: boolean) => void;
  warm?: (on: boolean) => void;
  dispose?: () => void;
}

export interface MountedStage {
  destroy: () => void;
}

export async function mountSingleViewStage<T extends StageView>(
  container: HTMLElement,
  factory: (kit: StageKit) => Promise<T>
): Promise<{ stage: MountedStage; view: T }> {
  const mobile = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });

  // Pixel budget caps resolution on dense 4K/Retina displays (~3 Mpx desktop / ~1.6 Mpx mobile)
  const budget = mobile ? 1.6e6 : 3.0e6;
  const screenPx = Math.max(1, window.innerWidth * window.innerHeight);
  let dpr = Math.max(
    0.75,
    Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(budget / screenPx))
  );

  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const canvas = renderer.domElement;
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  container.prepend(canvas);

  const kit: StageKit = { renderer, env, mobile };
  const view = await factory(kit);

  let cw = Math.max(2, Math.round(container.clientWidth));
  let ch = Math.max(2, Math.round(container.clientHeight));
  let visible = true;
  let contextLost = false;

  const resize = (w: number, h: number) => {
    cw = Math.max(2, Math.round(w));
    ch = Math.max(2, Math.round(h));
    renderer.setSize(cw, ch, false);
  };
  resize(cw, ch);

  const ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const box = entry.contentBoxSize?.[0];
      const w = box ? box.inlineSize : entry.contentRect.width;
      const h = box ? box.blockSize : entry.contentRect.height;
      resize(w, h);
    }
  });
  ro.observe(container);

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        visible = entry.isIntersecting;
      }
    },
    { rootMargin: '80px 0px' }
  );
  io.observe(container);

  const sendPtr = (e: PointerEvent, active: boolean, isDown = false) => {
    if (!view.pointer) return;
    const r = container.getBoundingClientRect();
    view.pointer(e.clientX - r.left, e.clientY - r.top, r.width, r.height, active, isDown);
  };
  const onMove = (e: PointerEvent) => sendPtr(e, true, false);
  const onDown = (e: PointerEvent) => sendPtr(e, true, true);
  const onLeave = (e: PointerEvent) => sendPtr(e, false, false);

  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerdown', onDown, { passive: true });
  container.addEventListener('pointerleave', onLeave, { passive: true });

  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
    last = performance.now();
    renderer.setPixelRatio(dpr);
    renderer.setSize(cw, ch, false);
    renderer.compile(view.scene, view.camera);
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // Pre-warm shaders across all pooled garments so category switches never stutter
  view.warm?.(true);
  view.update(0.016, 0, cw, ch);
  try {
    await renderer.compileAsync(view.scene, view.camera);
  } catch {
    renderer.compile(view.scene, view.camera);
  }
  renderer.render(view.scene, view.camera);
  view.warm?.(false);

  // Adaptive DPR governor
  let acc = 0;
  let frames = 0;
  let slow = 0;
  let cooldown = 3;
  const govern = (dt: number) => {
    acc += dt;
    frames++;
    if (acc < 1.5) return;
    const avg = acc / frames;
    acc = 0;
    frames = 0;
    if (cooldown > 0) {
      cooldown--;
      return;
    }
    slow = avg > 0.028 ? slow + 1 : 0;
    if (slow >= 2 && dpr > 0.75) {
      slow = 0;
      cooldown = 3;
      dpr = Math.max(0.75, dpr - 0.2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(cw, ch, false);
    }
  };

  let last = performance.now();
  const t0 = last;

  const onVisibility = () => {
    if (!document.hidden) {
      last = performance.now();
      acc = 0;
      frames = 0;
      slow = 0;
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  const tick = () => {
    if (document.hidden || contextLost || !visible) return;
    const now = performance.now();
    if (now - last < 8) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    view.update(dt, t, cw, ch);
    renderer.render(view.scene, view.camera);
    govern(dt);
  };

  gsap.ticker.add(tick);

  return {
    view,
    stage: {
      destroy() {
        gsap.ticker.remove(tick);
        document.removeEventListener('visibilitychange', onVisibility);
        container.removeEventListener('pointermove', onMove);
        container.removeEventListener('pointerdown', onDown);
        container.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
        ro.disconnect();
        io.disconnect();
        view.dispose?.();
        env.dispose();
        disposeModelLoader();
        renderer.dispose();
        canvas.remove();
      },
    },
  };
}