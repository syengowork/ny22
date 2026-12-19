import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { acquireModelLoader, releaseModelLoader } from '@/lib/gl/models';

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
  const pixelBudget = mobile ? 1.6e6 : 3.2e6;
  const maxDprCap = mobile ? 1.5 : 1.75;

  const computeTargetDpr = (w: number, h: number) => {
    const area = Math.max(1, w * h);
    return Math.max(
      0.75,
      Math.min(window.devicePixelRatio || 1, maxDprCap, Math.sqrt(pixelBudget / area))
    );
  };

  acquireModelLoader();

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });

  let cw = Math.max(2, Math.round(container.clientWidth || window.innerWidth));
  let ch = Math.max(2, Math.round(container.clientHeight || window.innerHeight));
  let ceilingDpr = computeTargetDpr(cw, ch);
  let dpr = ceilingDpr;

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

  let view: T;
  try {
    const kit: StageKit = { renderer, env, mobile };
    view = await factory(kit);
  } catch (err) {
    env.dispose();
    renderer.dispose();
    canvas.remove();
    releaseModelLoader();
    throw err;
  }

  let visible = true;
  let contextLost = false;
  let destroyed = false;

  const resize = (w: number, h: number) => {
    cw = Math.max(2, Math.round(w));
    ch = Math.max(2, Math.round(h));
    ceilingDpr = computeTargetDpr(cw, ch);
    dpr = Math.min(dpr, ceilingDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(cw, ch, false);
    view.camera.aspect = cw / ch;
    view.camera.updateProjectionMatrix();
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

  // Full pointer state machine (down / move / up / cancel + capture)
  let pointerDown = false;
  const sendPtr = (e: PointerEvent, active: boolean, isDown: boolean) => {
    if (!view.pointer) return;
    const r = container.getBoundingClientRect();
    view.pointer(e.clientX - r.left, e.clientY - r.top, r.width, r.height, active, isDown);
  };
  const onMove = (e: PointerEvent) => sendPtr(e, true, pointerDown);
  const onDown = (e: PointerEvent) => {
    pointerDown = true;
    try {
      container.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic pointer events without active pointerId
    }
    sendPtr(e, true, true);
  };
  const onUp = (e: PointerEvent) => {
    pointerDown = false;
    try {
      container.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if not captured
    }
    sendPtr(e, true, false);
  };
  const onCancel = (e: PointerEvent) => {
    pointerDown = false;
    sendPtr(e, false, false);
  };
  const onLeave = (e: PointerEvent) => {
    if (!pointerDown) sendPtr(e, false, false);
  };

  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerdown', onDown, { passive: true });
  container.addEventListener('pointerup', onUp, { passive: true });
  container.addEventListener('pointercancel', onCancel, { passive: true });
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

  // Pre-warm shaders safely with guaranteed warm(false) reset
  try {
    view.warm?.(true);
    view.update(0.016, 0, cw, ch);
    try {
      await renderer.compileAsync(view.scene, view.camera);
    } catch {
      renderer.compile(view.scene, view.camera);
    }
    renderer.render(view.scene, view.camera);
  } finally {
    view.warm?.(false);
  }

  // Bidirectional adaptive DPR governor with hysteresis
  let acc = 0;
  let frames = 0;
  let slowStreak = 0;
  let fastStreak = 0;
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
    if (avg > 0.028) {
      slowStreak++;
      fastStreak = 0;
      if (slowStreak >= 2 && dpr > 0.75) {
        slowStreak = 0;
        cooldown = 3;
        dpr = Math.max(0.75, dpr - 0.15);
        renderer.setPixelRatio(dpr);
        renderer.setSize(cw, ch, false);
      }
    } else if (avg < 0.0185 && dpr < ceilingDpr) {
      fastStreak++;
      slowStreak = 0;
      if (fastStreak >= 3) {
        fastStreak = 0;
        cooldown = 4;
        dpr = Math.min(ceilingDpr, dpr + 0.1);
        renderer.setPixelRatio(dpr);
        renderer.setSize(cw, ch, false);
      }
    } else {
      slowStreak = 0;
      fastStreak = 0;
    }
  };

  let last = performance.now();
  const t0 = last;

  const onVisibility = () => {
    if (!document.hidden) {
      last = performance.now();
      acc = 0;
      frames = 0;
      slowStreak = 0;
      fastStreak = 0;
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  const tick = () => {
    if (destroyed || document.hidden || contextLost || !visible) return;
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
        if (destroyed) return;
        destroyed = true;
        gsap.ticker.remove(tick);
        document.removeEventListener('visibilitychange', onVisibility);
        container.removeEventListener('pointermove', onMove);
        container.removeEventListener('pointerdown', onDown);
        container.removeEventListener('pointerup', onUp);
        container.removeEventListener('pointercancel', onCancel);
        container.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
        ro.disconnect();
        io.disconnect();
        view.dispose?.();
        env.dispose();
        renderer.dispose();
        canvas.remove();
        releaseModelLoader();
      },
    },
  };
}