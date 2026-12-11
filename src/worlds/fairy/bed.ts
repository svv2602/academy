/**
 * The flower bed at the gazebo (PLAY-49; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»):
 * once the unicorn's butterflies are counted (./butterflies-task.ts) they fly in a flock from the patch to the gazebo and
 * settle round it; where each settles a flower of its colour opens. The bed blooms on every later visit, the butterflies
 * over it. The chain and its task are as they were (the customer's B7): the bed is what the solved task leaves in the
 * world, as the crossing of the stones (PLAY-45).
 *
 * The gazebo is the place of the finale (the shards are brought there, the crystal's scene): the flowers stand round it
 * outside its posts, never on its western side, where she comes in from the path and the easel's meadow, and low enough
 * that the crystal over its middle and the heroine in it are not hidden.
 *
 * A free thing: no skill, no stars. The bed is the world's mark `flowerbed` (src/game/marks.ts): the number of its
 * flowers, the most there ever were (the task played again never makes it smaller).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WorldState } from '../../core/save';
import type { Butterflies } from '../../game/butterflies';
import { markOf, setMark } from '../../game/marks';
import { FLOWER_FROST } from '../../game/snow';
import type { WorldScope } from '../../game/scope';
import { SHRINE } from './quests';

/** The world's mark of the bed (src/game/marks.ts; the book's page of what changed, PLAY-54, reads it by this key). */
export const BED_MARK = 'flowerbed';
/** The most flowers of a bed: the most butterflies the task counts (level 3: up to 9). */
export const BED_MAX = 9;
/** m from the middle of the gazebo: the flowers stand outside its posts (1.9 m) and clear of the shards' circle. */
export const BED_R = [2.7, 3.2] as const;
/** rad: the side of the gazebo left free, round the west (where she comes in), on either side of it. */
export const BED_GAP = Math.PI / 3;
/** m: how tall a flower stands, its head included - well under the crystal over the gazebo's middle (1.7 m). */
export const FLOWER_H = 0.62;
/** s of game time the flock takes from the patch to the bed; a flower opens over this many once its butterfly is there. */
export const FLIGHT_S = 6, OPEN_S = 0.8;
/** The colours of the flowers, the task's butterflies' (./butterflies-task.ts), the k-th flower the k-th butterfly's. */
export const BED_COLORS = ['#ff4fa3', '#7a5cff', '#2aa8ff', '#ff5a4f'] as const;

/** The order the spots of the bed are taken in: a few flowers stand spread round it, not bunched at one end. */
const ORDER = [4, 0, 8, 2, 6, 1, 7, 3, 5];

/** The place of the k-th flower (0..BED_MAX-1): on the bed's arc from south-west round the east to north-west. */
export function bedSpot(k: number): { x: number; z: number } {
  const slot = ORDER[k % BED_MAX];
  const from = -Math.PI + BED_GAP, span = 2 * (Math.PI - BED_GAP);
  const a = from + ((slot + 0.5) / BED_MAX) * span, r = BED_R[slot % 2];
  return { x: SHRINE.x + Math.cos(a) * r, z: SHRINE.z + Math.sin(a) * r };
}

/** The flowers of the bed now (0 - none), read from the world's mark; a mark of no number or out of 0..BED_MAX is none. */
export function bedOf(ws: Partial<WorldState>): number {
  const n = Number(markOf(ws, BED_MARK)?.v);
  return Number.isInteger(n) && n > 0 && n <= BED_MAX ? n : 0;
}

/** The bed has bloomed with `n` flowers: the mark keeps the most there ever were. True when it changed. */
export function bloomBed(ws: WorldState, n: number, day: string): boolean {
  const most = Math.min(BED_MAX, Math.max(bedOf(ws), Math.round(n)));
  return most > 0 && setMark(ws, BED_MARK, String(most), day);
}

/** The stem with its leaf (green), and the head: a yellow middle and six petals (white, tinted by its instance). */
function flowerGeometries(): { stem: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const paint = (geo: THREE.BufferGeometry, color: string) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    g.deleteAttribute('uv');
    return g;
  };
  const stemH = FLOWER_H - 0.06;
  // a flower seen from the path a few metres off: a head as wide as a hand (0.3 m), tilted toward the viewer a little
  const stem = paint(new THREE.CylinderGeometry(0.02, 0.028, stemH, 5).translate(0, stemH / 2, 0), '#4fa83a');
  const leaf = paint(new THREE.SphereGeometry(0.09, 6, 4).scale(1, 0.25, 0.45).rotateZ(-0.5).translate(0.08, stemH * 0.4, 0), '#62bf48');
  const middle = paint(new THREE.SphereGeometry(0.055, 8, 5).scale(1, 0.6, 1).translate(0, stemH + 0.02, 0), '#ffd84a');
  const petals = Array.from({ length: 6 }, (_, i) => paint(new THREE.SphereGeometry(0.07, 6, 4).scale(1.25, 0.3, 0.65)
    .translate(0.1, 0, 0).rotateY((i / 6) * Math.PI * 2).rotateX(-0.35).translate(0, stemH, 0), '#ffffff'));
  const merged = (list: THREE.BufferGeometry[]) => { const g = mergeGeometries(list, false)!; list.forEach((x) => x.dispose()); return g; };
  // the middle is no petal: kept apart from the tint by being yellow in its own colour (the tint multiplies it toward the
  // petal colour - a warm middle in every flower)
  return { stem: merged([stem, leaf]), head: merged([middle, ...petals]) };
}

export interface FlowerBed {
  /** The task's butterflies `ids` (of `flies`) were counted: they fly to the bed, a flower opens under each as it lands. */
  fly(ids: readonly number[]): void;
  update(dt: number): void;
  /** For the walkthrough (?debug): the bed as it stands. */
  readonly debug: {
    state(): { mark: number; open: number; flying: number; flown: number; spots: { x: number; z: number }[] };
  };
}

/**
 * The bed of the world `ws`: its flowers open at once as many as its mark says, a butterfly over each. `flies` - the
 * world's butterflies, `groundY` - its ground, `day` - today (for the mark).
 */
export function createBed(scene: THREE.Scene, ws: WorldState, flies: Butterflies, groundY: (x: number, z: number) => number, scope: WorldScope,
  persist: () => void, day: () => string): FlowerBed {
  const { stem, head } = flowerGeometries();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const stems = new THREE.InstancedMesh(stem, mat, BED_MAX), heads = new THREE.InstancedMesh(head, mat, BED_MAX);
  stems.name = 'flowerbed-stems'; heads.name = 'flowerbed-heads';
  heads.userData.snowK = stems.userData.snowK = FLOWER_FROST; // a frost in the winter, its colours kept (src/game/snow.ts)
  for (const m of [stems, heads]) { m.count = 0; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; scene.add(m); }
  const white = new THREE.Color('#ffffff');
  for (let k = 0; k < BED_MAX; k++) { heads.setColorAt(k, new THREE.Color(BED_COLORS[k % BED_COLORS.length])); stems.setColorAt(k, white); }
  scope.own(() => { scene.remove(stems, heads); stem.dispose(); head.dispose(); mat.dispose(); });

  /** How open each flower is, 0..1; the flowers open in the order of their spots. */
  const open: number[] = Array.from({ length: BED_MAX }, () => 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const place = () => {
    let shown = 0;
    for (let k = 0; k < BED_MAX; k++) {
      if (open[k] <= 0) continue;
      const at = bedSpot(k), e = open[k] * open[k] * (3 - 2 * open[k]);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), k * 1.3);
      p.set(at.x, groundY(at.x, at.z), at.z);
      m.compose(p, q, s.set(e, e, e));
      stems.setMatrixAt(shown, m); heads.setMatrixAt(shown, m);
      heads.setColorAt(shown, new THREE.Color(BED_COLORS[k % BED_COLORS.length]));
      shown++;
    }
    stems.count = heads.count = shown;
    stems.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  };
  /** Over the flower k: where its butterfly lands, and the place a butterfly of the bed hovers round. */
  const over = (k: number, up: number) => { const at = bedSpot(k); return new THREE.Vector3(at.x, groundY(at.x, at.z) + up, at.z); };

  // a bed bloomed before: all its flowers open, a butterfly of its colour over each (one of the world's: no new draw)
  const kept = bedOf(ws);
  for (let k = 0; k < kept; k++) {
    open[k] = 1;
    const id = flies.add(over(k, 0).x, over(k, 0).z, 0.5, BED_COLORS[k % BED_COLORS.length], 1.1);
    flies.flies[id].home.copy(over(k, 0.9));
  }
  place();

  /** The flock on its way: each butterfly from where it was to its flower, then sitting on it while it opens. */
  let flock: { id: number; k: number; from: THREE.Vector3; t: number }[] = [];
  let flown = 0;
  return {
    fly(ids) {
      flock = ids.slice(0, BED_MAX).map((id, k) => ({ id, k, from: flies.flies[id].home.clone(), t: -k * 0.25 }));
      for (const f of flock) { flies.flies[f.id].r = 0.6; flies.flies[f.id].landed = false; }
    },
    update(dt) {
      if (!flock.length) return;
      let any = false;
      for (const f of flock) {
        const b = flies.flies[f.id];
        if (!b) continue;
        f.t += dt;
        const k = Math.min(1, Math.max(0, f.t) / FLIGHT_S), e = k * k * (3 - 2 * k);
        if (k < 1) {
          // over the trees on the way: an arc up and down, the roaming narrowing as she comes
          b.home.lerpVectors(f.from, over(f.k, FLOWER_H + 0.05), e);
          b.home.y += Math.sin(e * Math.PI) * 2.5;
          b.r = 0.6 * (1 - e);
          any = true;
          continue;
        }
        // landed on its flower: it opens under her, then she rises to hover over the bed
        const t = f.t - FLIGHT_S;
        if (t < OPEN_S) {
          b.landed = true; b.pos.copy(over(f.k, FLOWER_H * Math.max(0.3, open[f.k]) + 0.03));
          open[f.k] = Math.max(open[f.k], t / OPEN_S);
          any = true;
        } else if (b.landed) {
          open[f.k] = 1; b.landed = false; b.home.copy(over(f.k, 0.9)); b.r = 0.5;
          flown++;
        }
      }
      place();
      if (!any) {
        const n = flock.length;
        flock = [];
        if (bloomBed(ws, n, day())) persist();
      }
    },
    debug: {
      state: () => ({ mark: bedOf(ws), open: open.filter((o) => o >= 1).length, flying: flock.length, flown, spots: Array.from({ length: BED_MAX }, (_, k) => bedSpot(k)) }),
    },
  };
}
