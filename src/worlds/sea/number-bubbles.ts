/**
 * "How many?" answered in the water (WORLD-31, the requests of the seasons of the sea): what is asked about swims or
 * lies before her (`things`, the caller's), and in front of it 2-4 bubbles with numbers. A tap on a bubble answers with
 * its number: the right one swells and the task ends, a wrong one rocks and stays (nothing is taken away). A tap on a
 * thing marks it, as the card's counting by touch does. The hint goes by the rungs of the description: the way said
 * only, then the things lit one by one, then the right bubble pulses.
 *
 * A question may begin with a search (`AskedThings.search`, the autumn's things of the crab): the things lie before her
 * first, a tap takes a wanted one, and the bubbles come once all of them are found.
 *
 * Like every show of a task it draws no random numbers: the answer and the choices are the caller's.
 */
import * as THREE from 'three';
import { numberTexture } from '../../core/canvas-text';
import type { WorldScope } from '../../game/scope';
import { hintOf, type ShownHint } from '../../game/taskviews/flow';
import type { TaskHooks } from '../../game/taskviews/panel';
import type { Hint } from '../../game/tasks/types';
import type { Key } from '../../ui/strings';
import { taskCore, type WorldTaskShow } from '../../game/worldtasks/core';

/** Where the things lie and the direction the child looks across them, in radians. */
export interface BubblesPlace { x: number; z: number; facing: number }

/** What the question is about: its objects in the frame of the place (+x the child's left, +z away from her), y from the floor. */
export interface AskedThings {
  readonly object: THREE.Object3D;
  /** Where each thing is, in the object's frame: a tap near one marks it. */
  readonly at: readonly THREE.Vector3[];
  /** Half the width they take across the view, and half the depth, m. */
  readonly extent: { side: number; depth: number };
  /** Lights the `i`-th alone (the hint counts them), null - none. */
  light(i: number | null): void;
  mark(i: number): void;
  update(t: number): void;
  dispose(): void;
  /** Things to be found before the question is asked; none - it is asked at once. */
  readonly search?: Search;
}

/** A search before the question, in the frame of the place as `AskedThings.at`. */
export interface Search {
  readonly at: readonly THREE.Vector3[];
  /** How big each of them is for a finger, m. */
  readonly r: number;
  /** The `i`-th is one looked for. */
  wanted(i: number): boolean;
  /** The `i`-th is taken already. */
  taken(i: number): boolean;
  /** Takes a wanted one. */
  take(i: number): void;
  /** A touch on one that is not looked for. */
  rock(i: number): void;
  /** The hint: the `i`-th pulses alone, null - none. */
  pulse(i: number | null): void;
  /** Every wanted one is found (the rest are put away by the caller). */
  done(): boolean;
}

/** A zero among the choices gives way to the next number over the largest: there is something to count. */
export const noZero = (choices: number[]) => (choices[0] === 0 ? [...choices.slice(1), choices[choices.length - 1] + 1] : choices);

export interface BubblesSpec {
  readonly kind: string;
  readonly prompt: Key;
  readonly hint: Hint | null;
  readonly options: readonly number[];
  readonly answer: number;
  /** Where the hint's "count on" starts (the things already counted); 0 - from the first. */
  readonly countedFrom?: number;
}

export interface BubblesOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a bubble or a thing on the screen, in pixels. */
  reach: number;
  scope: WorldScope;
}

export const BUBBLE_R = 0.35;         // m: a bubble, for a finger
const GAP = 0.9;                      // m between two bubbles
const NEAR = 1.5;                     // m the bubbles are nearer to her than the things
const UP = 0.75;                      // m over the floor
const LABEL = 0.7;                    // m: the sprite of a number
/** A number's white card as it is blurs over the bloom's threshold this close to the camera: held under it. */
const LABEL_TINT = '#d4d4d4';
const END = 0.6;                      // s of game time the right bubble swells before the task ends
const STEP = 0.45;                    // s the hint stays on one thing

export function showNumberBubblesInWorld(scene: THREE.Scene, spec: BubblesSpec, things: AskedThings, at: BubblesPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: BubblesOptions) {
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing);
  const floor = o.groundY(at.x, at.z);
  const group = new THREE.Group();
  group.position.set(at.x, floor, at.z);
  group.rotation.y = at.facing;
  group.add(things.object);
  group.updateMatrixWorld(true);

  const glassGeo = new THREE.SphereGeometry(BUBBLE_R + 0.05, 16, 12);
  const textures: THREE.Texture[] = [], materials: THREE.Material[] = [];
  const bubbles = spec.options.map((n, i) => {
    // from her left to her right, the smallest first: her left is +x of the frame
    const b = new THREE.Group();
    b.position.set(((spec.options.length - 1) / 2 - i) * GAP, UP, -NEAR);
    const glass = new THREE.MeshStandardMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.35, roughness: 0.2, depthWrite: false });
    materials.push(glass);
    b.add(new THREE.Mesh(glassGeo, glass));
    const tex = numberTexture(n);
    if (tex) {
      textures.push(tex);
      const m = new THREE.SpriteMaterial({ map: tex, color: LABEL_TINT, depthTest: false, toneMapped: false, fog: false });
      materials.push(m);
      const label = new THREE.Sprite(m);
      label.scale.setScalar(LABEL); label.renderOrder = 2;
      b.add(label);
    }
    b.userData = { n };
    group.add(b);
    return b;
  });
  scene.add(group);
  group.updateMatrixWorld(true);
  const search = things.search;
  const searching = () => search !== undefined && !search.done();
  // the question is asked, its bubbles come: at once, or when the last thing looked for is found
  let asked = false, round = 0, found: number | null = null;    // the thing of the search the hint pulses
  const ask = () => {
    if (asked || searching()) return;
    asked = true;
    for (const b of bubbles) b.visible = true;
    hooks.prompt(spec.prompt);
  };
  for (const b of bubbles) b.visible = false;
  ask();

  let pulse: THREE.Group | null = null, counting: { t: number; from: number } | null = null, rock: { b: THREE.Group; t: number } | null = null, won: { b: THREE.Group; t: number } | null = null, time = 0;
  const count = () => { counting = { t: time, from: 0 }; };
  const asking: ShownHint | null = hintOf(spec.hint, () => { pulse = bubbles.find((b) => b.userData.n === spec.answer) ?? null; }, {
    countAloud: count,
    takeToTen: count,
    takeTens: count,
    countOn: () => { counting = { t: time, from: spec.countedFrom ?? 0 }; },
  });
  // while she searches, a slip is answered by one of the things looked for; the rungs of the question start at it
  const next = () => (search ? search.at.findIndex((_, i) => search.wanted(i) && !search.taken(i)) : -1);
  const hint: ShownHint = {
    key: (r) => (searching() ? null : asking?.key(r - round) ?? null),
    show: (r) => { if (searching()) { found = next(); search!.pulse(found); } else asking?.show(r - round); },
  };
  const core = taskCore(o.scope, hooks, hint, () => {
    scene.remove(group);
    things.dispose();
    glassGeo.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  });

  let answered = false, moves = 0;
  const findAt = (i: number) => things.object.localToWorld(search!.at[i].clone());
  function take(i: number) {
    if (!core.alive || !searching() || search!.taken(i)) return;
    if (!search!.wanted(i)) { search!.rock(i); void core.mistake(); return; }
    found = null;
    search!.pulse(null);
    search!.take(i);
    moves++;
    hooks.good();
    if (!searching()) { round = core.wrongs; ask(); }
  }
  function pick(b: THREE.Group) {
    if (!core.alive || answered || !asked) return;
    if (b.userData.n !== spec.answer) { rock = { b, t: -1 }; void core.mistake(); return; }
    answered = true; moves++; pulse = null; counting = null; things.light(null);
    won = { b, t: -1 };
    hooks.good();
    core.solve(END * 1000);
  }
  const posOf = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
  const thingPos = (i: number) => things.object.localToWorld(things.at[i].clone());
  const open = () => core.alive && !answered;

  const cz = -NEAR / 2;
  const show: WorldTaskShow = {
    kind: spec.kind, done: core.done, facing: at.facing, lookUp: 0.35,
    center: new THREE.Vector3(at.x + fx * cz, floor + 0.8, at.z + fz * cz),
    extent: {
      side: Math.max(things.extent.side, ((spec.options.length - 1) / 2) * GAP + BUBBLE_R) + 0.2,
      depth: Math.max(things.extent.depth - cz, NEAR + cz + BUBBLE_R) + 0.2,
    },
    tap: (screenDist) => {
      if (!core.alive) return false;
      if (searching()) {
        let at = -1, near = o.reach;
        search!.at.forEach((_, i) => { if (search!.taken(i)) return; const d = screenDist(findAt(i)); if (d < near) { near = d; at = i; } });
        if (at >= 0) take(at);
        return true;
      }
      let best: THREE.Group | null = null, bd = o.reach;
      for (const b of bubbles) { const d = screenDist(posOf(b)); if (d < bd) { bd = d; best = b; } }
      if (best) { pick(best); return true; }
      let near = -1;
      things.at.forEach((_, i) => { const d = screenDist(thingPos(i)); if (d < bd) { bd = d; near = i; } });
      if (near >= 0 && open()) things.mark(near);
      return true;
    },
    reach: o.reach,
    solve: () => {
      search?.at.forEach((_, i) => { if (search.wanted(i)) take(i); });
      const b = bubbles.find((x) => x.userData.n === spec.answer);
      if (b) pick(b);
    },
    wrong: () => {
      if (searching()) {
        const i = search!.at.findIndex((_, k) => !search!.wanted(k) && !search!.taken(k));
        if (!core.alive || i < 0) return false;
        take(i);
        return true;
      }
      const b = bubbles.find((x) => x.userData.n !== spec.answer);
      if (!open() || !b) return false;
      pick(b);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: spec.kind, phase: core.phase, wrongs: core.wrongs, moves, rung: core.rung, progress: [] }),
    targets: () => {
      if (!open()) return [];
      if (searching()) return search!.at.flatMap((_, i) => (search!.taken(i) ? [] : [{ pos: findAt(i), right: search!.wanted(i), r: search!.r, lit: i === found }]));
      return bubbles.map((b) => ({ pos: posOf(b), right: b.userData.n === spec.answer, r: BUBBLE_R, lit: b === pulse }));
    },
    // the round cards of the numbers, in the order of `targets()`: seen whole, none before another
    shown: () => (open() && asked ? bubbles.map((b) => ({ pos: posOf(b), r: (LABEL * 56) / 128 })) : []),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      things.update(t);
      if (counting) {
        const i = counting.from + Math.floor((t - counting.t) / STEP);
        const on = i >= things.at.length ? null : i;
        things.light(on);
        if (on === null) counting = null;
      }
      for (const [i, b] of bubbles.entries()) {
        b.position.y = UP + Math.sin(t * 1.7 + i) * 0.04;
        b.scale.setScalar(b === pulse ? 1 + 0.16 * (0.5 + 0.5 * Math.sin(t * 6)) : 1);
        b.position.x = ((bubbles.length - 1) / 2 - i) * GAP;
      }
      if (rock) {
        if (rock.t < 0) rock.t = t;
        const k = t - rock.t;
        if (k < 0.5) rock.b.position.x += Math.sin(k * 30) * 0.09 * (1 - k / 0.5);
        else rock = null;
      }
      if (won) {
        if (won.t < 0) won.t = t;
        won.b.scale.setScalar(1 + 0.35 * Math.min(1, (t - won.t) / END));
      }
    },
  };
  return show;
}
