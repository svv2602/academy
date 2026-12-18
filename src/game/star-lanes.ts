import * as THREE from 'three';
import { LANE } from '../core/tuning';
import type { Game } from './context';
import type { WorldScope } from './scope';
import type { WorldState } from '../core/save';
import { laneHold } from './lane-hold';

/**
 * The lanes of yellow stars (A5a, the customer's word of 2026-12-15: «простые жёлтые просто собираются по одной без
 * задания»): no task, one star each, laid in lines along the real paths between the residents, about LANE.stepM m apart, so
 * that running them boosted pays for the boost nearly. A lane taken grows again LANE.regrowS s of game time after its last
 * star was taken. Drawn in one call, and only when she is near one.
 */
export interface LaneDef {
  readonly id: string;
  readonly points: readonly (readonly [number, number])[];
  /** Places the stars keep clear of (a find, a secret, a mysterious star, a place of a task): a star that would stand within `r` m of one is not laid. */
  readonly skip?: readonly { x: number; z: number; r: number }[];
}

/** m: the heroine's talk reaches this far: no star of a lane stands nearer to a resident's place than this. */
export const TALK_CLEAR = 7;

/**
 * A lane along a path of the map (a line of points from one place to another): the path without its first `from` and its last
 * `to` m (the places of the residents at its ends), the places of `skip` kept clear. Nothing of the line left - null.
 */
export function laneAlong(id: string, path: readonly { x: number; z: number }[], o: { from?: number; to?: number; max?: number; skip?: LaneDef['skip'] } = {}): LaneDef | null {
  const from = o.from ?? TALK_CLEAR, to = o.to ?? TALK_CLEAR;
  const pts = path.map((p) => [p.x, p.z] as [number, number]);
  const cut = (line: [number, number][], d: number): [number, number][] => {
    let rest = d;
    for (let i = 1; i < line.length; i++) {
      const len = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (rest < len) { const t = rest / len; return [[line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t], ...line.slice(i)]; }
      rest -= len;
    }
    return [];
  };
  const head = cut(pts, from);
  const tail = cut([...head].reverse(), to).reverse();
  if (tail.length < 2) return null;
  // no more than `max` stars (the pay of a lane is the world's: LANE.maxStars of every lane): the line is cut where the last one stands
  const reach = ((o.max ?? LANE.maxStars) - 1) * LANE.stepM, out: [number, number][] = [tail[0]];
  let run = 0;
  for (let i = 1; i < tail.length; i++) {
    const len = Math.hypot(tail[i][0] - tail[i - 1][0], tail[i][1] - tail[i - 1][1]);
    if (run + len >= reach) { const t = (reach - run) / len; out.push([tail[i - 1][0] + (tail[i][0] - tail[i - 1][0]) * t, tail[i - 1][1] + (tail[i][1] - tail[i - 1][1]) * t]); break; }
    out.push(tail[i]); run += len;
  }
  return { id, points: out, skip: o.skip };
}

/** The places of the stars of a lane: every `step` m along its line, from the first point. */
export function laneSpots(points: LaneDef['points'], step: number = LANE.stepM, skip: LaneDef['skip'] = []): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  let carry = 0;
  for (let i = 0; i < points.length; i++) {
    if (i === 0) { out.push({ x: points[0][0], z: points[0][1] }); continue; }
    const [ax, az] = points[i - 1], [bx, bz] = points[i], len = Math.hypot(bx - ax, bz - az);
    let d = step - carry;
    for (; d <= len + 1e-9; d += step) out.push({ x: ax + ((bx - ax) * d) / len, z: az + ((bz - az) * d) / len });
    carry = len - (d - step);
  }
  return skip.length ? out.filter((p) => !skip.some((k) => Math.hypot(p.x - k.x, p.z - k.z) < k.r)) : out;
}

/** What the save keeps: the game seconds she has played here, and for each lane when its last star was taken and which were. */
export interface LanesState { clock: number; lanes: Record<string, { at: number; taken: number[] }> }
type LaneWorld = WorldState & { lanes?: LanesState };

/** The state of the world's lanes (made when read; a damaged one - made anew). */
export function lanesOf(ws: LaneWorld): LanesState {
  const l = ws.lanes;
  if (l && typeof l === 'object' && typeof l.clock === 'number' && l.lanes && typeof l.lanes === 'object') return l;
  return (ws.lanes = { clock: 0, lanes: {} });
}

/** The stars of a lane taken, forgotten once `LANE.regrowS` s of the clock have gone since the last. */
export function takenOf(state: LanesState, id: string): number[] {
  const l = state.lanes[id];
  if (!l) return [];
  if (state.clock - l.at >= LANE.regrowS) { delete state.lanes[id]; return []; }
  return l.taken;
}

export interface StarLanes {
  /** A frame: `dt` s of game time; a star is taken when she, free to move, walks into it. */
  update(dt: number, time: number, canMove: boolean): void;
  /** The places of the stars not taken now (the walkthrough). */
  open(): readonly { x: number; z: number; lane: string; i: number }[];
}

/** m: how near she takes a star; how near a lane must be for it to be drawn (a world with no call to spare draws it nearer: `showR`). */
const TAKE_R = 1.3, SHOW_R = 28;
/** m over the grass a star floats. */
const FLOAT = 0.8;

/**
 * The star of a lane: a five-pointed one, pressed out with a single bevel (about 80 triangles), as big as the model of the mysterious
 * star `like` (the coloured stars with a task keep the model). One geometry for every world: the model's ~700 triangles a star
 * cost the forest its budget (a world's draw counts every star near her).
 */
let lightStar: THREE.BufferGeometry | null = null;
export function lightGeometry(like: THREE.BufferGeometry): THREE.BufferGeometry {
  if (lightStar) return lightStar;
  like.computeBoundingBox();
  const size = like.boundingBox ? like.boundingBox.getSize(new THREE.Vector3()) : new THREE.Vector3(1, 1, 1);
  const R = Math.max(size.y, 0.001) / 2, r = R * 0.45, thick = R * 0.35, bevel = R * 0.12;
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r : R;
    if (i === 0) shape.moveTo(Math.cos(a) * d, Math.sin(a) * d); else shape.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSegments: 1, bevelSize: bevel, bevelThickness: bevel, steps: 1 });
  geo.translate(0, 0, -thick / 2);
  lightStar = geo;
  return geo;
}

export function createStarLanes(g: Game, geo: THREE.BufferGeometry, scope: WorldScope, lanes: readonly LaneDef[], showR: number = SHOW_R): StarLanes {
  const state = lanesOf(g.ws as LaneWorld);
  const all = lanes.flatMap((lane) => laneSpots(lane.points, LANE.stepM, lane.skip).map((p, i) => {
    const q = { x: p.x, z: p.z };
    g.ground.resolve(q, 0.6);
    return { lane: lane.id, i, pos: new THREE.Vector3(q.x, g.groundY(q.x, q.z) + FLOAT, q.z), taken: false };
  }));
  const mat = new THREE.MeshStandardMaterial({ color: '#ffd54a', emissive: '#ffb300', emissiveIntensity: 0.6, roughness: 0.35 });
  const mesh = new THREE.InstancedMesh(lightGeometry(geo), mat, Math.max(1, all.length));
  mesh.name = 'star-lanes';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  g.scene.add(mesh);
  scope.own(() => { g.scene.remove(mesh); mat.dispose(); mesh.dispose(); });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), grow = new THREE.Vector3();
  return {
    open: () => all.filter((s) => !s.taken).map((s) => ({ x: s.pos.x, z: s.pos.z, lane: s.lane, i: s.i })),
    update: (dt, time, canMove) => {
      state.clock += dt;
      const hp = g.hero.root.position;
      // only the stars near her, the ones not taken, are drawn (the first `n` instances): the triangles of a lane's star count for a
      // world's budget only where she can see it
      let n = 0;
      all.forEach((s, k) => {
        s.taken = takenOf(state, s.lane).includes(s.i);
        if (s.taken) return;
        const d = Math.hypot(s.pos.x - hp.x, s.pos.z - hp.z);
        if (canMove && !laneHold.held && d < TAKE_R) {
          const l = (state.lanes[s.lane] ??= { at: state.clock, taken: [] });
          l.taken.push(s.i); l.at = state.clock; s.taken = true;
          g.addStars(1, s.pos.clone());
          return;
        }
        if (d >= showR) return;
        s.pos.y = g.groundY(s.pos.x, s.pos.z) + FLOAT + 0.08 * Math.sin(time * 2 + k);
        // a star grows in over the last metres of the showing reach: it does not pop out of the air in front of her when she runs
        grow.setScalar(0.7 * Math.min(1, (showR - d) / Math.min(6, showR / 2)));
        mesh.setMatrixAt(n++, m4.compose(s.pos, q.setFromAxisAngle(up, time * 1.8 + k), grow));
      });
      mesh.count = n;
      mesh.visible = n > 0 && !g.busy;      // a talk or a task is on: the stars of the lanes do not float over its place
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
