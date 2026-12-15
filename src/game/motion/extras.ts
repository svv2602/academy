/**
 * What a drift game shows besides its targets (src/game/motion/): the lines of light that run along the course the way the
 * flow carries her, and her own warm glow while it is played. Both are made when the game opens and put back when it
 * closes; no light is added and the streaks are one line mesh (one draw call).
 */
import * as THREE from 'three';
import type { Game } from '../context';
import { toWorld, type Course } from './course';

export interface StreakLook { count: number; len: number; colour: string; opacity: number; lowest: number; highest: number }

/** Streaks along `c`: `update(open, dt)` each frame - made while `open`, let go when not. */
export function createStreaks(g: Game, c: Course, look: StreakLook) {
  const span = c.fwdD - c.backD;
  const seeds = Array.from({ length: look.count }, (_, k) => {
    const r = (m: number) => { const x = Math.sin((k + 1) * m) * 43758.5453; return x - Math.floor(x); };
    return { a: (r(12.9898) - 0.5) * 2 * (c.boundA + 1), d0: r(78.233) * span, h: look.lowest + r(39.346) * (look.highest - look.lowest), v: 0.8 + r(11.135) * 0.5 };
  });
  let lines: THREE.LineSegments | null = null, clock = 0;
  const lay = (floorAt: (x: number, z: number) => number) => {
    const attr = lines!.geometry.attributes.position as THREE.BufferAttribute;
    seeds.forEach((sd, k) => {
      const d = c.backD + ((sd.d0 + clock * (c.flow ?? 2) * sd.v) % span);
      const p = toWorld(c, { a: sd.a, d }), q = toWorld(c, { a: sd.a, d: Math.min(c.fwdD, d + look.len) }), y = floorAt(p.x, p.z) + sd.h;
      attr.setXYZ(k * 2, p.x, y, p.z); attr.setXYZ(k * 2 + 1, q.x, floorAt(q.x, q.z) + sd.h, q.z);
    });
    attr.needsUpdate = true;
  };
  const drop = () => {
    if (!lines) return;
    g.scene.remove(lines); lines.geometry.dispose(); (lines.material as THREE.Material).dispose(); lines = null;
  };
  return {
    drop,
    /** `floorAt` - the height the lines run over at a world point (the floor, or a slide over it). */
    update(open: boolean, dt: number, floorAt: (x: number, z: number) => number = g.groundY) {
      if (!open) { drop(); clock = 0; return; }
      if (!lines) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(look.count * 6), 3));
        lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: look.colour, transparent: true, opacity: look.opacity, depthWrite: false, fog: false }));
        lines.frustumCulled = false; g.scene.add(lines);
      }
      clock += dt; lay(floorAt);
    },
  };
}

/** Her warm glow while a game is played: the emissive of her materials at `strength` (a world's own: dark hair turns grey-pink in a strong one), put back by `glow(false)` (no light is added). */
export function createHeroGlow(g: Game, strength = 0.12) {
  let glowed: { m: THREE.MeshStandardMaterial; c: THREE.Color; i: number }[] | null = null;
  return (on: boolean) => {
    if (on && !glowed) {
      const seen = new Set<THREE.Material>(); glowed = [];
      g.hero.root.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
          const st = m as THREE.MeshStandardMaterial;
          if (!st.isMeshStandardMaterial || seen.has(m)) continue;
          seen.add(m); glowed!.push({ m: st, c: st.emissive.clone(), i: st.emissiveIntensity });
          st.emissive.set('#ffd9c4'); st.emissiveIntensity = strength;
        }
      });
    } else if (!on && glowed) { for (const x of glowed) { x.m.emissive.copy(x.c); x.m.emissiveIntensity = x.i; } glowed = null; }
  };
}
