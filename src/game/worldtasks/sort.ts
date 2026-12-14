/**
 * The show of "sort" in the world (ARCH-09): the same description as on the panel (`tasks/sort.ts`), drawn as coloured
 * pedestals on an arc, with the crystal to sort floating over the middle of the arc. A tap on a pedestal (by its
 * distance on the screen, as the butterflies are tapped) answers with its colour; `sort.answer` judges it, and a mistake
 * goes the way of every task (`taskviews/flow.ts`): "try again", then the rung of that mistake (HINTS.md): the way said only,
 * then the crystal glowing while the pedestals light up in turn and its own one stays lit, then its pedestal pulses.
 *
 * Like the panel shows it draws no random numbers: everything it shows is in the description. It is the world's to
 * open it, to wire the close button (`showClose` in src/ui/ui.ts) and to call `update` in its frame.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WorldScope } from '../scope';
import { sort, type SortSpec } from '../tasks/sort';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { taskCore, type WorldTaskShow } from './core';

/** The colours of the description, as they are drawn in the world. */
export const SORT_COLORS: Record<string, string> = { red: '#ff5a6e', blue: '#4aa8ff', yellow: '#ffd54f', green: '#5fd07a' };

/** Where the arc stands: its middle, and the direction it opens to (where the child looks at it from), in radians. */
export interface SortPlace { x: number; z: number; facing: number }

export interface WorldSortOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a pedestal on the screen, in pixels. */
  reach: number;
  /** The world's scope: the task's timer goes with the world (src/game/scope.ts). */
  scope: WorldScope;
  /**
   * The look (WORLD-31): 'flowers' - round beds of white icing with the figure of their basket lying on each, and in place
   * of the crystal a candy flower on its stick, a figure of its colour and shape turned to the child. The keys of the
   * description may then be figures ("red triangle": two features); a key with a colour alone takes the shape of its
   * basket's place, so that there is a colour and a shape to look at. The rule is the same.
   */
  look?: 'flowers' | 'leaves';
}

/**
 * The colours of the leaves look (WORLD-31, the first world's autumn: «Листя»): the keys of the description drawn as
 * the leaves of the autumn - no blue leaf grows, so "blue" is a brown one.
 */
export const LEAF_COLORS: Record<string, string> = { red: '#c8342a', blue: '#8a5a2b', yellow: '#f2c230', green: '#5f9e3a' };

/**
 * A leaf, flat in the XY plane, its tip up, `h` tall, by the shape of a key: "circle" a round leaf, "triangle" a narrow
 * pointed one, "square" a maple leaf of five lobes; a short stalk below it.
 */
export function leafGeometry(shape: 'circle' | 'triangle' | 'square', h: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = shape === 'square' ? 40 : 24;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
    let x: number, y: number;
    if (shape === 'square') {
      // five lobes, the top one up; deep notches between them
      const r = h * 0.5 * (0.62 + 0.38 * Math.abs(Math.cos(2.5 * (a - Math.PI / 2))));
      x = si * r; y = c * r;
    } else if (shape === 'triangle') {
      // narrow, pointed at both ends: a lens
      x = si * h * 0.2 * Math.abs(si) ** 0.2; y = c * h * 0.5;
    } else {
      // round, a little longer than wide, a small point at its tip
      x = si * h * 0.4; y = c * h * 0.45 * (1 + 0.12 * Math.max(0, c) ** 6);
    }
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const leaf = new THREE.ShapeGeometry(s), stalk = new THREE.PlaneGeometry(h * 0.05, h * 0.25).translate(0, -h * 0.55, 0);
  const out = mergeGeometries([leaf.toNonIndexed(), stalk.toNonIndexed()])!;
  leaf.dispose(); stalk.dispose();
  return out;
}

/** The colour and the shape a key of the description names ("red", "red triangle"). */
function figureOf(key: string, place: number, look?: 'flowers' | 'leaves'): { color: string; shape: 'circle' | 'triangle' | 'square' } {
  const [color, shape] = key.split(' ');
  const shapes = ['circle', 'triangle', 'square'] as const;
  return { color: (look === 'leaves' ? LEAF_COLORS : SORT_COLORS)[color] ?? '#ffffff', shape: shape === 'circle' || shape === 'triangle' || shape === 'square' ? shape : shapes[Math.max(0, place) % shapes.length] };
}

/** A figure as a slab `t` thick standing in the XY plane, its face to +z; a triangle's point up. */
function slab(shape: 'circle' | 'triangle' | 'square', r: number, t: number): THREE.BufferGeometry {
  const [sides, from] = shape === 'circle' ? [28, 0] : shape === 'triangle' ? [3, Math.PI] : [4, Math.PI / 4];
  return new THREE.CylinderGeometry(r, r, t, sides, 1, false, from).rotateX(Math.PI / 2);
}

export interface WorldSort extends WorldTaskShow {
  /** The pedestals in the order of the description's colours; each holds its colour in `userData.color`. */
  readonly pedestals: readonly THREE.Mesh[];
  /** The crystal to sort; its colour is in `userData.color` (null once every crystal is sorted). */
  readonly crystal: THREE.Mesh;
  /** The same as `solve` (the name the world's cheat knew it by). */
  cheat(): void;
}

const RADIUS = 1.8;            // m: the arc's radius
const STEP = 0.55;             // rad between two pedestals on the arc
const TOP = 0.55;              // m: the height of a pedestal
/** m: a pedestal's top, where she taps it (its size for a finger: tools/world-pass.mjs MIN_TAP_PX). */
const PEDESTAL_R = 0.32;

export function showSortInWorld(scene: THREE.Scene, spec: SortSpec, at: SortPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldSortOptions): WorldSort {
  const st = sort.start(spec), { colors, queue } = spec.body;
  const group = new THREE.Group();
  // The arc bows around its centre of curvature, behind its middle: the pedestals face the child.
  const cx = at.x - Math.sin(at.facing) * RADIUS, cz = at.z - Math.cos(at.facing) * RADIUS;
  const center = new THREE.Vector3(cx, o.groundY(cx, cz), cz);
  const geo = new THREE.CylinderGeometry(PEDESTAL_R, 0.4, TOP, 20);
  geo.translate(0, TOP / 2, 0);
  const owned: { dispose(): void }[] = [];
  const figureMat = (color: string) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.15, roughness: 0.5 });
    owned.push(m);
    return m;
  };
  const gemGeo = new THREE.OctahedronGeometry(0.22);
  const shake = new Map<THREE.Mesh, number>();
  let pulse: THREE.Mesh | null = null;
  // Rung 2: the pedestals light up one by one from `from` (-1: from the next frame); the crystal's own one then stays lit.
  let trying: { from: number } | null = null, own: THREE.Mesh | null = null;

  const pedestals = colors.map((color, i) => {
    const a = at.facing + (i - (colors.length - 1) / 2) * STEP;
    const x = cx + Math.sin(a) * RADIUS, z = cz + Math.cos(a) * RADIUS;
    // a flower bed is soil in a ring of white icing: the figure on it is read against the dark
    // a heap of leaves: dark earth under a rim of straw, the leaf of its key lying on it
    const tint = o.look === 'flowers' ? '#8a5a3c' : o.look === 'leaves' ? '#6a4326' : SORT_COLORS[color] ?? '#ffffff';
    const mat = new THREE.MeshStandardMaterial({ color: tint, emissive: o.look ? '#a0602c' : tint, emissiveIntensity: 0.15, roughness: 0.5 });
    const p = new THREE.Mesh(geo, mat);
    p.position.set(x, o.groundY(x, z), z);
    p.userData = { color, x, sorted: 0 };
    if (o.look) {
      // the figure of its basket lying on the bed, its point away from the child
      const f = figureOf(color, i, o.look);
      const top = new THREE.Mesh(o.look === 'leaves' ? leafGeometry(f.shape, 0.5).rotateZ(Math.PI) : slab(f.shape, 0.24, 0.04), figureMat(f.color));
      if (o.look === 'leaves') (top.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      top.geometry.rotateX(-Math.PI / 2).rotateY(at.facing);
      top.position.y = TOP + 0.02;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(PEDESTAL_R, 0.05, 8, 24).rotateX(Math.PI / 2), figureMat(o.look === 'leaves' ? '#e8d3a0' : '#fff1e2'));
      rim.position.y = TOP;
      p.add(top, rim);
    }
    group.add(p);
    return p;
  });

  // a flower is flat and faces her: lit as much as a crystal it would be washed out
  const glow = o.look ? 0.15 : 0.5;
  const crystalMat = new THREE.MeshStandardMaterial({ roughness: 0.25, emissiveIntensity: glow, side: o.look === 'leaves' ? THREE.DoubleSide : THREE.FrontSide });
  const crystal = new THREE.Mesh(o.look ? new THREE.BufferGeometry() : new THREE.OctahedronGeometry(0.34), crystalMat);
  // the figures of the flowers, one geometry a key, made as each comes
  const blooms = new Map<string, THREE.BufferGeometry>();
  const bloom = (key: string) => {
    let b = blooms.get(key);
    const shape = figureOf(key, colors.indexOf(key)).shape;
    if (!b) { b = (o.look === 'leaves' ? leafGeometry(shape, 0.8) : slab(shape, 0.32, 0.12)).rotateX(-0.6).rotateY(at.facing); blooms.set(key, b); owned.push(b); }
    return b;
  };
  // The crystal floats over the middle of the pedestals (not over the arc's centre behind them, where the character stands
  // and it would look carried on its back).
  const over = pedestals.reduce((v, p) => v.add(p.position), new THREE.Vector3()).divideScalar(pedestals.length).setY(center.y);
  // a flower hangs lower than a crystal: it is larger, and the question's scroll is over the top of the screen
  const float = o.look ? 1.2 : 1.5;
  crystal.position.copy(over).y += float;
  group.add(crystal);
  // the candy flower: petals of the head's own colour round it, a dark rim keeping the head's shape (the feature to
  // sort by) apart from them, a stick with two leaves. Nothing of it is near white: the bloom turns that into balls.
  let corolla: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  const rim = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.8 }));
  const rims = new Map<string, THREE.BufferGeometry>();
  const rimOf = (key: string) => {
    let r = rims.get(key);
    const shape = figureOf(key, colors.indexOf(key)).shape;
    if (!r) {
      // a leaf's dark edge: the same leaf a little larger behind it
      r = (o.look === 'leaves' ? leafGeometry(shape, 0.9).translate(0, -0.02, -0.03) : slab(shape, 0.41, 0.06).translate(0, 0, -0.05)).rotateX(-0.6).rotateY(at.facing);
      rims.set(key, r); owned.push(r);
    }
    return r;
  };
  if (o.look === 'flowers') {
    const stem = figureMat('#5cb85c');
    crystal.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 6).translate(0, -0.66, 0), stem));
    const leaf = new THREE.SphereGeometry(0.16, 8, 5).scale(1.25, 0.45, 0.25);
    for (const side of [-1, 1]) {
      const l = new THREE.Mesh(leaf, stem);
      l.position.set(side * 0.17 * Math.cos(at.facing), -0.62, -side * 0.17 * Math.sin(at.facing));
      l.rotation.set(0, at.facing, side * 0.45, 'YXZ');
      crystal.add(l);
    }
    owned.push(leaf);
    const petal = new THREE.SphereGeometry(0.15, 8, 5).scale(1.5, 0.75, 0.25), petals = new THREE.BufferGeometry();
    const parts = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return petal.clone().translate(0.46, 0, -0.1).rotateZ(a);
    });
    petals.copy(mergeGeometries(parts)!).rotateX(-0.6).rotateY(at.facing);
    for (const x of parts) x.dispose();
    petal.dispose();
    const petalMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    corolla = new THREE.Mesh(petals, petalMat);
    owned.push(petals, petalMat, rim.material);
    crystal.add(corolla, rim);
  }
  if (o.look === 'leaves') {
    rim.material.side = THREE.DoubleSide;
    owned.push(rim.material);
    crystal.add(rim);
  }
  const showCrystal = () => {
    const color = queue[st.pos] ?? null;
    crystal.userData = { color };
    crystal.visible = color !== null;
    if (color) {
      const paint = o.look ? figureOf(color, colors.indexOf(color), o.look).color : SORT_COLORS[color] ?? '#ffffff';
      crystalMat.color.set(paint); crystalMat.emissive.set(paint);
      if (o.look === 'leaves') {
        crystal.geometry = bloom(color);
        rim.geometry = rimOf(color);
        rim.material.color.set(paint).multiplyScalar(0.3);
      }
      if (corolla) {
        crystal.geometry = bloom(color);
        rim.geometry = rimOf(color);
        rim.material.color.set(paint).multiplyScalar(0.3);
        corolla.material.color.set(paint).multiplyScalar(0.7);
      }
    }
  };
  showCrystal();
  // where a frame looks: the middle of the pedestals, at half the height of the crystal over them
  const look = over.clone().setY(over.y + 0.8);
  scene.add(group);
  hooks.prompt(spec.prompt);

  const hint: ShownHint | null = hintOf(spec.hint, null, {
    tryBaskets: () => { trying = { from: -1 }; own = null; crystalMat.emissiveIntensity = 1; },
    pulseNext: () => { pulse = pedestals.find((p) => p.userData.color === sort.solution(spec, st)[0]) ?? null; },
  });
  // The course of the task is the frame's (./core.ts): its mistakes, its hint, its end - the end's timer is the world's.
  const core = taskCore(o.scope, hooks, hint, () => {
    pulse = null; trying = null; own = null;
    scene.remove(group);
    geo.dispose(); gemGeo.dispose(); crystal.geometry.dispose();
    for (const x of owned) x.dispose();
    group.traverse((x) => { if (o.look && x !== crystal) (x as THREE.Mesh).geometry?.dispose(); });
  });

  function pick(p: THREE.Mesh) {
    if (!core.alive) return;
    const color = p.userData.color as string;
    const out = sort.answer(spec, st, color);
    if (out === 'ignored') return;
    if (out === 'wrong') {
      shake.set(p, -1);                       // started at the next update
      void core.mistake();
      return;
    }
    // The crystal lands on its pedestal, the next one shows up.
    const gem = new THREE.Mesh(o.look ? bloom(queue[st.pos - 1]) : gemGeo, crystalMat.clone());
    if (o.look) {
      gem.scale.setScalar(0.5);
      if (corolla) {
        const key = queue[st.pos - 1], paint = new THREE.Color(figureOf(key, colors.indexOf(key)).color);
        const petalMat = corolla.material.clone(), rimMat = rim.material.clone();
        petalMat.color.copy(paint).multiplyScalar(0.7);
        rimMat.color.copy(paint).multiplyScalar(0.3);
        owned.push(petalMat, rimMat);
        gem.add(new THREE.Mesh(corolla.geometry, petalMat), new THREE.Mesh(rimOf(key), rimMat));
      }
    }
    gem.position.set(0, TOP + 0.2 + 0.3 * (p.userData.sorted as number)++, 0);
    p.add(gem);
    pulse = null; trying = null; own = null; crystalMat.emissiveIntensity = glow;
    hooks.good();
    showCrystal();
    if (out === 'right') core.solve(700);     // the last crystal lands, then the task ends
  }
  const solve = () => { for (const color of sort.solution(spec, st)) { const p = pedestals.find((x) => x.userData.color === color); if (p) pick(p); } };

  return {
    kind: 'sort', done: core.done, pedestals, crystal, facing: at.facing + Math.PI,
    // the frame looks between the pedestals and the crystal floating over the arc: both are on the screen
    center: look,
    // across the view: the arc's pedestals left and right of its middle; along it: the arc's bow and the crystal over it
    extent: { side: Math.max(...pedestals.map((p) => Math.abs((p.position.x - look.x) * Math.cos(at.facing) - (p.position.z - look.z) * Math.sin(at.facing)))) + 0.6, depth: RADIUS * 0.5 + 1.2 },
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: THREE.Mesh | null = null, bd = o.reach;
      const top = new THREE.Vector3();
      for (const p of pedestals) { const d = screenDist(top.copy(p.position).setY(p.position.y + TOP)); if (d < bd) { bd = d; best = p; } }
      if (best) pick(best);
      return true;
    },
    solve, cheat: solve,
    // a wrong move: a pedestal of another colour than the crystal's
    wrong: () => {
      if (!core.alive) return false;
      const p = pedestals.find((x) => x.userData.color !== queue[st.pos]);
      if (!p) return false;
      pick(p);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'sort', phase: core.phase, wrongs: core.wrongs, moves: st.pos, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => (core.alive ? pedestals.map((p) => ({ pos: p.position.clone().setY(p.position.y + TOP), right: p.userData.color === queue[st.pos], r: PEDESTAL_R, lit: p === pulse })) : []),
    progress: () => [],
    resume: () => {},
    update: (time) => {
      crystal.position.y = over.y + float + Math.sin(time * 2.4) * 0.08;
      if (!o.look) crystal.rotation.y = time * 1.5;     // a flat figure turned would be lost edge on
      if (trying?.from === -1) trying.from = time;
      const at = trying ? Math.floor((time - trying.from) / 0.6) : -1;
      if (trying && at >= pedestals.length) { trying = null; own = pedestals.find((p) => p.userData.color === queue[st.pos]) ?? null; }
      pedestals.forEach((p, i) => { (p.material as THREE.MeshStandardMaterial).emissiveIntensity = i === at ? 0.8 : p === own ? 0.6 : 0.15; });
      for (const p of pedestals) {
        let s = shake.get(p);
        if (s === -1) { shake.set(p, time); s = time; }
        const k = s === undefined ? 0 : time - s;
        if (s !== undefined && k > 0.4) shake.delete(p);
        p.position.x = (p.userData.x as number) + (s === undefined ? 0 : Math.sin(k * 40) * 0.06 * (1 - k / 0.4));
        p.scale.setScalar(p === pulse ? 1 + 0.12 * (0.5 + 0.5 * Math.sin(time * 6)) : 1);
      }
    },
  };
}
