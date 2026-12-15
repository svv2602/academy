import * as THREE from 'three';
import { LANE } from '../../core/tuning';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import type { WorldState } from '../../core/save';
import { laneHold } from '../../game/lane-hold';

/**
 * The lanes of yellow stars (A5a, the customer's word of 2026-12-15: «простые жёлтые просто собираются по одной без
 * задания»): no task, one star each, laid in lines along the real paths between the residents, about LANE.stepM m apart, so
 * that running them boosted pays for the boost nearly. A lane taken grows again LANE.regrowS s of game time after its last
 * star was taken. Drawn in one call, and only when she is near one.
 */
export interface LaneDef { readonly id: string; readonly points: readonly (readonly [number, number])[] }

/** The five lanes of the fairy kingdom: the path to the unicorn, from him to the king of mushrooms, to the fox, to the queen, to the deer. */
export const LANES: readonly LaneDef[] = [
  { id: 'unicorn', points: [[0, 12], [1, 5], [3.5, -5], [4.5, -9]] },
  { id: 'mushking', points: [[1, -14], [-8, -17], [-16, -20]] },
  { id: 'fox', points: [[-3, 12], [-9, 11], [-12, 10.5]] },
  { id: 'queen', points: [[-4, -27], [-6, -35], [-8, -42], [-8, -50]] },
  { id: 'deer', points: [[9, -9], [16, -3], [23, 2], [27, 6]] },
];

/** The places of the stars of a lane: every `step` m along its line, from the first point. */
export function laneSpots(points: LaneDef['points'], step: number = LANE.stepM): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  let carry = 0;
  for (let i = 0; i < points.length; i++) {
    if (i === 0) { out.push({ x: points[0][0], z: points[0][1] }); continue; }
    const [ax, az] = points[i - 1], [bx, bz] = points[i], len = Math.hypot(bx - ax, bz - az);
    let d = step - carry;
    for (; d <= len + 1e-9; d += step) out.push({ x: ax + ((bx - ax) * d) / len, z: az + ((bz - az) * d) / len });
    carry = len - (d - step);
  }
  return out;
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

/** m: how near she takes a star; how near a lane must be for it to be drawn. */
const TAKE_R = 1.3, SHOW_R = 40;
/** m over the grass a star floats. */
const FLOAT = 0.8;

export function createStarLanes(g: Game, geo: THREE.BufferGeometry, scope: WorldScope, lanes: readonly LaneDef[] = LANES): StarLanes {
  const state = lanesOf(g.ws as LaneWorld);
  const all = lanes.flatMap((lane) => laneSpots(lane.points).map((p, i) => {
    const q = { x: p.x, z: p.z };
    g.ground.resolve(q, 0.6);
    return { lane: lane.id, i, pos: new THREE.Vector3(q.x, g.groundY(q.x, q.z) + FLOAT, q.z), taken: false };
  }));
  const mat = new THREE.MeshStandardMaterial({ color: '#ffd54a', emissive: '#ffb300', emissiveIntensity: 0.6, roughness: 0.35 });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, all.length));
  mesh.name = 'star-lanes';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  g.scene.add(mesh);
  scope.own(() => { g.scene.remove(mesh); mat.dispose(); mesh.dispose(); });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(0.7, 0.7, 0.7), none = new THREE.Vector3();
  return {
    open: () => all.filter((s) => !s.taken).map((s) => ({ x: s.pos.x, z: s.pos.z, lane: s.lane, i: s.i })),
    update: (dt, time, canMove) => {
      state.clock += dt;
      const hp = g.hero.root.position;
      let near = false;
      all.forEach((s, k) => {
        s.taken = takenOf(state, s.lane).includes(s.i);
        if (s.taken) { mesh.setMatrixAt(k, m4.compose(s.pos, q.identity(), none)); return; }
        const d = Math.hypot(s.pos.x - hp.x, s.pos.z - hp.z);
        if (d < SHOW_R) near = true;
        if (canMove && !laneHold.held && d < TAKE_R) {
          const l = (state.lanes[s.lane] ??= { at: state.clock, taken: [] });
          l.taken.push(s.i); l.at = state.clock; s.taken = true;
          g.addStars(1, s.pos.clone());
          mesh.setMatrixAt(k, m4.compose(s.pos, q.identity(), none));
          return;
        }
        s.pos.y = g.groundY(s.pos.x, s.pos.z) + FLOAT + 0.08 * Math.sin(time * 2 + k);
        mesh.setMatrixAt(k, m4.compose(s.pos, q.setFromAxisAngle(up, time * 1.8 + k), one));
      });
      mesh.visible = near && !g.busy;      // a talk or a task is on: the stars of the lanes do not float over its place
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
