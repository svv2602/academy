/**
 * The crossing that stays (PLAY-45, the recommendation of 2026-12-02 «дать решённой задаче продолжение в мире», the
 * customer's word «остальные четыре в работу»): the stones of the mushroom king's "order" lit on their places stay in
 * the stream once the last one is in, and from the far bank a short trail of sparkles runs to a find not taken yet -
 * one the child sees from where she solved it (in the view across the stream). She crosses by herself and learns where
 * the light goes. The chain and its task are as they were (the customer's B7: the residents' chains stay): the crossing
 * is only what the solved task leaves in the world, and nothing of it is saved.
 *
 * It goes once she is at the find, once the find is taken, after BRIDGE_S of game time, or with the world.
 */
import * as THREE from 'three';
import type { Sparks } from '../../game/fx';
import type { WorldScope } from '../../game/scope';
import type { KeptCrossing } from '../../game/worldtasks/stones';

/** s of game time the crossing and its trail stay at most. */
export const BRIDGE_S = 120;
/** m: the farthest a find may lie from the far bank to be led to. */
export const TRAIL_MAX = 18;
/** rad: how far aside of the view across the stream a find may lie - seen from where the task was solved. */
export const TRAIL_CONE = (35 * Math.PI) / 180;
/** m: at the find this close the trail has done its work. */
const AT_FIND = 2;
/** m between two bursts of the running trail; s between two of them. */
const TRAIL_STEP = 0.9, TRAIL_EVERY = 0.12;
/** m beyond the last place where the far bank is. */
const FAR_BANK = 0.9;

type XZ = { x: number; z: number };

/**
 * Where the trail leads: of `lists` (in order - the first list with one in reach wins), the point nearest the far bank
 * `from` that lies within TRAIL_MAX of it and within TRAIL_CONE of the direction `facing` seen from `eye`; null if none.
 */
export function trailTarget<T extends XZ>(eye: XZ, from: XZ, facing: number, lists: readonly (readonly T[])[]): T | null {
  const fx = Math.sin(facing), fz = Math.cos(facing);
  for (const list of lists) {
    let best: T | null = null, bd = Infinity;
    for (const p of list) {
      const d = Math.hypot(p.x - from.x, p.z - from.z);
      if (d > TRAIL_MAX) continue;
      const ex = p.x - eye.x, ez = p.z - eye.z, e = Math.hypot(ex, ez) || 1;
      if (Math.acos(Math.max(-1, Math.min(1, (ex * fx + ez * fz) / e))) > TRAIL_CONE) continue;
      if (d < bd) { bd = d; best = p; }
    }
    if (best) return best;
  }
  return null;
}

/** The crossing's state, for the walkthrough (?debug, `__game.bridge`). */
export interface BridgeState {
  /** A crossing stands now. */
  up: boolean;
  /** How many crossings were left by a solved task since the world was built. */
  kept: number;
  /** The stones lit on their places, of all of them. */
  lit: number; of: number;
  /** The far bank and where the trail leads (null: no find in sight - the lit crossing only). */
  bank: XZ | null; target: XZ | null;
  /** Why the last crossing went: 'reached' | 'taken' | 'time' | 'world'. */
  gone: string | null;
}

export interface FairyBridge {
  /** The crossing left by the task (WorldStonesOptions.keep). */
  keep(c: KeptCrossing): void;
  update(dt: number, time: number): void;
  readonly state: BridgeState;
}

export interface BridgeHost {
  readonly sparks: Sparks;
  readonly hero: { readonly root: THREE.Object3D };
  groundY(x: number, z: number): number;
  /** The places to lead to, in order of preference: the finds not taken, then the secrets and stars not found. */
  targets(): readonly (readonly THREE.Vector3[])[];
}

export function createBridge(host: BridgeHost, scope: WorldScope): FairyBridge {
  const state: BridgeState = { up: false, kept: 0, lit: 0, of: 0, bank: null, target: null, gone: null };
  let now: KeptCrossing | null = null, target: THREE.Vector3 | null = null, age = 0, next = 0, run = 0;
  const bank = new THREE.Vector3();
  const end = (why: string) => {
    now?.dispose(); now = null; target = null;
    Object.assign(state, { up: false, bank: null, target: null, gone: why });
  };
  scope.own(() => { if (now) end('world'); });
  return {
    state,
    keep(c) {
      if (now) end('time');
      now = c; age = 0; next = 0; run = 0;
      const last = c.places[c.places.length - 1], fx = Math.sin(c.facing), fz = Math.cos(c.facing);
      bank.set(last.x + fx * FAR_BANK, 0, last.z + fz * FAR_BANK);
      bank.y = host.groundY(bank.x, bank.z);
      // seen from where she stood to solve it: the near bank, a step back from the first place
      const first = c.places[0], eye = { x: first.x - fx * 1.7, z: first.z - fz * 1.7 };
      target = trailTarget(eye, bank, c.facing, host.targets());
      Object.assign(state, {
        up: true, kept: state.kept + 1, of: c.stones.length, gone: null,
        lit: c.stones.filter((s) => (s.userData.at as number) >= 0).length,
        bank: { x: bank.x, z: bank.z }, target: target && { x: target.x, z: target.z },
      });
    },
    update(dt, time) {
      if (!now) return;
      age += dt;
      // the lit stones breathe a little: the crossing is alive
      for (const s of now.stones) (s.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8 + 0.2 * Math.sin(time * 3 + (s.userData.at as number));
      if (age >= BRIDGE_S) { end('time'); return; }
      if (!target) return;
      const hp = host.hero.root.position;
      if (Math.hypot(hp.x - target.x, hp.z - target.z) < AT_FIND) { end('reached'); return; }
      if (!host.targets().some((l) => l.includes(target!))) { end('taken'); return; }
      // a running light from the far bank to the find, a burst every TRAIL_STEP; at the find a bigger one each round
      if (time < next) return;
      next = time + TRAIL_EVERY;
      const dx = target.x - bank.x, dz = target.z - bank.z, d = Math.hypot(dx, dz) || 1, steps = Math.max(1, Math.ceil(d / TRAIL_STEP));
      const i = run++ % (steps + 1), k = i / steps, x = bank.x + dx * k, z = bank.z + dz * k;
      const p = new THREE.Vector3(x, host.groundY(x, z) + 0.5, z);
      if (i === steps) host.sparks.burst(p, '#fff1a8', 18, 1.8);
      else host.sparks.burst(p, '#ffe27a', 6, 0.5);
    },
  };
}
