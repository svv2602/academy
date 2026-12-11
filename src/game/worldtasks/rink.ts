import * as THREE from 'three';
import { randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { SpokenKey } from '../../ui/strings';
import type { WorldScope } from '../scope';
import type { Hint } from '../tasks/types';
import { hintOf } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { taskCore, type WorldTaskShow } from './core';
import { STEP, cellKey, type Cell, type Dir } from './winds';

/**
 * "The rink" played in the world (WORLD-36, docs/13-worlds.md; docs/worlds/world-6.md «Задания, разыгранные в мире»
 * item 6; the mechanics from the route of the winds, WORLD-23, ./winds.ts): a field of ice cells (4 × 4 on the lower
 * levels, 5 × 5 on the upper) with snowdrifts, ice holes and a fish; the penguin stands at its western edge, facing
 * east. A tap on a cell turns the arrow on it (none, east, south, west, north, none again); a tap on the "go" button
 * sends him: he slides straight on, turns where an arrow points, and slides until a snowdrift or the edge of the rink
 * stops him - stopped at the fish, it is solved. Stopped elsewhere, or into an ice hole, he gently comes back to his
 * place, the arrows staying where they are (no mistake is taken away). The number of arrows and of holes goes by the
 * level of «Закономерности», only read: the rink goes to no skill (the card WORLD-36). The hint: "look once more", then
 * the way lit cell by cell, then the next right arrow glowing (the route of the winds' ladder).
 *
 * The arrows placed are the task's middle (`progress`): closed and opened again, they are still there.
 *
 * Like every show of a task it draws no random numbers. It is the world's to open it, to wire the close button and to
 * call `update` in its frame.
 */

/** The field, the arrows of the way and the holes by the level of «Закономерности». `drifts`: the snowdrifts besides the one behind the fish. */
export const RINK_BY_LEVEL: Readonly<Record<number, { n: number; arrows: number; holes: number; drifts: number }>> = {
  1: { n: 4, arrows: 1, holes: 1, drifts: 1 },
  2: { n: 4, arrows: 2, holes: 2, drifts: 1 },
  3: { n: 5, arrows: 2, holes: 2, drifts: 2 },
  4: { n: 5, arrows: 3, holes: 3, drifts: 2 },
  5: { n: 5, arrows: 4, holes: 3, drifts: 2 },
};
export const rinkLevel = (level: number) => Math.min(5, Math.max(1, Math.round(level)));

export interface RinkSpec {
  level: number;
  /** The field is n × n cells. */
  n: number;
  /** Where the penguin starts, facing east. */
  start: Cell;
  /** The fish: he has to stop here. */
  fish: Cell;
  drifts: Cell[];
  holes: Cell[];
  /** The arrows of the way: where each lies and where it points, in the order he meets them. */
  solution: { cell: Cell; dir: Dir }[];
  /** The cells of that way, from the start to the fish. */
  path: Cell[];
}

export type SlideEnd = 'fish' | 'stop' | 'hole' | 'loop';
/**
 * The penguin's slide over the field with the arrows `arrows` ("x,z" -> heading): the cells he passes, and how it ends -
 * stopped at the fish, stopped elsewhere (a drift or the edge ahead), in an ice hole, or round and round.
 */
export function slide(spec: Pick<RinkSpec, 'n' | 'start' | 'fish' | 'drifts' | 'holes'>, arrows: ReadonlyMap<string, Dir>): { cells: Cell[]; end: SlideEnd } {
  const drift = new Set(spec.drifts.map(cellKey)), hole = new Set(spec.holes.map(cellKey));
  let at: Cell = spec.start, dir: Dir = 0;
  const cells: Cell[] = [at];
  for (let k = 0; k < spec.n * spec.n * 4; k++) {
    dir = arrows.get(cellKey(at)) ?? dir;
    const next: Cell = [at[0] + STEP[dir][0], at[1] + STEP[dir][1]];
    if (next[0] < 0 || next[1] < 0 || next[0] >= spec.n || next[1] >= spec.n || drift.has(cellKey(next))) {
      return { cells, end: cellKey(at) === cellKey(spec.fish) ? 'fish' : 'stop' };
    }
    at = next; cells.push(at);
    if (hole.has(cellKey(at))) return { cells, end: 'hole' };
  }
  return { cells, end: 'loop' };
}

/**
 * A field for `level`: a way of straight legs from the start on the western edge, heading east, turning a quarter at each
 * arrow, never crossing itself; the fish is its end, with a snowdrift right behind it (so he stops there). The holes lie
 * off the way, first straight ahead of its turns (where a missing arrow would take him); a few more drifts off the way.
 * With no arrow at all he never stops at the fish.
 */
export function generateRink(level: number, rng: Rng): RinkSpec {
  const l = rinkLevel(level), by = RINK_BY_LEVEL[l], n = by.n;
  const inside = (c: Cell) => c[0] >= 0 && c[1] >= 0 && c[0] < n && c[1] < n;
  for (let tries = 0; tries < 4000; tries++) {
    const start: Cell = [0, randInt(0, n - 1, rng)];
    const path: Cell[] = [start], seen = new Set([cellKey(start)]), solution: { cell: Cell; dir: Dir }[] = [];
    let at = start, dir: Dir = 0, ok = true;
    for (let s = 0; s <= by.arrows && ok; s++) {
      if (s > 0) { dir = ((dir + (rng() < 0.5 ? 1 : 3)) % 4) as Dir; solution.push({ cell: at, dir }); }
      const len = randInt(1, n - 1, rng);
      for (let i = 0; i < len; i++) {
        const next: Cell = [at[0] + STEP[dir][0], at[1] + STEP[dir][1]];
        if (!inside(next) || seen.has(cellKey(next))) { ok = false; break; }
        at = next; path.push(at); seen.add(cellKey(at));
      }
    }
    if (!ok) continue;
    const fish = at;
    // the drift behind the fish: inside the rink and off the way (the edge would stop him too, but a drift shows why)
    const behind: Cell = [fish[0] + STEP[dir][0], fish[1] + STEP[dir][1]];
    if (!inside(behind) || seen.has(cellKey(behind))) continue;
    const taken = new Set([...seen, cellKey(behind)]);
    const free = (c: Cell) => inside(c) && !taken.has(cellKey(c));
    // the holes: straight ahead of the turns first, then anywhere off the way
    const ahead: Cell[] = [];
    for (let i = 0; i < solution.length; i++) {
      const before = i === 0 ? 0 : solution[i - 1].dir, c = solution[i].cell, a: Cell = [c[0] + STEP[before][0], c[1] + STEP[before][1]];
      if (free(a) && !ahead.some((x) => cellKey(x) === cellKey(a))) ahead.push(a);
    }
    const rest: Cell[] = [];
    for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) { const c: Cell = [x, z]; if (free(c) && !ahead.some((a) => cellKey(a) === cellKey(c))) rest.push(c); }
    for (let i = rest.length - 1; i > 0; i--) { const j = randInt(0, i, rng); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const pool = [...ahead, ...rest];
    const holes = pool.slice(0, by.holes), drifts = [behind, ...pool.slice(by.holes, by.holes + by.drifts)];
    if (holes.length < by.holes || drifts.length < 1 + by.drifts) continue;
    const spec: RinkSpec = { level: l, n, start, fish, drifts, holes, solution, path };
    const arrows = new Map(solution.map((s) => [cellKey(s.cell), s.dir] as const));
    const right = slide(spec, arrows);
    if (right.end !== 'fish' || right.cells.length !== path.length || slide(spec, new Map()).end === 'fish') continue;
    return spec;
  }
  throw new Error(`no rink for level ${l}`);
}

/** The hint of the rink (LEARN-10): the route of the winds' ladder - "look once more", the way lit, the next arrow glowing. */
export const RINK_HINT: Hint = { rungs: [{ key: 'h_simon', steps: [] }, { key: 'h3_show', steps: [{ do: 'track' }] }, { key: 'h3_show', steps: [{ do: 'pulseNext' }] }] };
/** An ice cell, and a cell of the way on the second rung: warm, a path drawn on the ice. */
const ICE_COLOR = '#cfe6f5', WAY_COLOR = '#ffd98a';

export interface RinkPlace { x: number; z: number; y: number; facing: number }
export interface WorldRinkOptions {
  reach: number;
  scope: WorldScope;
  /** The arrows of a middle kept (`progress` of an earlier opening). */
  kept?: readonly number[];
  /** Said as he is sent. Unset: nothing. */
  launch?: () => void;
  /** Said when he stops off the fish or slips into a hole, before he comes back. Unset: nothing. */
  missed?: () => void;
  /** The arrows changed: the world keeps them (`progress`). */
  keep?: (progress: readonly number[]) => void;
  /** The prompt said as it opens (the world's own line); the shared one by default. */
  prompt?: SpokenKey;
  /**
   * The screen is held upright: the button lies in front of the field (the width is the tight side). Sideways it lies at
   * the side of the near row, so the field takes the height of the screen and stands out from under the cat's bubble.
   */
  upright?: boolean;
}
export interface WorldRink extends WorldTaskShow {
  readonly arrows: ReadonlyMap<string, Dir>;
  /** The penguin on the field now. */
  readonly slider: THREE.Object3D;
  /** Turns the arrow of `cell` once, as a tap on it does. */
  turn(cell: Cell): void;
  /** Sends him, as a tap on the button does. */
  go(): void;
}

const CELL = 0.8;          // m: a cell of the field (a finger on a phone: tools/world-pass.mjs MIN_TAP_PX)
const PER_CELL = 0.3;      // s of game time he takes a cell
const BUTTON_R = 0.34;     // m: the round red button that sends him
const ICE_Y = 0.12;
const LOOK_UP = 0.3;       // m the camera looks over the middle of the field on a screen held sideways        // m: the ice over the ground (a low platform of ice)
/** The deliberate wrong launches the walkthrough makes (the card's acceptance asks for one). */
export const WALK_MISTAKES = 1;

export function showRinkInWorld(scene: THREE.Scene, spec: RinkSpec, at: RinkPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldRinkOptions): WorldRink {
  const { n } = spec;
  const group = new THREE.Group();
  group.name = 'rink-field';
  group.position.set(at.x, at.y + ICE_Y, at.z); group.rotation.y = at.facing + Math.PI;
  // the cells in the group's frame: x across (east on the field), z away from the child (south on the field is toward her)
  const local = (c: Cell) => new THREE.Vector3((c[0] - (n - 1) / 2) * CELL, 0, (c[1] - (n - 1) / 2) * CELL);
  const world = (v: THREE.Vector3) => group.localToWorld(v.clone());
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mat = (color: string, o2: THREE.MeshStandardMaterialParameters = {}) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o2 }));
  const slab = new THREE.Mesh(own(new THREE.BoxGeometry(n * CELL + 0.3, 0.14, n * CELL + 0.3)), mat('#9cc3dc'));
  slab.position.y = -0.09; group.add(slab);
  const cellGeo = own(new THREE.BoxGeometry(CELL * 0.94, 0.04, CELL * 0.94));
  const cells = new Map<string, THREE.Mesh>();
  for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) {
    const c: Cell = [x, z], m = new THREE.Mesh(cellGeo, mat(ICE_COLOR, { emissive: '#ffc21a', emissiveIntensity: 0, roughness: 0.7 }));
    m.position.copy(local(c)); m.userData = { cell: c };
    group.add(m); cells.set(cellKey(c), m);
  }
  // the snowdrifts (a low mound of snow, a little blue - a white one blurs under the bloom), the ice holes, the fish
  const driftGeo = own(new THREE.SphereGeometry(CELL * 0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1)), driftMat = mat('#dde8f0', { roughness: 0.9 });
  for (const c of spec.drifts) { const m = new THREE.Mesh(driftGeo, driftMat); m.position.copy(local(c)).setY(0.02); m.castShadow = true; group.add(m); }
  const holeGeo = own(new THREE.CircleGeometry(CELL * 0.34, 16).rotateX(-Math.PI / 2)), holeMat = mat('#1f4f7a', { roughness: 0.85 });
  for (const c of spec.holes) { const m = new THREE.Mesh(holeGeo, holeMat); m.position.copy(local(c)).setY(0.03); group.add(m); }
  const fish = new THREE.Group();
  const fishMat = mat('#f08a2a', { emissive: '#f08a2a', emissiveIntensity: 0.15 });
  const fishBody = new THREE.Mesh(own(new THREE.SphereGeometry(CELL * 0.16, 10, 8).scale(1.6, 0.8, 0.7)), fishMat);
  const tail = new THREE.Mesh(own(new THREE.ConeGeometry(CELL * 0.1, CELL * 0.16, 4).rotateZ(Math.PI / 2)), fishMat);
  tail.position.x = -CELL * 0.3;
  fish.add(fishBody, tail); fish.position.copy(local(spec.fish)).setY(0.1); group.add(fish);
  // the penguin on the field: a little black-and-white figure (the world's resident stands by the rink)
  const slider = new THREE.Group();
  const pBody = new THREE.Mesh(own(new THREE.CapsuleGeometry(CELL * 0.14, CELL * 0.18, 4, 8)), mat('#2f3640'));
  pBody.position.y = CELL * 0.27;
  const belly = new THREE.Mesh(own(new THREE.SphereGeometry(CELL * 0.12, 8, 6).scale(0.8, 1.2, 0.6)), mat('#f4f4f0'));
  belly.position.set(0, CELL * 0.26, CELL * 0.08);
  slider.add(pBody, belly);
  // he faces east at his place (+x of the field)
  const place0 = () => { slider.position.copy(local(spec.start)).setY(0.02); slider.rotation.y = Math.PI / 2; };
  place0(); group.add(slider);
  // the arrows: a flat triangle on a cell, pointing where he will turn
  const arrowGeo = own(new THREE.ConeGeometry(CELL * 0.26, CELL * 0.5, 3).rotateZ(-Math.PI / 2).scale(1, 0.25, 1)), arrowMat = mat('#3b7be0');
  const arrowMeshes = new Map<string, THREE.Mesh>();
  const arrows = new Map<string, Dir>();
  const drawArrow = (key: string) => {
    const d = arrows.get(key), m0 = arrowMeshes.get(key);
    if (d === undefined) { if (m0) { group.remove(m0); arrowMeshes.delete(key); } return; }
    const m = m0 ?? new THREE.Mesh(arrowGeo, arrowMat);
    const [x, z] = key.split(',').map(Number) as [number, number];
    m.position.copy(local([x, z])).setY(0.05);
    m.rotation.y = -Math.atan2(STEP[d][1], STEP[d][0]);
    if (!m0) { group.add(m); arrowMeshes.set(key, m); }
  };
  const fixed = (c: Cell) => [spec.start, spec.fish, ...spec.drifts, ...spec.holes].some((x) => cellKey(x) === cellKey(c));
  if (o.kept) for (let i = 0; i + 2 < o.kept.length; i += 3) {
    const c: Cell = [o.kept[i], o.kept[i + 1]];
    if (!fixed(c) && c[0] >= 0 && c[1] >= 0 && c[0] < n && c[1] < n) { arrows.set(cellKey(c), (((o.kept[i + 2] % 4) + 4) % 4) as Dir); drawArrow(cellKey(c)); }
  }
  // the button that sends him: a round red one at the near edge
  const button = new THREE.Mesh(own(new THREE.CylinderGeometry(BUTTON_R - 0.02, BUTTON_R, 0.14, 16)), mat('#e8483c', { emissive: '#ffc21a', emissiveIntensity: 0 }));
  if (o.upright) button.position.set(0, 0.05, (n * CELL) / 2 + 0.5);
  else button.position.set(-((n * CELL) / 2 + 0.55), 0.05, ((n - 1) / 2) * CELL);
  group.add(button);
  scene.add(group);
  group.updateMatrixWorld(true);
  hooks.prompt(o.prompt ?? 'task_go_2');

  let time = 0, run: { cells: Cell[]; end: SlideEnd; t: number; back: number } | null = null, pulse: string | null = null, moves = 0;
  const busy = () => run !== null;
  const nextRight = () => spec.solution.find((s) => arrows.get(cellKey(s.cell)) !== s.dir) ?? null;
  let way = new Set<string>();
  const progress = () => [...arrows].flatMap(([k, d]) => [...k.split(',').map(Number), d]);
  const core = taskCore(o.scope, hooks, hintOf(RINK_HINT, null, {
    track: () => { way = new Set(spec.path.map(cellKey)); },
    pulseNext: () => { const s = nextRight(); pulse = s ? cellKey(s.cell) : null; },
  }), () => { scene.remove(group); for (const d of disposables) d.dispose(); });
  function turn(c: Cell) {
    if (!core.alive || busy() || fixed(c)) return;
    const key = cellKey(c), d = arrows.get(key);
    if (d === undefined) arrows.set(key, 0); else if (d === 3) arrows.delete(key); else arrows.set(key, (d + 1) as Dir);
    drawArrow(key); moves++;
    if (pulse === key && arrows.get(key) === spec.solution.find((s) => cellKey(s.cell) === key)?.dir) pulse = null;
    o.keep?.(progress());
  }
  function go() {
    if (!core.alive || busy()) return;
    const s = slide(spec, arrows);
    run = { ...s, t: time, back: -1 };
    o.launch?.();
    if (s.end === 'fish') { pulse = null; hooks.good(); core.solve((s.cells.length * PER_CELL + 0.5) * 1000); }
  }
  const targetsNow = () => {
    const out: { pos: THREE.Vector3; right: boolean; r?: number; cell?: Cell }[] = [];
    for (const [key, m] of cells) { const c = m.userData.cell as Cell; if (!fixed(c)) out.push({ pos: world(m.position), right: spec.solution.some((s) => cellKey(s.cell) === key), r: CELL / 2, cell: c }); }
    out.push({ pos: world(button.position), right: true, r: BUTTON_R });
    return out;
  };

  return {
    kind: 'rink', done: core.done, center: world(new THREE.Vector3(o.upright ? 0 : -0.35, 0, o.upright ? 0.3 : 0)), facing: at.facing, slider,
    get arrows() { return arrows; },
    // the frame hugs the slab and the button: with wider margins a far cell on the 5 × 5 field is under 48 px on a phone
    extent: o.upright ? { side: (n * CELL) / 2 + 0.15, depth: (n * CELL) / 2 + 0.7 } : { side: (n * CELL) / 2 + 0.55 + BUTTON_R, depth: (n * CELL) / 2 + 0.5 },
    // sideways the field stands lower on the screen, out from under the cat's bubble over its far row
    lookUp: o.upright ? 0 : LOOK_UP,
    // the fish and the drifts are to be seen (the bubble lies over none of them: tools/world-pass.mjs bubbleProblems)
    shown: () => [spec.fish, ...spec.drifts].map((c) => ({ pos: world(local(c).setY(0.15)), r: 0.2 })),
    turn, go,
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: ReturnType<typeof targetsNow>[number] | null = null, bd = o.reach;
      for (const t of targetsNow()) { const d = screenDist(t.pos); if (d < bd) { bd = d; best = t; } }
      if (best) { if (best.cell) turn(best.cell); else go(); }
      return true;
    },
    // the walkthrough's moves go through `turn` and `go`, a tap's handlers
    solve: () => {
      if (!core.alive) return;
      run = null; place0();
      for (const s of spec.solution) { let guard = 0; while (arrows.get(cellKey(s.cell)) !== s.dir && guard++ < 5) turn(s.cell); }
      for (const key of [...arrows.keys()]) if (!spec.solution.some((s) => cellKey(s.cell) === key)) { arrows.delete(key); drawArrow(key); }
      o.keep?.(progress());
      go();
    },
    wrong: () => {
      if (!core.alive || busy()) return false;
      // a launch that does not stop at the fish: the arrows as they are, or none if they make the way already
      if (slide(spec, arrows).end === 'fish') { for (const key of [...arrows.keys()]) { arrows.delete(key); drawArrow(key); } o.keep?.(progress()); }
      go();
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'rink', phase: core.phase, wrongs: core.wrongs, moves, rung: core.rung, progress: progress() }),
    reach: o.reach,
    targets: () => (core.alive && !busy() ? targetsNow().map(({ pos, right, r, cell }) => ({ pos, right, r, lit: !!cell && cellKey(cell) === pulse })) : []),
    progress,
    resume: (state) => { for (let i = 0; i + 2 < state.length; i += 3) { const key = cellKey([state[i], state[i + 1]]); arrows.set(key, (state[i + 2] % 4) as Dir); drawArrow(key); } },
    update: (t) => {
      time = t;
      if (run) {
        const k = (t - run.t) / PER_CELL, last = run.cells.length - 1;
        if (run.back < 0) {
          const i = Math.min(last, Math.floor(k)), f = Math.min(1, k - i);
          const a = local(run.cells[i]), b = local(run.cells[Math.min(last, i + 1)]);
          slider.position.lerpVectors(a, b, i >= last ? 0 : f).setY(0.02);
          // he faces where he slides
          if (i < last) slider.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
          // into a hole: he dips under the ice
          if (run.end === 'hole' && k >= last) slider.position.y = 0.02 - Math.min(0.3, (k - last) * 0.6);
          if (k >= last + (run.end === 'fish' ? 0 : 0.6)) {
            if (run.end === 'fish') run = null;
            else { run.back = t; o.missed?.(); void core.mistake(); }      // stopped off the fish, or a hole: back to his place
          }
        } else {
          const q = Math.min(1, (t - run.back) / 0.8);
          slider.position.lerpVectors(local(run.cells[last]), local(spec.start), q).setY(0.02 + Math.sin(q * Math.PI) * 0.2);
          if (q >= 1) { run = null; slider.rotation.y = Math.PI / 2; }
        }
      }
      fish.rotation.y = Math.sin(t * 2) * 0.3;
      for (const [key, m] of cells) {
        const mt = m.material as THREE.MeshStandardMaterial;
        mt.emissiveIntensity = key === pulse ? 0.5 + Math.sin(t * 6) * 0.3 : 0;
        mt.color.set(way.has(key) ? WAY_COLOR : ICE_COLOR);
      }
      (button.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + Math.sin(t * 3) * 0.1;
    },
  };
}
