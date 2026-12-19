export interface Spring1D {
  x: number;
  v: number;
}

export function createSpring(initial = 0): Spring1D {
  return { x: initial, v: 0 };
}

export function rng(seed = 1): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (a: number, b: number, v: number): number => {
  const d = b - a;
  if (Math.abs(d) < 1e-8) return v < a ? 0 : 1;
  const t = clamp((v - a) / d);
  return t * t * (3 - 2 * t);
};

export const damp = (current: number, target: number, lambda: number, dt: number): number =>
  lerp(current, target, 1 - Math.exp(-lambda * Math.max(0, dt)));

export function springStep(
  s: Spring1D,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  maxVel = 24
): number {
  if (dt <= 0) return s.x;
  const acc = (target - s.x) * stiffness - s.v * damping;
  s.v = clamp(s.v + acc * dt, -maxVel, maxVel);
  s.x += s.v * dt;
  return s.x;
}