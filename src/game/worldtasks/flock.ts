/**
 * "The flock" played in the world (WORLD-31, the requests of the seasons of the Sky Islands: the spring's «Шпаківня»,
 * the autumn's «Відліт птахів» - one show, the one the other way round). A perch before the child - rails one behind and
 * over another, five birds on each - and a flock over it in the air, its rows of five each a little wedge.
 *
 * - `add` (the spring): a wedge of `a` birds flies in, counted aloud, and goes into the birdhouse by the perch, its
 *   number left on a card over it; then `b` more come from afar and land on the perch, one after another, in a colour
 *   of their own - how many came in all? The answer is never a group in sight (the `a` are in the house).
 * - `sub` (the autumn): a wedge of `total` birds flies over it, counted aloud, its number left on a card where it flew;
 *   the last `gone` come down and land on the perch, the rest fly on, out of sight - how many flew on? The answer is
 *   never a number in sight: the birds that flew on are gone, and as many never land as fly on (the lead's check of
 *   2026-12-13: with both groups in sight the child counted the flyers and took nothing away).
 *
 * Before them, toward the child, lie 2-4 tokens, each with a number. A tap on a token (by its distance on the screen)
 * answers with its number: the right one hops onto the perch and glows, a wrong one rocks and stays (nothing is taken
 * away); the course of a mistake and the end are the frame's (./core.ts).
 *
 * The description is the panel's (`tasks/add.ts`, `tasks/sub.ts`), levels 1-5 (the numbers to 100 of levels 6-8 are no
 * birds to count one by one: they are played as level 5). Its hint is that task's: the line of the rung, then its steps -
 * a number over each bird of the count, one a step (the panel's 750 ms), the number said: in the spring the birds of the
 * house come out to their places in the wedge and all are counted (`countAloud`), or the newcomers on from `a` (`countOn`,
 * `fillTen`); in the autumn the birds that flew on come back to their
 * places in the wedge and are counted - from 1 (`countAloud`), on from those on the perch (`countOn`, `takeToTen`); the
 * last rung - the right token glows.
 *
 * What a bird and the perch look like is the world's (`FlockLook`). Everything is ONE mesh (./parts-mesh.ts): one draw
 * call, no shadow - the sky's heaviest point has one call to spare.
 *
 * Like every show of a task it draws no random numbers. It is the world's to open it, to wire the close button and to
 * call `update` in its frame.
 */
import * as THREE from 'three';
import type { Rng } from '../../core/rng';
import type { WorldScope } from '../scope';
import { add, generate as generateAdd, type AddSpec } from '../tasks/add';
import { generate as generateSub, sub, type SubSpec } from '../tasks/sub';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import type { Key, SpokenKey } from '../../ui/strings';
import { taskCore, type WorldTaskShow } from './core';
import { TOP_NUMBER, card, painted, partsMesh, template, tinted, type Part, type Template } from './parts-mesh';

/** The highest level the show plays: above it (numbers to 100) the birds would not fit on the perch. */
export const FLOCK_TOP_LEVEL = 5;

export type FlockKind = 'add' | 'sub';
export type FlockSpec = AddSpec | SubSpec;

/** A task of the show at the child's `level` of «Додавання» or «Віднімання»: the panel's, levels over 5 played as 5. */
export function generateFlock(kind: FlockKind, level: number, rng: Rng): FlockSpec {
  // (the spring's `a` and `b` are at least 1 at every level: the house and the perch are never empty)
  const l = Math.min(FLOCK_TOP_LEVEL, Math.max(1, Math.round(level)));
  if (kind === 'add') return generateAdd(l, rng);
  // as many landing as flying on would let the perch's birds tell the answer: another task of the level
  for (let i = 0; ; i++) { const s = generateSub(l, rng); if (s.body.total !== 2 * s.body.gone || i >= 50) return s; }
}

/** What a bird and the perch are, the world's own: each geometry built once, its colours in a `color` attribute, its foot at y = 0. */
export interface FlockLook {
  /** A bird sitting, its front +z (it faces the child). */
  bird(): THREE.BufferGeometry;
  /** The colour the birds of the other group are tinted with (the newcomers of the spring, those landed in the autumn). */
  readonly other: string;
  /** The colour of a rail of the perch. */
  readonly rail: string;
  /** The colour of the round mat a token stands on. */
  readonly mat: string;
  /** The spring's birdhouse: its walls and its roof (none - a plain wood and red). */
  readonly house?: { readonly wall: string; readonly roof: string };
}

/** A plain look (a blue cone for a bird): the unit tests', and a world's until it has its own. */
export const PLAIN_FLOCK: FlockLook = {
  bird: () => painted(new THREE.ConeGeometry(0.12, 0.3, 6).translate(0, 0.15, 0), '#ffffff'),
  other: '#ffd2a0', rail: '#8a5a3a', mat: '#8fa3d9',
};

/** Where the perch stands: its middle, and the direction the child looks at it (radians, 0 = +z). */
export interface FlockPlace { x: number; z: number; facing: number }

export interface WorldFlockOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a token on the screen, in pixels. */
  reach: number;
  /** The world's scope: the task's timer goes with the world. */
  scope: WorldScope;
  look: FlockLook;
  /** The words of the hint, one a rung in order, the last kept for the rungs after it; none - the panel's. */
  hints?: readonly SpokenKey[];
  /** The question the task asks, the world's own (what its resident asks); none - the panel's. */
  question?: Key;
}

export interface WorldFlock extends WorldTaskShow {
  readonly mesh: THREE.Mesh;
  /** How many birds end on the perch and how many out of sight (the spring's in the house, the autumn's flown on). */
  counts(): { perch: number; air: number };
  /** How many birds are drawn now. */
  inSight(): number;
  /** Whether every bird of the start has come to its place. */
  settled(): boolean;
  /** The tokens, in the order of `options`: the number, where a tap on it is measured from, how bright (1 - as it is). */
  choices(): { n: number; pos: THREE.Vector3; glow: number; placed: boolean }[];
  /** The numbers shown over the birds now (the count of the hint), in the order they were said. */
  counted(): number[];
}

export const ROW = 5;          // birds on a rail, in a row of the air
const SCALE = 2.2;             // a bird of the look, bigger: 18 of them counted one by one on a phone held upright
const STEP = 0.8;              // m between two birds of a row
const RAIL_BACK = 0.62;        // m between two rails, away from the child
const RAIL_UP = 0.3;           // m one rail stands over the one before it
const RAIL_H = 0.35;           // m: the first rail over the ground
const AIR_UP = 0.7;            // m: the first row of the air over the first rail (higher, it went under the question's
                               // scroll at the top of the screen - 2026-12-13)
const AIR_OFF = 1.0;           // m behind the last rail where the first row of the air flies
const AIR_BACK = 0.35;         // m between two rows of the air (they stack up more than back: a deep show leaves its tokens out of the frame)
const AIR_RISE = 0.5;          // m one row of the air flies over the one before it
const WEDGE = 0.22;            // m a bird of a row of the air flies behind its neighbour nearer the middle
const FRONT = 1.9;             // m from the first rail to the tokens, toward the child
const GAP = 1.2;               // m between two tokens
const LABEL = 0.7;             // m: the size of a token's number
const COUNT_LABEL = 0.42;      // m: a number of the count over a bird
const TOKEN = 0.52;            // m: the radius of a token's mat
const TOKEN_UP = 0.62;         // m: its number over the ground
const TAP_UP = 0.35;           // m over a token's foot where a tap on it is measured from
const HOP = 0.5;               // s a token takes to hop onto the perch
const FLY = 1.3;               // s a bird takes from the air to the perch, or back
const NEXT = 0.3;              // s between two birds setting off
const START = 0.6;             // s before the first sets off: the flock seen as it was
const WEDGE_STEP = 0.5;        // s between two numbers of the count of the autumn's wedge before it splits
const AWAY = 2.4;              // s a bird flying on takes to leave the sight
const AWAY_BACK = 16;          // m it flies away from the child, and up
const AWAY_UP = 6;
const TOTAL_LABEL = 0.6;       // m: the card of the wedge's number
const COUNT_STEP = 0.75;       // s between two numbers of the count (the panel's 750 ms)
const LEAN = 0.35;             // rad a number's card leans back: the camera looks down at the task
const RAILS = 4;               // rails of the perch: 20 birds at most (levels 4 and 5: 19)
const INTO = 1.2;              // s a bird of the spring's wedge takes to the hole of the house
const INTO_NEXT = 0.15;        // s between two of them setting off
const HOUSE_SIDE = 0.4;        // m the birdhouse stands beyond the right end of the perch
const HOUSE_POST = 0.75;       // m: its post; the box over it
const HOUSE = { w: 0.5, h: 0.5, d: 0.45 };
const COME = 8;                // m afar, behind and over the wedge, a newcomer of the spring comes from

export function showFlockInWorld(scene: THREE.Scene, spec: FlockSpec, at: FlockPlace, hooks0: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good' | 'number'>, o: WorldFlockOptions): WorldFlock {
  const isAdd = spec.type === 'add';
  const { options, answer } = spec.body;
  // the wedge counted first in the air (the autumn's whole flock, the spring's `a`) and the birds that end on the perch
  const inAir = isAdd ? spec.body.a : spec.body.total, moving = isAdd ? spec.body.b : spec.body.gone;
  let rung = 0;
  const hooks = o.hints?.length ? { ...hooks0, hint: () => hooks0.hint(o.hints![Math.min(rung++, o.hints!.length - 1)]) } : hooks0;
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing);          // away from the child, toward the perch
  const sx = -Math.cos(at.facing), sz = Math.sin(at.facing);         // across, from the left
  const ground = (x: number, z: number) => o.groundY(x, z);
  const baseY = ground(at.x, at.z);
  /** A point `side` across, `back` away from the child (negative: toward it), `up` over the perch's foot. */
  const point = (side: number, back: number, up: number) => new THREE.Vector3(at.x + sx * side + fx * back, baseY + up, at.z + sz * side + fz * back);
  const onGround = (side: number, front: number) => { const x = at.x + sx * side - fx * front, z = at.z + sz * side - fz * front; return new THREE.Vector3(x, ground(x, z), z); };
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.facing + Math.PI);   // a thing faces the child
  const mat4 = (p: THREE.Vector3, s = 1, rock = 0, lean = 0, pitch = 0) => {
    const q = turn.clone();
    if (lean || pitch) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean + pitch));
    if (rock) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rock));
    return new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s));
  };

  // the rails of the perch: as many as the birds on it at the end need; the air flies behind the last of them
  const rails = Math.min(RAILS, Math.max(1, Math.ceil(moving / ROW)));
  const airFrom = (rails - 1) * RAIL_BACK + AIR_OFF, airRows = Math.ceil(inAir / ROW);
  // the seats: on the rails, row by row from the front; in the air, row by row from the front, each row a little wedge
  const across = (i: number) => (i - (ROW - 1) / 2) * STEP;
  const seat = (k: number) => { const r = Math.floor(k / ROW), i = k % ROW; return point(across(i), r * RAIL_BACK, RAIL_H + r * RAIL_UP); };
  const wing = (k: number) => { const r = Math.floor(k / ROW), i = k % ROW; return point(across(i), airFrom + r * AIR_BACK + Math.abs(i - (ROW - 1) / 2) * WEDGE, RAIL_H + AIR_UP + r * AIR_RISE); };

  // the templates
  const birdT = template(o.look.bird()), otherT = tinted(birdT, o.look.other);
  const railT = template(painted(new THREE.CylinderGeometry(0.06, 0.06, ROW * STEP + 0.3, 8).rotateZ(Math.PI / 2), o.look.rail));
  const postT = (h: number) => template(painted(new THREE.CylinderGeometry(0.05, 0.06, h, 6).translate(0, h / 2, 0), o.look.rail));
  const matT = template(painted(new THREE.CylinderGeometry(TOKEN, TOKEN * 1.05, 0.06, 18).translate(0, 0.03, 0), o.look.mat));
  const STAKE = TOKEN_UP - LABEL * 0.45;
  const stakeT = template(painted(new THREE.CylinderGeometry(0.03, 0.035, STAKE, 6).translate(0, STAKE / 2, 0), o.look.rail));

  const parts: Part[] = [];
  const addPart = (t: Template, m: THREE.Matrix4, on = true): Part => { const p = { t, m, bright: 1, on }; parts.push(p); return p; };
  // the perch: its rails, each on two posts
  for (let r = 0; r < rails; r++) {
    const y = RAIL_H + r * RAIL_UP, mid = point(0, r * RAIL_BACK, y);
    addPart(railT, mat4(mid));
    for (const s of [-1, 1]) { const foot = point(s * (ROW * STEP) / 2, r * RAIL_BACK, 0); addPart(postT(y), mat4(foot)); }
  }

  // the spring's birdhouse beyond the right end of the perch, its hole toward the child
  const houseSide = (ROW * STEP) / 2 + HOUSE_SIDE + HOUSE.w / 2;
  const hole = point(houseSide, -HOUSE.d / 2 - 0.01, HOUSE_POST + HOUSE.h * 0.55);
  if (isAdd) {
    const wall = o.look.house?.wall ?? '#d9b48a', roof = o.look.house?.roof ?? '#c0604a';
    addPart(template(painted(new THREE.BoxGeometry(HOUSE.w, HOUSE.h, HOUSE.d).translate(0, HOUSE.h / 2, 0), wall)), mat4(point(houseSide, 0, HOUSE_POST)));
    addPart(template(painted(new THREE.ConeGeometry(HOUSE.w * 0.85, 0.32, 4).rotateY(Math.PI / 4).translate(0, 0.16, 0), roof)), mat4(point(houseSide, 0, HOUSE_POST + HOUSE.h)));
    addPart(template(painted(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12).rotateX(Math.PI / 2), '#3a2a24')), mat4(hole));
    addPart(postT(HOUSE_POST), mat4(point(houseSide, 0, 0)));
  }

  // the birds: where each is at the start and where it goes; `t0` counts from the moment the wedge, counted, sets off (`go`)
  // - `moves`: ends on the perch (the autumn's last of the wedge, the spring's newcomers - `late`: come from afar after);
  // - `away`: the autumn's rest, flying on out of sight; `into`: the spring's wedge, into the house; `back`: shown again
  //   in its place of the wedge for a hint
  interface Bird { part: Part; from: THREE.Vector3; to: THREE.Vector3; pos: THREE.Vector3; t0: number; perch: boolean; moves: boolean; away: boolean; into: boolean; late: boolean; back: boolean }
  const birds: Bird[] = [];
  for (let k = 0; k < inAir; k++) {
    const p = wing(k), moves = !isAdd && k >= inAir - moving, order = k - (inAir - moving), away = !isAdd && !moves, into = isAdd;
    const to = moves ? seat(order) : away ? p.clone().add(new THREE.Vector3(fx * AWAY_BACK + sx * across(k % ROW) * 0.5, AWAY_UP, fz * AWAY_BACK + sz * across(k % ROW) * 0.5)) : hole.clone();
    const t0 = moves ? START + order * NEXT : away ? START + 0.4 + k * 0.12 : k * INTO_NEXT;
    // the wedge is one colour while it is counted: the autumn's landing ones take theirs as they set off (same template size)
    birds.push({ part: addPart(birdT, mat4(p, SCALE)), from: p, to, pos: p.clone(), t0, perch: moves, moves, away, into, late: false, back: false });
  }
  const housed = (inAir - 1) * INTO_NEXT + INTO;
  for (let k = 0; isAdd && k < moving; k++) {
    const from = wing(k).add(new THREE.Vector3(fx * COME, COME * 0.4, fz * COME)), to = seat(k);
    birds.push({ part: addPart(otherT, mat4(from, SCALE), false), from, to, pos: from.clone(), t0: housed + 0.3 + k * NEXT, perch: true, moves: true, away: false, into: false, late: true, back: false });
  }
  // `perch` is where a bird is at the end: the spring's newcomers and the autumn's landed ones are on the perch
  const perchBirds = birds.filter((b) => b.perch), airBirds = birds.filter((b) => !b.perch);
  const movers = birds.filter((b) => b.moves), flyers = birds.filter((b) => b.away), inHouse = birds.filter((b) => b.into);
  const wedge = birds.filter((b) => !b.late);

  // the numbers of the count of the hint: one card each, put over the bird it counts
  const countCards: Part[] = Array.from({ length: TOP_NUMBER }, (_, i) => addPart(card(i + 1), new THREE.Matrix4(), false));
  // the wedge's number, left once it is counted: where the autumn's flew, over the spring's house
  const totalCard = addPart(card(inAir), new THREE.Matrix4(), false);

  // the tokens: a round mat, a stake, a number over it
  const tokens = options.map((n, i) => {
    const foot = onGround((i - (options.length - 1) / 2) * GAP, FRONT);
    const mat = addPart(matT, mat4(foot)), stake = addPart(stakeT, mat4(foot)), label = addPart(card(n), mat4(foot.clone().setY(foot.y + TOKEN_UP), LABEL, 0, -LEAN));
    return { n, foot, home: foot.clone(), mat, stake, label, placed: false };
  });

  const { mesh, write, dispose } = partsMesh(parts, 'flock-task');
  write();
  scene.add(mesh);

  // where the camera looks: between the tokens and the perch, a little over it (the air above it in sight too)
  // where the camera looks: midway between the tokens and the top of the show (the air's last row, or the last rail);
  // the height counts in the depth as the camera sees it, looking down at the task (./core.ts FRAME_PITCH)
  const near = onGround(0, FRONT);
  // the air's top: its last row with the numbers of the wedge's count over it (COUNT_LABEL at 0.75 m)
  const top = inAir ? point(0, airFrom + (airRows - 1) * AIR_BACK, RAIL_H + AIR_UP + (airRows - 1) * AIR_RISE + 0.75 + COUNT_LABEL) : point(0, (rails - 1) * RAIL_BACK, RAIL_H + (rails - 1) * RAIL_UP + 0.5);
  const center = near.clone().lerp(top, 0.5);
  const reachDepth = (Math.hypot(top.x - near.x, top.z - near.z) + (top.y - near.y) * 0.8) / 2;
  const asked = hooks.prompt(o.question ?? spec.prompt);

  const hops = new Map<(typeof tokens)[number], { from: THREE.Vector3; to: THREE.Vector3; t: number }>();
  const rock = new Map<(typeof tokens)[number], number>();
  let counting: { t: number; list: Bird[]; from: number; said: number } | null = null;
  let time = 0, began = -1, dirty = false, pulsing: (typeof tokens)[number] | null = null;
  // the wedge is counted once the question is said, then the birds set off (`go`)
  let heard = !asked, wedgeAt = -1, go = -1;
  if (!heard) void Promise.resolve(asked).then(() => { heard = true; }, () => { heard = true; });
  const shownCount: number[] = [];
  const rightToken = () => tokens.find((k) => k.n === answer)!;
  const tapPoint = (k: (typeof tokens)[number]) => k.foot.clone().setY(k.foot.y + TAP_UP);
  const count = (list: Bird[], from: number) => { counting = { t: time, list, from, said: 0 }; dirty = true; };
  const hint: ShownHint | null = hintOf(spec.hint, () => { pulsing = rightToken(); dirty = true; }, isAdd ? {
    countAloud: () => { comeBack(inHouse); count([...inHouse, ...movers], 0); },
    countOn: () => count(movers, inAir),
    fillTen: () => count(movers, inAir),
  } : {
    countAloud: () => { comeBack(flyers); count(flyers, 0); },
    countOn: () => { comeBack(flyers); count(flyers, moving); },
    takeToTen: () => { comeBack(flyers); count(flyers, moving); },
  });
  /** A hint: the birds out of sight (the autumn's flown on, the spring's in the house) come back to their places in the wedge, to be counted. */
  function comeBack(list: Bird[]) { for (const b of list) { b.back = true; b.part.on = true; b.pos.copy(b.from); } dirty = true; }
  const core = taskCore(o.scope, hooks, hint, () => {
    counting = null;
    scene.remove(mesh);
    dispose();
  });
  const stopCount = () => { counting = null; shownCount.length = 0; for (const c of countCards) c.on = false; dirty = true; };

  function pick(k: (typeof tokens)[number]) {
    if (!core.alive || k.placed) return;
    const out = isAdd ? add.answer(spec as AddSpec, null, k.n) : sub.answer(spec as SubSpec, null, k.n);
    if (out === 'ignored') return;
    if (out === 'wrong') { rock.set(k, -1); stopCount(); void core.mistake(); return; }
    k.placed = true;
    stopCount();
    hops.set(k, { from: k.foot.clone(), to: point(0, -0.2, RAIL_H + 0.1), t: -1 });
    pulsing = null; dirty = true;
    hooks.good();
    core.solve(HOP * 1000 + 400);
  }

  const settled = () => go >= 0 && movers.every((b) => time - go >= b.t0 + FLY) && flyers.every((b) => time - go >= b.t0 + AWAY) && inHouse.every((b) => time - go >= b.t0 + INTO);
  return {
    kind: 'flock', done: core.done, center, facing: at.facing, mesh,
    counts: () => ({ perch: perchBirds.length, air: airBirds.length }),
    inSight: () => birds.filter((b) => b.part.on).length,
    settled,
    choices: () => tokens.map((k) => ({ n: k.n, pos: tapPoint(k), glow: k.mat.bright, placed: k.placed })),
    counted: () => [...shownCount],
    extent: {
      side: Math.max((ROW * STEP) / 2 + 0.4, isAdd ? houseSide + HOUSE.w / 2 : 0, ((options.length - 1) / 2) * GAP + TOKEN) + 0.3,
      depth: reachDepth + TOKEN + 0.3,
    },
    lookUp: 0,
    own: [mesh],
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
    state: () => ({ kind: 'flock', phase: core.phase, wrongs: core.wrongs, moves: rightToken().placed ? 1 : 0, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => (core.alive ? tokens.filter((k) => !k.placed).map((k) => ({ pos: tapPoint(k), right: k.n === answer, r: Math.max(TOKEN, LABEL / 2), lit: k === pulsing })) : []),
    // the flock in the air: the cat's bubble must not lie over it
    shown: () => birds.filter((b) => b.part.on && (!b.perch || (b.moves && (go < 0 || time - go < b.t0 + FLY)))).map((b) => ({ pos: b.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), r: 0.35 })),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      if (began < 0) began = t;
      // the autumn's wedge counted aloud, a number a step over the next bird; its number then stays on its card where
      // the wedge flew, and the birds set off
      if (go < 0 && heard) {
        if (wedgeAt < 0) wedgeAt = t;
        const n = Math.min(wedge.length, Math.floor((t - wedgeAt) / WEDGE_STEP) + 1);
        for (let i = 0; i < n; i++) {
          const c = countCards[i];
          if (!c.on) { c.on = true; hooks.number(i + 1); }
          c.m = mat4(wedge[i].pos.clone().add(new THREE.Vector3(0, 0.75, 0)), COUNT_LABEL, 0, -LEAN);
        }
        if (t - wedgeAt >= wedge.length * WEDGE_STEP) {
          for (const c of countCards) c.on = false;
          totalCard.on = true;
          for (const b of movers) b.part.t = otherT;
          // over the spring's house; where the autumn's wedge flew, in the middle of its first row
          totalCard.m = mat4(isAdd ? hole.clone().add(new THREE.Vector3(0, HOUSE.h + 0.45, 0)) : point(0, airFrom, RAIL_H + AIR_UP + 0.3), TOTAL_LABEL, 0, -LEAN);
          go = t;
        }
        dirty = true;
      }
      // the birds on their way: a glide from the air down to the perch, a little hop over it at the end
      for (const b of movers) {
        const q = go < 0 ? 0 : Math.min(1, Math.max(0, (t - go - b.t0) / FLY));
        // a newcomer of the spring is drawn from the moment it sets off
        if (b.late && !b.part.on && q > 0) { b.part.on = true; dirty = true; }
        const e = q * q * (3 - 2 * q);
        const next = b.pos.clone().lerpVectors(b.from, b.to, e);
        next.y += Math.sin(q * Math.PI) * 0.4;
        if (!next.equals(b.pos)) { b.pos.copy(next); dirty = true; }
      }
      // the autumn's birds flying on: away and up, out of sight, then not drawn (back in their places for a hint)
      for (const b of flyers) {
        if (b.back || go < 0) continue;
        const q = Math.min(1, Math.max(0, (t - go - b.t0) / AWAY));
        b.pos.lerpVectors(b.from, b.to, q * q);
        if (q >= 1 && b.part.on) b.part.on = false;
        dirty = true;
      }
      // the spring's wedge into the house: a glide to its hole, then not drawn (back in their places for a hint)
      for (const b of inHouse) {
        if (b.back || go < 0) continue;
        const q = Math.min(1, Math.max(0, (t - go - b.t0) / INTO)), e = q * q * (3 - 2 * q);
        b.pos.lerpVectors(b.from, b.to, e);
        if (q >= 1 && b.part.on) b.part.on = false;
        dirty = true;
      }
      // the birds of the air flap: a slow bob, each its own
      for (const b of airBirds) {
        const still = b.back || go < 0 || t - go < b.t0;
        if (still) { b.pos.y = b.from.y + Math.sin(t * 2.2 + b.from.x * 3 + b.from.z) * 0.06; dirty = true; }
      }
      for (const [k, h] of hops) {
        if (h.t < 0) h.t = t;
        const q = Math.min(1, (t - h.t) / HOP);
        k.foot.lerpVectors(h.from, h.to, q).y += Math.sin(q * Math.PI) * 0.6;
        if (q >= 1) { hops.delete(k); k.stake.on = k.mat.on = false; }
        dirty = true;
      }
      for (const [k, r] of rock) {
        if (r < 0) rock.set(k, t);
        else if (t - r >= 0.5) rock.delete(k);
        dirty = true;
      }
      // the count of the hint: a number over the next bird a step, said; then they stay until the next mistake or the end
      if (counting) {
        const c = counting, n = Math.min(c.list.length, Math.floor((t - c.t) / COUNT_STEP) + 1);
        while (c.said < n) {
          const num = c.from + c.said + 1;
          c.said++;
          if (num < 1 || num > TOP_NUMBER) continue;
          countCards[num - 1].on = true;
          shownCount.push(num);
          hooks.number(num);
        }
        for (let i = 0; i < c.said; i++) {
          const num = c.from + i + 1;
          if (num >= 1 && num <= TOP_NUMBER) countCards[num - 1].m = mat4(c.list[i].pos.clone().add(new THREE.Vector3(0, 0.75, 0)), COUNT_LABEL, 0, -LEAN);
        }
        if (c.said >= c.list.length) counting = null;
        dirty = true;
      }
      if (pulsing) dirty = true;
      if (!dirty) return;
      dirty = false;
      for (const b of birds) b.part.m = mat4(b.pos, SCALE);
      for (const k of tokens) {
        const r = rock.get(k), ang = r !== undefined && r >= 0 ? (t - r < 0.5 ? Math.sin((t - r) * 30) * 0.2 * (1 - (t - r) / 0.5) : 0) : 0;
        k.mat.m = mat4(k.foot, 1, ang); k.stake.m = mat4(k.foot, 1, ang);
        k.label.m = mat4(k.foot.clone().setY(k.foot.y + TOKEN_UP), LABEL, ang, -LEAN);
        k.mat.bright = k === pulsing ? 1.25 + Math.sin(t * 6) * 0.25 : 1;
      }
      write();
    },
  };
}
