/**
 * A small cloth in the wind (the flag on the ledge by the pier, ./ledge-play.ts): a grid of points held to their
 * neighbours by stiff links (XPBD: each link's compliance over the step squared), its edge on the pole pinned, gravity and
 * a gusting wind along it. The way follows `XPBDCloth` of neon-frontier-bench-2026 (works/track-5-kinetic-cloth/
 * xpbd-cloth.js, MIT, CREDITS.md), written anew and smaller: a fixed step of 1/60 s, at most MAX_STEPS a frame, a few
 * iterations. One mesh, one material of its own; it moves only when the caller steps it (the flag seen, not on the lowest
 * tier); left alone it hangs as laid out, flat.
 */
import * as THREE from 'three';

/** s: the fixed step of the cloth. */
export const CLOTH_STEP = 1 / 60;
/** The most steps one frame takes (a long frame does not make the cloth catch up for ever). */
export const MAX_STEPS = 3;
/** The iterations of the links each step. */
export const ITERATIONS = 6;
/** The compliance of the links along the grid and across its cells (m/N): near stiff cloth. */
const ALPHA_EDGE = 2e-6, ALPHA_SHEAR = 4e-5;
/** m/s²: gravity, the wind's mean along the flag and its flutter across it. */
const GRAVITY = 6, WIND = 9, FLUTTER = 3.5;
/** How much speed is kept each step. */
const KEEP = 0.985;

export interface Cloth {
  readonly mesh: THREE.Mesh;
  /** Moves the cloth by `dt` s of game time at game time `time` (fixed steps); returns how many steps it took. */
  step(dt: number, time: number): number;
  /** Back to its rest: flat, as laid out. */
  rest(): void;
  /** The points now (x, y, z each), for the tests. */
  readonly points: Float32Array;
  /** The rest length of every link and its two ends, for the tests. */
  readonly links: { a: number; b: number; len: number }[];
  /** Indices of the pinned points (the edge on the pole). */
  readonly pinned: number[];
  dispose(): void;
}

/**
 * A cloth `w` m along +z from its pinned edge at z = 0, `h` m tall from y = 0 down to -h, of `nx` × `ny` points, in its
 * own metres (the caller places the mesh); the wind blows along +z, it flutters along x.
 */
export function createCloth(w: number, h: number, nx: number, ny: number, material: THREE.Material): Cloth {
  const n = nx * ny, idx = (i: number, j: number) => j * nx + i;
  const restPos = new Float32Array(n * 3);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = idx(i, j) * 3;
    restPos[k] = 0; restPos[k + 1] = -(h * j) / (ny - 1); restPos[k + 2] = (w * i) / (nx - 1);
  }
  const pos = new Float32Array(restPos), prev = new Float32Array(restPos);
  const inv = new Float32Array(n).fill(1);
  const pinned: number[] = [];
  for (let j = 0; j < ny; j++) { inv[idx(0, j)] = 0; pinned.push(idx(0, j)); }
  const links: { a: number; b: number; len: number; alpha: number }[] = [];
  const link = (a: number, b: number, alpha: number) => {
    const dx = restPos[a * 3] - restPos[b * 3], dy = restPos[a * 3 + 1] - restPos[b * 3 + 1], dz = restPos[a * 3 + 2] - restPos[b * 3 + 2];
    links.push({ a, b, len: Math.hypot(dx, dy, dz), alpha });
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (i + 1 < nx) link(idx(i, j), idx(i + 1, j), ALPHA_EDGE);
    if (j + 1 < ny) link(idx(i, j), idx(i, j + 1), ALPHA_EDGE);
    if (i + 1 < nx && j + 1 < ny) { link(idx(i, j), idx(i + 1, j + 1), ALPHA_SHEAR); link(idx(i + 1, j), idx(i, j + 1), ALPHA_SHEAR); }
  }
  const lambda = new Float32Array(links.length);

  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  const index: number[] = [];
  for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
    index.push(a, c, b, b, c, d);
  }
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  // the sphere as wide as the cloth can swing: it is not computed again as it moves
  if (geo.boundingSphere) geo.boundingSphere.radius = Math.hypot(w, h);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = true;

  let acc = 0;
  const once = (time: number) => {
    const dt = CLOTH_STEP;
    for (let k = 0; k < n; k++) {
      if (inv[k] === 0) continue;
      const p = k * 3, z = pos[p + 2], y = pos[p + 1];
      const gust = 0.65 + 0.35 * Math.sin(time * 1.7 + z * 2.1) * Math.cos(time * 0.9 - y * 1.3);
      const ax = FLUTTER * Math.sin(time * 6.3 - z * 5.5 + y * 2.0), ay = -GRAVITY, az = WIND * gust;
      const vx = (pos[p] - prev[p]) * KEEP, vy = (pos[p + 1] - prev[p + 1]) * KEEP, vz = (pos[p + 2] - prev[p + 2]) * KEEP;
      prev[p] = pos[p]; prev[p + 1] = pos[p + 1]; prev[p + 2] = pos[p + 2];
      pos[p] += vx + ax * dt * dt; pos[p + 1] += vy + ay * dt * dt; pos[p + 2] += vz + az * dt * dt;
    }
    lambda.fill(0);
    const invDt2 = 1 / (dt * dt);
    for (let it = 0; it < ITERATIONS; it++) for (let c = 0; c < links.length; c++) {
      const { a, b, len, alpha } = links[c], wa = inv[a], wb = inv[b], w2 = wa + wb;
      if (w2 === 0) continue;
      const a3 = a * 3, b3 = b * 3;
      const dx = pos[a3] - pos[b3], dy = pos[a3 + 1] - pos[b3 + 1], dz = pos[a3 + 2] - pos[b3 + 2];
      const d = Math.hypot(dx, dy, dz);
      if (d < 1e-6) continue;
      const at = alpha * invDt2, dl = (-(d - len) - at * lambda[c]) / (w2 + at);
      lambda[c] += dl;
      const s = dl / d;
      pos[a3] += dx * s * wa; pos[a3 + 1] += dy * s * wa; pos[a3 + 2] += dz * s * wa;
      pos[b3] -= dx * s * wb; pos[b3 + 1] -= dy * s * wb; pos[b3 + 2] -= dz * s * wb;
    }
  };
  const shown = () => { attr.needsUpdate = true; geo.computeVertexNormals(); };
  return {
    mesh, points: pos, links, pinned,
    step(dt, time) {
      acc = Math.min(acc + dt, MAX_STEPS * CLOTH_STEP);
      let steps = 0;
      while (acc >= CLOTH_STEP && steps < MAX_STEPS) { once(time + steps * CLOTH_STEP); acc -= CLOTH_STEP; steps++; }
      if (steps) shown();
      return steps;
    },
    rest() { pos.set(restPos); prev.set(restPos); acc = 0; shown(); },
    dispose() { geo.dispose(); },
  };
}
