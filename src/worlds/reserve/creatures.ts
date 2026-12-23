import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import { LANDS, type Place } from './layout';
import { HOLES } from './secrets';
import { Batch } from './look/batch';

/**
 * The creatures of «Заповідник» busy with their own things (PLAY-11; docs/worlds/world-6.md «Существа, занятые делами»),
 * the grey build, after the other worlds' (src/worlds/sky/creatures.ts): gulls circle over the shore and larks over the
 * steppe; hares hop about the forest and freeze; fish jump out of the ice holes of the polar land; lizards bask on the
 * desert's stones and dart about. A tap starts each kind's own reaction - a bird flutters, a hare runs off and comes
 * back, a fish splashes, a lizard hides under its stone and peeks out again - with sparkles and a sound. Nothing is
 * written and nothing is given.
 *
 * They come back as the reserve comes alive (WORLD-09, docs/worlds/world-6.md «Идея»: «возвращаются птицы»): the birds
 * with the first feather given back, the hares, the fish and the lizards with the third (`FROM_PARTS`; the lead,
 * 2026-12-12). Before that their kind is not drawn and not tapped.
 *
 * Where each one is (`poseOf`) is a plain function of time and of the moment it was tapped: the unit test runs it
 * without a screen. Drawn as one instanced mesh of our own shape for each kind, and the lizards' stones as one mesh:
 * five draw calls, no shadow.
 */
export type ReserveKind = 'gull' | 'lark' | 'hare' | 'fish' | 'lizard';
export const KINDS: readonly ReserveKind[] = ['gull', 'lark', 'hare', 'fish', 'lizard'];
/** What a tap starts, each kind its own. */
export const REACTION: Record<ReserveKind, string> = { gull: 'flutter', lark: 'flutter', hare: 'run', fish: 'splash', lizard: 'hide' };
/** How many feathers given back bring each kind back. */
export const FROM_PARTS: Record<ReserveKind, number> = { gull: 1, lark: 1, hare: 3, fish: 3, lizard: 3 };
/** The kinds back with `parts` feathers given back (the finale: all). */
export const kindsAlive = (parts: number): ReserveKind[] => KINDS.filter((k) => parts >= FROM_PARTS[k]);
/** s a reaction lasts. */
export const REACT_S: Record<ReserveKind, number> = { gull: 1.2, lark: 1.2, hare: 3, fish: 1.4, lizard: 3.5 };

export interface Creature { kind: ReserveKind; i: number; home: Place; phase: number; tapped: number }
export interface Pose { x: number; y: number; z: number; heading: number; scale: number }

/** Where the lizards' stones lie: the desert's east, off Povilna, her feeding clock, the oasis and the dune of the mirage. */
export const STONES: readonly Place[] = [{ x: LANDS.desert.x + 8, z: LANDS.desert.z + 4 }, { x: LANDS.desert.x + 9, z: LANDS.desert.z - 2 }, { x: LANDS.desert.x + 3, z: LANDS.desert.z + 10 }];
/** The hares' places in the forest: its clearings, toward the yard. */
const HARES: readonly Place[] = [{ x: LANDS.forest.x + 6, z: LANDS.forest.z - 4 }, { x: LANDS.forest.x + 3, z: LANDS.forest.z + 8 }, { x: LANDS.forest.x - 7, z: LANDS.forest.z + 6 }];

/** Every creature of the world, at its home. */
export function herdOf(): Creature[] {
  const out: Creature[] = [];
  const add = (kind: ReserveKind, homes: readonly Place[]) => homes.forEach((home, i) => out.push({ kind, i, home, phase: i * 2.1 + kind.length, tapped: -1e9 }));
  // the birds keep off the places of the tasks (Leleka's scales, the sapling): a task's frame must show only its own
  // things. The gulls circle over the sea, the larks over the steppe's east
  add('gull', [0, 1, 2].map(() => ({ x: LANDS.shore.x + 9, z: LANDS.shore.z - 6 })));
  add('lark', [0, 1, 2].map((i) => ({ x: LANDS.steppe.x + 7 + i * 2.5, z: LANDS.steppe.z - 5 + i * 1.5 })));
  add('hare', [...HARES, ...FIELD_HARES]);
  add('fish', HOLES);
  add('lizard', [...STONES, ...FIELD_STONES]);
  return out;
}

/** Hares out in the fields, by the ways between the friends (the audit of 2026-12-23: a child runs there). */
export const FIELD_HARES: readonly Place[] = [{ x: -4, z: 27 }, { x: -37, z: 5 }, { x: 18, z: -30 }, { x: 37, z: 5 }];
/** Lizards' stones out in the fields: toward the desert, from the steppe's side and from the polar land's. */
export const FIELD_STONES: readonly Place[] = [{ x: 17, z: 7 }, { x: 13, z: 30 }, { x: 3, z: 19 }];

const hop = (t: number) => Math.abs(Math.sin(t * Math.PI));

/** Where `c` is at `time` (s), its reaction played since its tap. */
export function poseOf(c: Creature, time: number): Pose {
  const t = time + c.phase, r = time - c.tapped, reacting = r >= 0 && r < REACT_S[c.kind];
  const k = reacting ? r / REACT_S[c.kind] : 0;
  switch (c.kind) {
    case 'gull': case 'lark': {
      // a circle round the home (gulls wide and high, larks small and low, bobbing); a flutter - a quick loop up
      const wide = c.kind === 'gull', R = wide ? 4 : 1.6, w = wide ? 0.35 : 0.9, a = t * w + (c.i * Math.PI * 2) / 3;
      const up = reacting ? Math.sin(k * Math.PI) * 1.5 : 0;
      return { x: c.home.x + Math.cos(a) * R, y: (wide ? 3.6 : 2.6) + Math.sin(t * (wide ? 0.7 : 2.6)) * (wide ? 0.6 : 0.4) + up, z: c.home.z + Math.sin(a) * R, heading: a + (w > 0 ? 0 : Math.PI), scale: 1 };
    }
    case 'hare': {
      // a few hops out and back along its line, then sits still a while; tapped - runs off 3 m and comes back
      const cycle = 8, u = ((t % cycle) + cycle) % cycle, dir = c.i * 2.1;
      const out = u < 2 ? u / 2 : u < 4 ? 1 : u < 6 ? 1 - (u - 4) / 2 : 0;
      const run = reacting ? Math.sin(k * Math.PI) * 3 : 0, along = out * 1.6 + run;
      const moving = reacting || (u < 2 || (u >= 4 && u < 6));
      return { x: c.home.x + Math.cos(dir) * along, y: moving ? hop(t * 2.5) * 0.25 : 0, z: c.home.z + Math.sin(dir) * along, heading: Math.atan2(Math.cos(dir), Math.sin(dir)) + (u >= 4 && u < 6 && !reacting ? Math.PI : 0), scale: 1 };
    }
    case 'fish': {
      // a jump out of its hole every few seconds; tapped - a jump at once, higher
      const every = 4.5, u = ((t % every) + every) % every, jump = reacting ? Math.sin(k * Math.PI) * 1.2 : u < 0.9 ? Math.sin((u / 0.9) * Math.PI) * 0.7 : -0.3;
      return { x: c.home.x, y: jump, z: c.home.z, heading: t * 0.3, scale: jump > 0 ? 1 : 0.001 };
    }
    case 'lizard': {
      // basks on its stone, darts round it now and then; tapped - hides under it and peeks out again
      const every = 7, u = ((t % every) + every) % every, a = u < 1 ? (u * Math.PI) / 2 : u < 3.5 ? Math.PI / 2 : u < 4.5 ? Math.PI / 2 + ((u - 3.5) * 3 * Math.PI) / 2 : 2 * Math.PI;
      const on = u < 1 || (u >= 3.5 && u < 4.5) ? 0.75 : 0.35;
      const hidden = reacting ? (k < 0.15 ? 1 - k / 0.15 : k > 0.75 ? (k - 0.75) / 0.25 : 0) : 1;
      return { x: c.home.x + Math.cos(a) * on, y: on < 0.5 ? 0.32 : 0.02, z: c.home.z + Math.sin(a) * on, heading: a + Math.PI / 2, scale: Math.max(0.001, hidden) };
    }
  }
}

/** The figure of each kind, about its own size, facing +z; painted by its vertices. */
function figure(kind: ReserveKind): THREE.BufferGeometry {
  const b = new Batch(), ball = (r: number) => new THREE.IcosahedronGeometry(r, 0);
  if (kind === 'gull' || kind === 'lark') {
    const body = kind === 'gull' ? '#f4f4f0' : '#a88a5c', wing = kind === 'gull' ? '#a9b3bd' : '#8a6c44', s = kind === 'gull' ? 1 : 0.6;
    b.add(ball(0.22 * s).scale(0.8, 0.7, 1.4), body, 0, 0, 0);
    b.add(ball(0.12 * s), body, 0, 0.08 * s, 0.26 * s);
    b.add(new THREE.ConeGeometry(0.04 * s, 0.12 * s, 4).rotateX(Math.PI / 2), '#f2b441', 0, 0.07 * s, 0.4 * s);
    for (const sx of [-1, 1]) b.add(new THREE.BoxGeometry(0.5 * s, 0.03, 0.2 * s).rotateZ(sx * 0.25), wing, sx * 0.32 * s, 0.06 * s, 0);
  } else if (kind === 'hare') {
    b.add(ball(0.22).scale(0.9, 0.9, 1.2), '#b89a78', 0, 0.22, 0);
    b.add(ball(0.13), '#b89a78', 0, 0.38, 0.18);
    for (const sx of [-1, 1]) b.add(ball(0.05).scale(0.7, 3, 0.5), '#a08060', sx * 0.05, 0.58, 0.14);
    b.add(ball(0.06), '#ffffff', 0, 0.24, -0.25);
  } else if (kind === 'fish') {
    b.add(ball(0.14).scale(0.6, 0.8, 1.6), '#f08a3c', 0, 0, 0);
    b.add(new THREE.ConeGeometry(0.1, 0.16, 4).rotateX(-Math.PI / 2), '#e0702a', 0, 0, -0.27);
  } else {
    b.add(ball(0.13).scale(0.8, 0.5, 2.2), '#7cb342', 0, 0.06, 0);
    b.add(ball(0.1), '#7cb342', 0, 0.08, 0.32);
    b.add(new THREE.ConeGeometry(0.055, 0.5, 4).rotateX(-Math.PI / 2), '#689f38', 0, 0.05, -0.5);
  }
  return b.geometry();
}

export interface ReserveCreatures {
  update(time: number): void;
  /** A tap near a creature: its reaction (true); false - none near. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  readonly herd: Creature[];
  /** The pose of each now (the walkthrough's pictures and the test of taps). */
  poses(): Pose[];
  /** The kinds drawn now. */
  shown(): ReserveKind[];
}

export function createReserveCreatures(g: Game, scope: WorldScope, parts: () => number): ReserveCreatures {
  const herd = herdOf();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  const meshes = new Map<ReserveKind, THREE.InstancedMesh>();
  for (const kind of KINDS) {
    const n = herd.filter((c) => c.kind === kind).length;
    const m = new THREE.InstancedMesh(figure(kind), mat, n);
    m.name = `reserve-creatures:${kind}`; m.castShadow = false; m.frustumCulled = false;
    meshes.set(kind, m); g.scene.add(m);
  }
  const sb = new Batch();
  for (const s of [...STONES, ...FIELD_STONES]) sb.add(new THREE.DodecahedronGeometry(0.55, 0).scale(1.2, 0.5, 1), '#c9a77a', s.x, 0.12, s.z);
  const stones = new THREE.Mesh(sb.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
  stones.name = 'reserve-stones'; stones.receiveShadow = true;
  g.scene.add(stones);
  scope.own(() => {
    for (const m of meshes.values()) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); }
    stones.removeFromParent(); stones.geometry.dispose(); (stones.material as THREE.Material).dispose(); mat.dispose();
  });

  let now = 0;
  const poses: Pose[] = herd.map((c) => poseOf(c, 0));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const top = new THREE.Vector3();
  return {
    herd,
    poses: () => poses.map((p) => ({ ...p })),
    shown: () => KINDS.filter((k) => meshes.get(k)!.visible),
    update(time) {
      now = time;
      const alive = kindsAlive(parts());
      for (const [k, m] of meshes) m.visible = alive.includes(k);
      const idx = new Map<ReserveKind, number>();
      herd.forEach((c, i) => {
        const p = (poses[i] = poseOf(c, time)), j = idx.get(c.kind) ?? 0;
        idx.set(c.kind, j + 1);
        meshes.get(c.kind)!.setMatrixAt(j, m4.compose(p3.set(p.x, g.groundY(p.x, p.z) + p.y, p.z), q.setFromAxisAngle(up, p.heading), s3.setScalar(p.scale)));
      });
      for (const m of meshes.values()) m.instanceMatrix.needsUpdate = true;
    },
    tap(screenDist) {
      if (g.busy) return false;
      let best = -1, bd = g.touch ? 70 : 46;
      herd.forEach((c, i) => {
        const p = poses[i];
        if (!meshes.get(c.kind)!.visible || p.scale < 0.2 || now - c.tapped < REACT_S[c.kind]) return;
        const d = screenDist(top.set(p.x, g.groundY(p.x, p.z) + p.y + 0.2, p.z));
        if (d < bd) { bd = d; best = i; }
      });
      if (best < 0) return false;
      const c = herd[best], p = poses[best];
      c.tapped = now;
      g.sparks.burst(top.set(p.x, g.groundY(p.x, p.z) + p.y + 0.3, p.z), c.kind === 'fish' ? '#bfe9ff' : '#fff3b0', 14, 2);
      sfx('pop');
      return true;
    },
  };
}
