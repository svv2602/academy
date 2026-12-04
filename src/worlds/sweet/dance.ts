/**
 * Zheleyka's dance (PLAY-53; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»; the lead's
 * «да» of 2026-12-04): three cookie tiles on the lawn north of Imbir's house. A tap on a tile lights it and sounds its own
 * note; when Zheleyka walks after her (the Sweet Land's pet, found), the bear hops onto the tile tapped. Three different
 * tiles in any order are a dance: the bear hops it once more by itself, and the world keeps it - the mark `dance`, the
 * order of the tiles («2-3-1»); a new dance takes the place of the old. At the Great Tree she remembers it
 * (src/worlds/hub/ring-play.ts `dancePlay`). Without Zheleyka the tiles only light and sound, nothing is kept.
 *
 * A free thing: no skill, no stars, nothing wrong.
 */
import * as THREE from 'three';
import { note, sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { steerPet, type PetSteer } from '../../game/pets';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { DANCE_MARK, danceMark } from '../../game/dance-mark';
import { HOUSE } from './layout';

export { DANCE_MARK };

/** The middle of the three tiles: the lawn north of Imbir's house, seen from the path to him (./dance.test.ts). */
const MID = { x: HOUSE.x + 0.1, z: HOUSE.z + 6.5 };
/** The tiles, a gentle arc across the view from the path (it runs east of them, north to south). */
export const TILES: readonly { x: number; z: number }[] = [
  { x: MID.x, z: MID.z - 2.4 }, { x: MID.x - 0.9, z: MID.z }, { x: MID.x, z: MID.z + 2.4 },
];
/** m: a tile's radius (56 px across and more on a phone from where the walkthrough stands: the lead's margin over 48); how near she stands for a tap on it to be hers. */
export const TILE_R = 0.85, DANCE_REACH = 7;
/** Hz: the note of each tile, rising (the hub's ring of mushrooms sounds the same scale, ./../hub/ring-notes.ts). */
export const TILE_NOTES = [329.63, 392.0, 523.25] as const;
/** m: the bear is on a tile this near its middle; s: it stands there this long before the next. */
const ON_TILE = 0.5, STAY_S = 0.35;
/** s: how long a tile glows after a tap or a hop onto it. */
const GLOW_S = 0.9;

export interface Dance {
  /** A tap on the world: a tile near her; true when it was taken. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  update(dt: number): void;
  /** Where it leads the bear (given to steerPet; the tests drive it). */
  readonly steer: PetSteer;
  /** For the walkthrough (?debug). */
  readonly debug: {
    state(): { mark: string | null; taps: number[]; hops: number[]; queue: number[]; follower: boolean };
    /** The tiles' middles (world points), where a tap on each is measured from. */
    tiles(): { x: number; y: number; z: number; r: number }[];
  };
}

/** The dance of the world `g.ws`; `follower` - Zheleyka's figure when she walks after the heroine, else null. */
export function createDance(g: Game, scope: WorldScope, follower: () => { root: THREE.Object3D } | null): Dance {
  const ws = g.ws;
  const tops = TILES.map((t) => new THREE.Vector3(t.x, g.groundY(t.x, t.z) + 0.06, t.z));

  // the cookies: one mesh of three, a rim and dots of their own colour; a tile glows brighter by its instance colour
  const geo = new THREE.CylinderGeometry(TILE_R, TILE_R * 1.04, 0.08, 18);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
  const tiles = new THREE.InstancedMesh(geo, mat, TILES.length);
  tiles.name = 'dance-tiles';
  tiles.castShadow = false; tiles.receiveShadow = true;
  const base = new THREE.Color('#d9a35b'), lit = new THREE.Color('#fff0b8'), c = new THREE.Color(), m = new THREE.Matrix4();
  tops.forEach((p, i) => { tiles.setMatrixAt(i, m.makeTranslation(p.x, p.y - 0.03, p.z)); tiles.setColorAt(i, base); });
  g.scene.add(tiles);
  scope.own(() => { g.scene.remove(tiles); geo.dispose(); mat.dispose(); });

  const glow = TILES.map(() => 0), shown = TILES.map(() => 0);
  /** The dance being tapped now (tile indices, no tile twice). */
  let taps: number[] = [];
  /** Where the bear hops next, in turn; what it has hopped onto since the world was built (the walkthrough). */
  let queue: number[] = [];
  const hops: number[] = [];
  let stay = 0;
  const shine = (i: number) => { glow[i] = GLOW_S; note(TILE_NOTES[i]); };

  const steer: PetSteer = (dt, pet) => {
    if (!queue.length || !follower()) { queue = []; return null; }
    const t = TILES[queue[0]];
    if (Math.hypot(pet.x - t.x, pet.z - t.z) < ON_TILE) {
      stay += dt;
      if (stay >= STAY_S) { stay = 0; const i = queue.shift()!; hops.push(i); glow[i] = GLOW_S; }
    } else stay = 0;
    return t;
  };
  scope.own(steerPet(steer));

  function tapTile(i: number) {
    shine(i);
    if (taps.includes(i)) return;
    taps.push(i);
    const bear = follower();
    if (bear) queue.push(i);
    if (taps.length < TILES.length) return;
    // a dance: with the bear, it hops it once more and the world keeps it; without, the tiles sparkle together
    const order = taps;
    taps = [];
    for (const p of tops) g.sparks.burst(p.clone().setY(p.y + 0.3), '#ffd1f0', 10, 1.5);
    if (!bear) return;
    queue.push(...order);
    sfx('chime');
    if (setMark(ws, DANCE_MARK, danceMark(order), dayKey(new Date()))) g.persist();
  }

  return {
    steer,
    tap(screenDist) {
      if (g.busy || !g.started()) return false;
      const hp = g.hero.root.position, px = g.touch ? 70 : 46;
      let best = -1, bd = px;
      tops.forEach((p, i) => {
        if (Math.hypot(p.x - hp.x, p.z - hp.z) > DANCE_REACH) return;
        const d = screenDist(p);
        if (d < bd) { bd = d; best = i; }
      });
      if (best < 0) return false;
      tapTile(best);
      return true;
    },
    update(dt) {
      let any = false;
      glow.forEach((t, i) => {
        glow[i] = Math.max(0, t - dt);
        const k = Math.min(1, (glow[i] / GLOW_S) * 1.5);
        if (k === shown[i]) return;
        shown[i] = k;
        tiles.setColorAt(i, c.copy(base).lerp(lit, k));
        any = true;
      });
      if (any && tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
    },
    debug: {
      state: () => ({ mark: markOf(ws, DANCE_MARK)?.v ?? null, taps: [...taps], hops: [...hops], queue: [...queue], follower: !!follower() }),
      tiles: () => tops.map((p) => ({ x: p.x, y: p.y, z: p.z, r: TILE_R })),
    },
  };
}

/** m: where the walkthrough stands for the dance, east of the tiles on the lawn, the tiles before her. */
export const DANCE_MEET = { x: MID.x + 3.4, z: MID.z } as const;

/**
 * The dance as an episode of the world (tools/world-pass.mjs, kind "dance"): due when Zheleyka walks after her; the
 * walkthrough taps `order` and the bear has to hop it, then the mark `value`; `look` - where the camera turns to.
 */
export function danceEpisode(dance: Dance) {
  return {
    id: DANCE_MARK,
    kind: 'dance',
    due: () => dance.debug.state().follower,
    meet: DANCE_MEET,
    look: { x: MID.x, z: MID.z },
    order: [2, 0, 1],
    value: '3-1-2',
    state: () => dance.debug.state(),
    tiles: () => dance.debug.tiles(),
  };
}
