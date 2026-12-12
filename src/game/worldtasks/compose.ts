/**
 * "The composition of a number" played in the world (WORLD-31, the requests of the seasons: the forest's «Ягоди» of the
 * summer, the sky's «Годівничка» of the winter - one show for both, the lead's word of 2026-12-12): two containers side
 * by side, the left one holding `a` things, the right one empty; over them the number of all there must be (`sum`).
 * Before them, toward the child, lie 2-4 tokens, each with a number: how many to put in the right container. A tap on
 * a token (by its distance on the screen) answers with its number: the right one hops into the empty container and
 * fills it with that many things, a wrong one rocks and stays (nothing is taken away); the course of a mistake and the
 * end are the frame's (./core.ts). "Equally" is the case `sum` = 2·`a`: the containers end with as many each.
 *
 * The description is the panel's missing addend (`tasks/missing.ts`, the skill «Склад числа»): "a + ? = sum", levels 1-5
 * (the numbers to 100 of levels 6-8 are no things to lie in a basket: they are played as level 5). Its hint is that
 * task's: the way said, then the count up (`countUp`) - things come into the empty container one by one with the next
 * number said (a + 1, a + 2 … sum), then they are counted again from one: that many were missing - then the right
 * token glows. The result goes to the composition of a number as the panel's would.
 *
 * What the containers and the things look like is the world's (`ComposeLook`: a basket and a berry in the forest, a
 * feeder and a grain in the sky), and so are the words of its hint (`hints`, one a rung as the reserve's `ownHints`).
 * Everything is ONE mesh - one draw call, no shadow (the sky's heaviest point has one call to spare): the parts are
 * merged into one buffer, rewritten only while something moves; the numbers are cells of one texture of digits on
 * square cards facing the child, drawn unlit, so they read in any light.
 *
 * Like every show of a task it draws no random numbers. It is the world's to open it, to wire the close button and to
 * call `update` in its frame.
 */
import * as THREE from 'three';
import type { Rng } from '../../core/rng';
import type { WorldScope } from '../scope';
import { missing, generate as generateMissing, type MissingSpec } from '../tasks/missing';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import type { SpokenKey } from '../../ui/strings';
import { taskCore, type WorldTaskShow } from './core';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { PALETTE } from '../../core/style';

/** The highest level the show plays: above it (numbers to 100) the things would not fit in a container. */
export const COMPOSE_TOP_LEVEL = 5;

/** A task of the show at the child's `level` of «Склад числа»: the panel's missing addend, levels over 5 played as 5. */
export function generateCompose(level: number, rng: Rng): MissingSpec {
  return generateMissing(Math.min(COMPOSE_TOP_LEVEL, Math.max(1, Math.round(level))), rng);
}

/**
 * What the containers and the things are, the world's own. Each geometry is built once, its colours in a `color`
 * attribute (as the packs of the seasons: ../season-things.ts), its foot at y = 0, its middle on the axis.
 */
export interface ComposeLook {
  /** A container (a basket, a feeder): its opening at `top`. */
  container(): THREE.BufferGeometry;
  /** One thing (a berry, a grain), about `thing` m across. */
  item(): THREE.BufferGeometry;
  /** m: where the things lie in a container, over its foot. */
  readonly top: number;
  /** m: the radius of the opening the things lie within. */
  readonly r: number;
  /** The colour of the round mat a token stands on (a leaf in the forest, a cloud in the sky). */
  readonly mat?: string;
}

/** A plain look (a wooden box, a red ball): the unit tests', and a world's until it has its own. */
export const PLAIN_LOOK: ComposeLook = {
  container: () => painted(new THREE.BoxGeometry(1.1, 0.4, 0.8).translate(0, 0.2, 0), '#b0703c'),
  item: () => painted(new THREE.IcosahedronGeometry(0.09, 0).translate(0, 0.09, 0), '#d9534a'),
  top: 0.4, r: 0.42,
};

/** A geometry in one colour (its `color` attribute). */
export function painted(g: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** Where the containers stand: their middle, and the direction the child looks at them (radians, 0 = +z). */
export interface ComposePlace { x: number; z: number; facing: number }

export interface WorldComposeOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a token on the screen, in pixels. */
  reach: number;
  /** The world's scope: the task's timer goes with the world. */
  scope: WorldScope;
  /** The containers and the things. */
  look: ComposeLook;
  /** The words of the hint, one a rung in order, the last kept for the rungs after it; none - the shared ones. */
  hints?: readonly SpokenKey[];
}

export interface WorldCompose extends WorldTaskShow {
  /** The one mesh of the show. */
  readonly mesh: THREE.Mesh;
  /** How many things lie in each container now: [left, right] (the right one's in the count up of the hint, too). */
  counts(): [number, number];
  /** The tokens, in the order of `options`: the number, where a tap on it is measured from, how bright (1 - as it is). */
  choices(): { n: number; pos: THREE.Vector3; glow: number; placed: boolean }[];
}

const SPREAD = 1.5;       // m between the middles of the two containers
const FRONT = 1.6;        // m from the containers to the tokens, toward the child
const GAP = 1.2;          // m between two tokens
const LABEL = 0.7;        // m: the size of a number (on a phone not smaller than a finger: tools/world-pass.mjs MIN_TAP_PX)
const SUM_LABEL = 0.8;    // m: the number of all, over the containers
const SUM_UP = 1.05;      // m over the containers' opening where it hangs
const TOKEN = 0.45;       // m: the radius of a token's mat - the size of the thing to tap (0.42 at a gap of 1.35: 47.8 px
                          // on a phone held upright, under the norm with its room - frames.test.ts, 2026-12-12)
const TOKEN_UP = 0.62;    // m: its number over the ground
const TAP_UP = 0.35;      // m over a token's foot where a tap on it is measured from
const HOP = 0.5;          // s of game time a token takes to hop into the container
const COUNT_STEP = 0.75;  // s between two things of the count up (the panel's 750 ms)
const LEAN = 0.35;        // rad a number's card leans back: the camera looks down at the task
const SLOTS = 10;         // the most things a container holds (a and the answer are 9 at most on level 5)

/**
 * The round card under a number: a warm cream under the bloom's threshold (src/core/renderer.ts, 0.9; linear luminance
 * ~0.72). The card is drawn unlit: the near-white #fff8e8 it was glowed at q2 into a blur that took the number with it
 * (the gate of 2026-12-12, the feeders of the Sky Islands). The number is in the game's ink, dark on light.
 */
export const CARD = '#e8dcc0';
// ---- the digits: one texture, a cell a number, cell 0 plain white (the parts without a number) ----
const COLS = 8, ROWS = 4, CELL = 128, TOP_NUMBER = 20;
let digits: THREE.Texture | null | undefined;
function digitsTexture(): THREE.Texture | null {
  if (digits !== undefined) return digits;
  const text = Array.from({ length: TOP_NUMBER + 1 }, (_, n) => String(n)).join('');
  digits = labelTexture(COLS * CELL, ROWS * CELL, canvasFont(700, 72), text, (x) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, CELL, CELL);
    for (let n = 0; n <= TOP_NUMBER; n++) {
      const i = n + 1, cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2;
      x.fillStyle = CARD; x.beginPath(); x.arc(cx, cy, 56, 0, Math.PI * 2); x.fill();
      x.fillStyle = PALETTE.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(n), cx, cy + 6);
    }
  });
  return digits;
}
/** The uv corner (u0, v0) and size of the cell of `n` (null: the plain white cell). */
function cellOf(n: number | null): [number, number, number, number] {
  const i = n === null ? 0 : Math.min(TOP_NUMBER, Math.max(0, n)) + 1;
  return [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS, 1 / COLS, 1 / ROWS];
}

/** A template part: non-indexed, with position, normal, color, uv and `aFlat` (1: unlit, a number's card). */
interface Template { pos: Float32Array; nor: Float32Array; col: Float32Array; uv: Float32Array; flat: number; n: number }
function template(g: THREE.BufferGeometry, cell: number | null = null, flat = 0): Template {
  const ng = g.index ? g.toNonIndexed() : g;
  if (!ng.getAttribute('normal')) ng.computeVertexNormals();
  const n = ng.getAttribute('position').count;
  const col = ng.getAttribute('color') ? new Float32Array((ng.getAttribute('color') as THREE.BufferAttribute).array) : new Float32Array(n * 3).fill(1);
  const [u0, v0, du, dv] = cellOf(cell);
  const uvSrc = cell !== null ? ng.getAttribute('uv') : null;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    if (uvSrc) uv.set([u0 + uvSrc.getX(i) * du, v0 + uvSrc.getY(i) * dv], i * 2);
    else uv.set([u0 + du * 0.5, v0 + dv * 0.5], i * 2);
  }
  const t = { pos: new Float32Array((ng.getAttribute('position') as THREE.BufferAttribute).array), nor: new Float32Array((ng.getAttribute('normal') as THREE.BufferAttribute).array), col, uv, flat, n };
  if (ng !== g) ng.dispose();
  return t;
}
/** A number's card: a square facing +z, its foot at its middle. */
const card = (n: number) => template(new THREE.PlaneGeometry(1, 1), n, 1);

/** One part of the scene: a template where it stands now, how bright (1 - as it is), whether it is drawn. */
interface Part { t: Template; m: THREE.Matrix4; bright: number; on: boolean }

export function showComposeInWorld(scene: THREE.Scene, spec: MissingSpec, at: ComposePlace, hooks0: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good' | 'number'>, o: WorldComposeOptions): WorldCompose {
  const st = missing.start(spec), { a, sum, options, answer } = spec.body;
  let rung = 0;
  const hooks = o.hints?.length ? { ...hooks0, hint: () => hooks0.hint(o.hints![Math.min(rung++, o.hints!.length - 1)]) } : hooks0;
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing);          // away from the child, toward the containers
  const sx = -Math.cos(at.facing), sz = Math.sin(at.facing);         // across, from the left
  const ground = (x: number, z: number) => o.groundY(x, z);
  const place = (side: number, front: number) => { const x = at.x + sx * side - fx * front, z = at.z + sz * side - fz * front; return new THREE.Vector3(x, ground(x, z), z); };
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.facing + Math.PI);   // a card faces the child
  const mat4 = (p: THREE.Vector3, s = 1, rock = 0, spin = 0, lean = 0) => {
    const q = turn.clone();
    if (lean) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean));
    if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
    if (rock) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rock));
    return new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s));
  };

  // the templates
  const containerT = template(o.look.container()), itemT = template(o.look.item());
  const matT = template(painted(new THREE.CylinderGeometry(TOKEN, TOKEN * 1.05, 0.06, 18).translate(0, 0.03, 0), o.look.mat ?? '#8fbf5a'));
  const STAKE = TOKEN_UP - LABEL * 0.45;   // the stake ends under the number's card, not through it
  const stakeT = template(painted(new THREE.CylinderGeometry(0.03, 0.035, STAKE, 6).translate(0, STAKE / 2, 0), '#8a6a4a'));

  // the places of the things in a container: rows over its opening, from the back
  const slot = (k: number) => {
    const row = Math.floor(k / 4), i = k % 4, inRow = Math.min(4, SLOTS - row * 4);
    const w = o.look.r * 1.5;
    return new THREE.Vector2(inRow > 1 ? (i / (inRow - 1) - 0.5) * w : 0, (row - 1) * o.look.r * 0.55);
  };
  const inside = (side: number, k: number) => { const c = place(side, 0), s = slot(k); return c.add(new THREE.Vector3(sx * s.x - fx * s.y, o.look.top, sz * s.x - fz * s.y)); };

  const parts: Part[] = [];
  const add = (t: Template, m: THREE.Matrix4, on = true): Part => { const p = { t, m, bright: 1, on }; parts.push(p); return p; };
  const L = -SPREAD / 2, R = SPREAD / 2;
  add(containerT, mat4(place(L, 0)));
  add(containerT, mat4(place(R, 0)));
  for (let k = 0; k < a; k++) add(itemT, mat4(inside(L, k), 1, 0, k * 1.7));
  // the right container: its things, shown when the answer lands (and one by one in the count up of the hint)
  const right: Part[] = Array.from({ length: SLOTS }, (_, k) => add(itemT, mat4(inside(R, k), 1, 0, k * 2.3), false));
  // the number of all, over the two
  const sumAt = place(0, 0).add(new THREE.Vector3(0, o.look.top + SUM_UP, 0));
  add(card(sum), mat4(sumAt, SUM_LABEL, 0, 0, -LEAN));
  // the count up of the hint: a number over each thing that comes, the count again from one after
  const counted: Part[] = Array.from({ length: SLOTS }, (_, k) => add(card(a + k + 1), mat4(inside(R, k).add(new THREE.Vector3(0, 0.35, 0)), 0.34, 0, 0, -LEAN), false));
  const recount: Part[] = Array.from({ length: SLOTS }, (_, k) => add(card(k + 1), mat4(inside(R, k).add(new THREE.Vector3(0, 0.35, 0)), 0.34, 0, 0, -LEAN), false));
  // the tokens: a round mat, a stake, a number over it
  const tokens = options.map((n, i) => {
    const foot = place((i - (options.length - 1) / 2) * GAP, FRONT);
    const mat = add(matT, mat4(foot)), stake = add(stakeT, mat4(foot)), label = add(card(n), mat4(foot.clone().setY(foot.y + TOKEN_UP), LABEL, 0, 0, -LEAN));
    return { n, foot, home: foot.clone(), mat, stake, label, placed: false };
  });

  // the one mesh: buffers for every part, written whole (a part off is written with no area)
  const total = parts.reduce((s, p) => s + p.t.n, 0);
  const geo = new THREE.BufferGeometry();
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3), U = new Float32Array(total * 2), F = new Float32Array(total);
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  geo.setAttribute('aFlat', new THREE.BufferAttribute(F, 1));
  const tex = digitsTexture();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, alphaTest: 0.5, roughness: 0.8, flatShading: false });
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aFlat;\nvarying float vFlat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = aFlat;');
    // a number's card is drawn unlit: its colours as they are, in the evening and the shade
    sh.fragmentShader = 'varying float vFlat;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, vFlat);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'compose-flat';
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'compose-task'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
  mesh.userData.noSnow = true;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  const write = () => {
    let o3 = 0, o2 = 0, o1 = 0;
    for (const p of parts) {
      const t = p.t;
      nm.getNormalMatrix(p.m);
      for (let i = 0; i < t.n; i++) {
        if (p.on) v.fromArray(t.pos, i * 3).applyMatrix4(p.m); else v.set(0, -1000, 0);
        v.toArray(P, o3);
        v.fromArray(t.nor, i * 3).applyMatrix3(nm).normalize().toArray(N, o3);
        C[o3] = Math.min(1, t.col[i * 3] * p.bright); C[o3 + 1] = Math.min(1, t.col[i * 3 + 1] * p.bright); C[o3 + 2] = Math.min(1, t.col[i * 3 + 2] * p.bright);
        U[o2] = t.uv[i * 2]; U[o2 + 1] = t.uv[i * 2 + 1];
        F[o1] = t.flat;
        o3 += 3; o2 += 2; o1++;
      }
    }
    for (const k of ['position', 'normal', 'color', 'uv', 'aFlat']) geo.getAttribute(k).needsUpdate = true;
    geo.computeBoundingSphere();
  };
  write();
  scene.add(mesh);

  // where the camera looks: between the tokens and the containers
  const center = place(0, FRONT / 2).add(new THREE.Vector3(0, 0.8, 0));
  hooks.prompt(spec.prompt);

  const hops = new Map<(typeof tokens)[number], { from: THREE.Vector3; to: THREE.Vector3; t: number }>();
  const rock = new Map<(typeof tokens)[number], number>();
  let counting: { t: number; said: number } | null = null, time = 0, dirty = false, shownRight = 0;
  let pulsing: (typeof tokens)[number] | null = null;
  const rightToken = () => tokens.find((k) => k.n === answer)!;
  const tapPoint = (k: (typeof tokens)[number]) => k.foot.clone().setY(k.foot.y + TAP_UP);
  const hint: ShownHint | null = hintOf(spec.hint, () => { pulsing = rightToken(); dirty = true; }, {
    countUp: () => { counting = { t: time, said: 0 }; dirty = true; },
  });
  const core = taskCore(o.scope, hooks, hint, () => {
    counting = null;
    scene.remove(mesh);
    geo.dispose(); material.dispose();
  });
  const stopCount = () => { counting = null; for (const p of [...counted, ...recount]) p.on = false; for (let k = 0; k < SLOTS; k++) right[k].on = k < shownRight; dirty = true; };

  function pick(k: (typeof tokens)[number]) {
    if (!core.alive || k.placed) return;
    const out = missing.answer(spec, st, k.n);
    if (out === 'ignored') return;
    if (out === 'wrong') { rock.set(k, -1); stopCount(); void core.mistake(); return; }   // a newer mistake stops the count (the panel's)
    k.placed = true;
    stopCount();
    hops.set(k, { from: k.foot.clone(), to: place(R, 0).add(new THREE.Vector3(0, o.look.top + 0.2, 0)), t: -1 });
    pulsing = null; dirty = true;
    hooks.good();
    core.solve(HOP * 1000 + 400);    // the token lands, the container fills, then the task ends
  }

  return {
    kind: 'compose', done: core.done, center, facing: at.facing, mesh,
    counts: () => [a, right.filter((p) => p.on).length],
    choices: () => tokens.map((k) => ({ n: k.n, pos: tapPoint(k), glow: k.mat.bright, placed: k.placed })),
    extent: {
      side: Math.max(SPREAD / 2 + o.look.r + 0.3, ((options.length - 1) / 2) * GAP + TOKEN) + 0.3,
      depth: FRONT / 2 + TOKEN + 0.6,
    },
    lookUp: 0.3,
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: (typeof tokens)[number] | null = null, bd = o.reach;
      for (const k of tokens) { if (k.placed) continue; const d = screenDist(tapPoint(k)); if (d < bd) { bd = d; best = k; } }
      if (best) pick(best);
      return true;
    },
    solve: () => pick(rightToken()),
    wrong: () => {
      if (!core.alive) return false;
      const k = tokens.find((x) => x.n !== answer && !x.placed);
      if (!k) return false;
      pick(k);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'compose', phase: core.phase, wrongs: core.wrongs, moves: rightToken().placed ? 1 : 0, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => (core.alive ? tokens.filter((k) => !k.placed).map((k) => ({ pos: tapPoint(k), right: k.n === answer, r: Math.max(TOKEN, LABEL / 2), lit: k === pulsing })) : []),
    shown: () => [{ pos: sumAt.clone(), r: SUM_LABEL / 2 }],
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      for (const [k, h] of hops) {
        if (h.t < 0) h.t = t;
        const q = Math.min(1, (t - h.t) / HOP);
        k.foot.lerpVectors(h.from, h.to, q).y += Math.sin(q * Math.PI) * 0.6;
        if (q >= 1) {
          hops.delete(k);
          k.mat.on = k.stake.on = k.label.on = false;
          shownRight = answer;
          for (let i = 0; i < SLOTS; i++) right[i].on = i < answer;
        }
        dirty = true;
      }
      for (const [k, r] of rock) {
        const t0 = r < 0 ? t : r;
        if (r < 0) rock.set(k, t);
        if (t - t0 >= 0.5) rock.delete(k);
        dirty = true;
      }
      // the count up: a thing a step into the right container with the next number, then the count again from one
      if (counting) {
        const step = Math.floor((t - counting.t) / COUNT_STEP), n = answer;
        const ups = Math.min(n, step + 1), again = step + 1 - n;
        for (let i = 0; i < SLOTS; i++) {
          const was = right[i].on;
          right[i].on = i < ups;
          counted[i].on = i < ups && again <= 0 && i === ups - 1;
          recount[i].on = again > 0 && i === again - 1 && i < n;
          if (right[i].on && !was) hooks.number(a + i + 1);
        }
        const said = Math.min(n, Math.max(0, again));
        if (said > counting.said) { counting.said = said; hooks.number(said); }
        if (again > n) stopCount();
        dirty = true;
      }
      if (pulsing) dirty = true;
      if (!dirty) return;
      dirty = false;
      for (const k of tokens) {
        const r = rock.get(k), ang = r !== undefined && r >= 0 ? (t - r < 0.5 ? Math.sin((t - r) * 30) * 0.2 * (1 - (t - r) / 0.5) : 0) : 0;
        const glow = k === pulsing ? 1.25 + Math.sin(t * 6) * 0.25 : 1;
        k.mat.m = mat4(k.foot, 1, ang); k.stake.m = mat4(k.foot, 1, ang);
        k.label.m = mat4(k.foot.clone().setY(k.foot.y + TOKEN_UP), LABEL, ang, 0, -LEAN);
        k.mat.bright = glow;
      }
      write();
    },
  };
}
