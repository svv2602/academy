/**
 * «Вінок» played in the world (a resident's request on Kupala, a world's summer; the lines the customer took on
 * 2026-12-13, «Ок, записывать»): a wreath of flowers lies on the grass, tied with a bow; its flowers go round by a
 * pattern and one place is empty. Three flowers lie before it; a tap on one (by its distance on the screen): the right
 * one flies into the empty place and the wreath is whole, a wrong one rocks and stays where it lies (nothing is taken
 * away), the course of a mistake is the frame's (./core.ts). The hint by its three rungs (LEARN-10): the way said, then
 * the pattern shown - a leaf under every flower, the leaves of one repeat of the pattern one green and the next
 * another (`markUnits`), then the right flower pulses.
 *
 * The levels go as the panel's "Patterns" (../tasks/pattern.ts): 1 - a pattern of two (AB), 2 - of three (UNITS(2)),
 * 3 - of four (UNITS(3)); on these the empty place is the last before the bow, where the wreath is closed. 4 - a pattern
 * of three or four and the empty place in the middle of the round, flowers on both sides of it. 5 - two features: the
 * colour goes by one pattern, the kind of flower by another (2 and 3, never together), the empty place in the middle.
 * The round is 8 to 12 flowers, whole repeats of its pattern, so it goes on across the bow too.
 *
 * Nothing shows the answer before it is given: the empty place is an empty leaf, the three flowers to choose from are
 * alike in size and light until the last rung of the hint. It draws no random numbers; the world opens it, wires its
 * close button and calls `update` in its frame.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SpokenKey } from '../../ui/strings';
import { UNITS, THREES } from '../tasks/pattern';
import { ladder, type Hint } from '../tasks/types';
import type { WorldScope } from '../scope';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { taskCore, type WorldTaskShow } from './core';

/** The colours of the flowers, saturated and none near white (the bloom, src/core/renderer.ts). */
export const WREATH_COLORS = { red: '#ff5a6e', blue: '#4aa8ff', yellow: '#f2b52c', violet: '#b07cf0' } as const;
export type WreathColor = keyof typeof WREATH_COLORS;
/**
 * The kinds of flower of Kupala, told apart by their outline from above: the poppy's round petals, the cornflower's
 * pointed ones, the daisy's many thin ones.
 */
export const WREATH_KINDS = ['poppy', 'cornflower', 'daisy'] as const;
export type WreathKind = (typeof WREATH_KINDS)[number];
/** A flower: its colour and its kind, "red poppy". */
export type WreathFlower = `${WreathColor} ${WreathKind}`;

export interface WreathBody {
  /** The pattern: letters A, B, C, ...; level 5 - the colour's and the kind's, "AB/ABC" (colour first). */
  unit: string;
  /** The round, from the bow on: every flower, the one of the empty place too (it is not drawn). */
  ring: WreathFlower[];
  /** The empty place: its index in `ring`. */
  gap: number;
  /** The three flowers to choose from, in their order before the wreath. */
  options: WreathFlower[];
  /** The right one: its index in `options` (`options[answer] === ring[gap]`). */
  answer: number;
}
export interface WreathSpec { type: 'wreath'; level: number; prompt: SpokenKey; hint: Hint; body: WreathBody }

const pickOf = <T>(xs: readonly T[], rng: () => number): T => xs[Math.floor(rng() * xs.length) % xs.length];
function shuffled<T>(xs: readonly T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** How many flowers a round of a pattern `period` long has: whole repeats, 8 to 12, one of them by `rng`. */
export function ringLengths(period: number): number[] {
  const out: number[] = [];
  for (let n = 8; n <= 12; n++) if (n % period === 0) out.push(n);
  return out;
}
const letter = (unit: string, i: number) => unit.charCodeAt(i % unit.length) - 65;

/** The body of a task at `level` (1-5). */
export function generateWreathBody(level: number, rng: () => number): WreathBody {
  const lv = Math.min(5, Math.max(1, Math.round(level)));
  const colors = shuffled(Object.keys(WREATH_COLORS) as WreathColor[], rng);
  const kinds = shuffled(WREATH_KINDS, rng);
  if (lv === 5) {
    const three = pickOf(THREES, rng), [cu, ku] = rng() < 0.5 ? ['AB', three] : [three, 'AB'];
    const n = 12;     // whole repeats of both: 6 or 12, and 8 at least
    const ring = Array.from({ length: n }, (_, i) => `${colors[letter(cu, i)]} ${kinds[letter(ku, i)]}` as WreathFlower);
    const gap = middleGap(n, rng), [c, k] = ring[gap].split(' ') as [WreathColor, WreathKind];
    // the other two: the right kind in another colour of the round, the right colour in another kind of the round -
    // neither feature alone tells the answer
    const otherColor = colors.slice(0, cu === 'AB' ? 2 : 3).find((x) => x !== c)!;
    const otherKind = kinds.slice(0, ku === 'AB' ? 2 : 3).find((x) => x !== k)!;
    const options = shuffled([ring[gap], `${otherColor} ${k}`, `${c} ${otherKind}`] as WreathFlower[], rng);
    return { unit: `${cu}/${ku}`, ring, gap, options, answer: options.indexOf(ring[gap]) };
  }
  const unit = pickOf(UNITS(Math.min(3, lv === 4 ? pickOf([2, 3], rng) : lv)), rng);
  const kind = kinds[0];
  const n = pickOf(ringLengths(unit.length), rng);
  const ring = Array.from({ length: n }, (_, i) => `${colors[letter(unit, i)]} ${kind}` as WreathFlower);
  const gap = lv === 4 ? middleGap(n, rng) : n - 1;
  // three colours to choose from: those of the round, and one not in it when the pattern has two
  const used = colors.slice(0, new Set(unit).size), choices = [...used, ...colors.slice(used.length)].slice(0, 3);
  const options = shuffled(choices.map((c) => `${c} ${kind}` as WreathFlower), rng);
  return { unit, ring, gap, options, answer: options.indexOf(ring[gap]) };
}
/** An empty place in the middle of the round: a third of it at least from the bow on either side. */
function middleGap(n: number, rng: () => number): number {
  const from = Math.ceil(n / 3), to = Math.floor((2 * n) / 3);
  return from + (Math.floor(rng() * (to - from + 1)) % (to - from + 1));
}

/**
 * The description of a task: the wreath by the level of "Patterns", the question and the hint lines the world gives
 * (its resident asks, the cat hints).
 */
export function generateWreath(level: number, rng: () => number, lines: { prompt: SpokenKey; way: SpokenKey; together: SpokenKey }): WreathSpec {
  const lv = Math.min(5, Math.max(1, Math.round(level)));
  return { type: 'wreath', level: lv, prompt: lines.prompt, hint: ladder(lines.way, { key: lines.together, steps: [{ do: 'markUnits' }] }), body: generateWreathBody(lv, rng) };
}

/** Where the wreath lies: its middle, and the direction the child looks across it, in radians. */
export interface WreathPlace { x: number; z: number; facing: number }
export interface WorldWreathOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a flower on the screen, in pixels. */
  reach: number;
  /** The world's scope: the task's timer goes with the world (src/game/scope.ts). */
  scope: WorldScope;
  /** The screen is upright (src/core/renderer.ts fovFor): the frame stands nearer; the layout is the same. */
  upright?: boolean;
}
export interface WorldWreath extends WorldTaskShow {
  /** The places of the round, in its order from the bow; the empty one holds no flower until it is filled. */
  readonly places: readonly THREE.Object3D[];
  /** The flowers to choose from, in the order of `body.options`. */
  readonly options: readonly THREE.Object3D[];
  /** The wreath itself (its ring of leaves, bow, flowers): the world may keep a copy of it when the task is solved. */
  readonly wreath: THREE.Group;
}

/** m: the radius of the wreath, to the middle of its flowers; with its leaves it is 1.1 m across at most (the pond's size). */
const R = 0.39;
const FLOWER = 0.095;    // m: a flower's radius in the wreath (×SHOW in the task: seen 20 px at least, frames.test.ts)
const PICK = 0.21;       // m: the radius of a flower to choose from (a finger's size on the screen, frames.test.ts)
/** The wreath of the task is this much larger than the one for the pond: its flowers read from the frame's distance. */
const SHOW = 1.9;
const FRONT = R * SHOW + 0.6;  // m from the wreath's middle to the row of flowers, towards the child
const GAP = 0.5;         // m between two flowers in the row
/** The leaf under a flower, its radius by the flower's. */
const LEAF = 1.15;
/** m: a flower's height in the wreath, over its ring of leaves. */
const FLOWER_Y = 0.045;
/** m: a loop of the bow; the bow lies outside the leaves, within the 1.1 m. */
const BOW = 0.06;
const FLY = 0.55;        // s of game time the right flower takes to come into its place
const LIFT = 0.05;       // m over the ground

/** The head of a flower of `kind`, flat, facing up, radius `r`: petals in white, the heart dark (vertex colours). */
function headGeometry(kind: WreathKind, r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, v: number, y: number) => {
    g.rotateX(-Math.PI / 2).translate(0, y, 0);
    const n = g.getAttribute('position').count, c = new Float32Array(n * 3).fill(v);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    // the cornflower's petals are built from points (no index): three warns on toNonIndexed() of those
    return g.index ? g.toNonIndexed() : g;
  };
  if (kind === 'poppy') {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; parts.push(paint(new THREE.CircleGeometry(r * 0.42, 14).translate(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0), 1, 0)); }
  } else if (kind === 'cornflower') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const s = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(a - 0.5) * r * 0.3, Math.sin(a - 0.5) * r * 0.3, 0),
        new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0),
        new THREE.Vector3(Math.cos(a + 0.5) * r * 0.3, Math.sin(a + 0.5) * r * 0.3, 0),
      ]);
      s.computeVertexNormals();
      parts.push(paint(s, 1, 0));
    }
    parts.push(paint(new THREE.CircleGeometry(r * 0.34, 14), 1, 0));
  } else {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; parts.push(paint(new THREE.CircleGeometry(r * 0.5, 8).scale(1, 0.26, 1).translate(r * 0.5, 0, 0).rotateZ(a), 1, 0)); }
  }
  parts.push(paint(new THREE.CircleGeometry(r * (kind === 'daisy' ? 0.3 : 0.22), 14), 0.28, 0.004));
  for (const p of parts) { p.deleteAttribute('uv'); p.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.getAttribute('position').count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); }
  const out = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return out;
}

export function showWreathInWorld(scene: THREE.Scene, spec: WreathSpec, at: WreathPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldWreathOptions): WorldWreath {
  const { body } = spec;
  const group = new THREE.Group(), wreath = new THREE.Group();
  group.add(wreath);
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing);       // away from the child
  const sx = Math.cos(at.facing), sz = -Math.sin(at.facing);      // across the view (as in ./half-show.ts)
  const y = (x: number, z: number) => o.groundY(x, z) + LIFT;
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const own = <T extends THREE.BufferGeometry | THREE.Material>(x: T): T => { (x instanceof THREE.Material ? mats : geos).push(x as never); return x; };

  const heads = new Map<WreathKind, THREE.BufferGeometry>(), headOf = (k: WreathKind) => { let g = heads.get(k); if (!g) heads.set(k, (g = own(headGeometry(k, FLOWER)))); return g; };
  // it glows in its own colour on the hint's last rung: a warm glow washed it out to white over the bloom
  const flowerMat = (key: WreathFlower) => { const c = WREATH_COLORS[key.split(' ')[0] as WreathColor]; return own(new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: 0.6, emissive: c, emissiveIntensity: 0, side: THREE.DoubleSide })); };
  const flower = (key: WreathFlower, scale = 1) => {
    const m = new THREE.Mesh(headOf(key.split(' ')[1] as WreathKind), flowerMat(key));
    m.scale.setScalar(scale);
    m.userData = { key };
    return m;
  };

  // the wreath in its own frame (+x across the view, the bow's side; +z away from her), lying at the place
  const c = new THREE.Vector3(at.x, y(at.x, at.z), at.z);
  const woven = weave(body, body.gap, own);
  wreath.add(woven.group);
  wreath.position.copy(c); wreath.rotation.y = at.facing; wreath.scale.setScalar(SHOW);
  const { places, plates } = woven, n = body.ring.length;
  const placeAt = (i: number) => wreath.localToWorld(woven.at(i));
  wreath.updateMatrixWorld(true);
  const unitLeaf = [own(new THREE.MeshStandardMaterial({ color: '#9fd86a', roughness: 0.8 })), own(new THREE.MeshStandardMaterial({ color: '#2f6a8a', roughness: 0.8 }))];

  // the flowers to choose from, in a row before the wreath, towards the child
  const options = body.options.map((key, i) => {
    const f = flower(key, PICK / FLOWER);
    const off = (i - (body.options.length - 1) / 2) * GAP;
    const x = at.x - fx * FRONT + sx * off, z = at.z - fz * FRONT + sz * off;
    f.position.set(x, y(x, z) + 0.03, z);
    f.userData.home = f.position.clone();
    group.add(f);
    return f as THREE.Object3D;
  });
  const right = options[body.answer] as THREE.Mesh;
  const target = placeAt(body.gap).setY(c.y + FLOWER_Y * SHOW);
  const center = new THREE.Vector3(at.x - fx * FRONT / 2, c.y, at.z - fz * FRONT / 2);
  scene.add(group);
  hooks.prompt(spec.prompt);

  let pulse: THREE.Object3D | null = null, flying: { t: number } | null = null, time = 0;
  const rock = new Map<THREE.Object3D, number>();
  const hint: ShownHint | null = hintOf(spec.hint, () => { pulse = right; }, {
    markUnits: () => { for (const p of plates) p.material = unitLeaf[p.userData.unit as number]; },
  });
  const core = taskCore(o.scope, hooks, hint, () => {
    pulse = null;
    scene.remove(group);
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  });

  function pick(f: THREE.Object3D) {
    if (!core.alive || flying) return;
    if (f !== right) { rock.set(f, -1); void core.mistake(); return; }
    pulse = null;
    flying = { t: -1 };
    hooks.good();
    core.solve(FLY * 1000 + 300);     // the flower comes into its place, then the task ends
  }

  return {
    kind: 'wreath', done: core.done, center, facing: at.facing, places, options, wreath: woven.group,
    extent: { side: Math.max(R * SHOW, GAP * (options.length - 1) / 2) + PICK + 0.15, depth: FRONT / 2 + (R + FLOWER * LEAF) * SHOW + 0.05 },
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: THREE.Object3D | null = null, bd = o.reach;
      for (const f of options) { const d = screenDist(f.position); if (d < bd) { bd = d; best = f; } }
      if (best) pick(best);
      return true;
    },
    reach: o.reach,
    targets: () => (core.alive && !flying ? options.map((f) => ({ pos: f.position.clone(), right: f === right, r: PICK, lit: f === pulse })) : []),
    // the wreath's far side, its flowers there: seen over the bubble, not under it
    shown: () => [{ pos: placeAt(Math.round(n / 4 - 0.5)), r: FLOWER * SHOW }],
    solve: () => pick(right),
    wrong: () => {
      const f = options.find((x) => x !== right);
      if (!core.alive || flying || !f) return false;
      pick(f);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'wreath', phase: core.phase, wrongs: core.wrongs, moves: flying ? 1 : 0, rung: core.rung, progress: [] }),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      if (flying) {
        if (flying.t < 0) flying.t = t;
        const k = Math.min(1, (t - flying.t) / FLY);
        right.position.lerpVectors(right.userData.home as THREE.Vector3, target, k).y += Math.sin(k * Math.PI) * 0.4;
        right.scale.setScalar(THREE.MathUtils.lerp(PICK, FLOWER * SHOW, k) / FLOWER);
      }
      for (const [f, r] of rock) {
        const t0 = r < 0 ? t : r;
        if (r < 0) rock.set(f, t);
        const k = t - t0;
        f.rotation.z = k < 0.5 ? Math.sin(k * 30) * 0.25 * (1 - k / 0.5) : 0;
        if (k >= 0.5) { f.rotation.z = 0; rock.delete(f); }
      }
      // the hint's last rung: the right flower glows on and off as it swells
      for (const f of options) {
        const on = f === pulse, k = 0.5 + 0.5 * Math.sin(time * 6);
        if (!(flying && f === right)) f.scale.setScalar((PICK / FLOWER) * (on ? 1 + 0.12 * k : 1));
        ((f as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 0.32 + 0.23 * k : 0;
      }
    },
  };
}

/**
 * The wreath, in its own frame: its middle at the origin on y = 0, +x across the view (the bow's side), +z away from her.
 * A ring of leaves, the bow, a leaf under every place and a flower on every place but `gap`. Plain meshes, one material
 * a colour (vertex colours give the heart): a world may merge them (`own` keeps what is made, to be disposed).
 */
function weave(body: WreathBody, gap: number | null, own: <T extends THREE.BufferGeometry | THREE.Material>(x: T) => T) {
  const group = new THREE.Group();
  group.name = 'wreath';
  const ring = new THREE.Mesh(own(new THREE.TorusGeometry(R, 0.05, 6, 40).rotateX(Math.PI / 2).scale(1, 0.5, 1)), own(new THREE.MeshStandardMaterial({ color: '#4f9a3c', roughness: 0.8 })));
  ring.position.y = 0.01;
  group.add(ring);
  // the bow, lying outside the ring between the last flower and the first: two loops and a knot, flat on the grass
  const bowMat = own(new THREE.MeshStandardMaterial({ color: '#e0457b', roughness: 0.6, side: THREE.DoubleSide }));
  const out = R + FLOWER * LEAF + 0.04;
  for (const s of [-1, 1]) {
    // a loop: a triangle from the knot out along the ring's tangent, its wide end away from the knot
    const loopGeo = own(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(out, FLOWER_Y, 0), new THREE.Vector3(out - BOW * 0.6, FLOWER_Y, s * BOW * 1.6), new THREE.Vector3(out + BOW * 0.6, FLOWER_Y, s * BOW * 1.6),
    ]));
    loopGeo.computeVertexNormals();
    group.add(new THREE.Mesh(loopGeo, bowMat));
  }
  const knot = new THREE.Mesh(own(new THREE.CircleGeometry(0.035, 10).rotateX(-Math.PI / 2)), bowMat);
  knot.position.set(out, FLOWER_Y + 0.002, 0);
  group.add(knot);
  const n = body.ring.length, step = (Math.PI * 2) / n, a0 = step / 2;
  const at = (i: number) => { const a = a0 + i * step; return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R); };
  const period = body.unit.includes('/') ? lcm(...body.unit.split('/').map((u) => u.length)) : body.unit.length;
  const plateGeo = own(new THREE.CircleGeometry(FLOWER * LEAF, 14).rotateX(-Math.PI / 2));
  const plainLeaf = own(new THREE.MeshStandardMaterial({ color: '#3f7f30', roughness: 0.8 }));
  const heads = new Map<WreathKind, THREE.BufferGeometry>(), mats = new Map<WreathColor, THREE.MeshStandardMaterial>();
  const head = (k: WreathKind) => { let g = heads.get(k); if (!g) heads.set(k, (g = own(headGeometry(k, FLOWER)))); return g; };
  const paint = (c: WreathColor) => { let m = mats.get(c); if (!m) mats.set(c, (m = own(new THREE.MeshStandardMaterial({ color: WREATH_COLORS[c], vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })))); return m; };
  const plates: THREE.Mesh[] = [];
  const places = body.ring.map((key, i) => {
    const p = new THREE.Group();
    p.position.copy(at(i));
    const plate = new THREE.Mesh(plateGeo, plainLeaf);
    plate.position.y = FLOWER_Y - 0.01;
    plate.userData = { unit: Math.floor(i / period) % 2 };
    plates.push(plate);
    p.add(plate);
    if (i !== gap) {
      const [c, k] = key.split(' ') as [WreathColor, WreathKind];
      const f = new THREE.Mesh(head(k), paint(c));
      f.position.y = FLOWER_Y;
      f.userData = { key };
      p.add(f);
    }
    group.add(p);
    return p as THREE.Object3D;
  });
  return { group, places, plates, at };
}

/**
 * The whole wreath of a task, every place in flower (the one that was empty too), in its own frame as `weave` makes it:
 * 1.1 m across at most. Plain meshes, no instancing and no shader of its own, so a world may merge them (a summer
 * floats it on its pond). The caller disposes of its geometries and materials.
 */
export function wreathMesh(spec: WreathSpec): THREE.Group {
  return weave(spec.body, null, (x) => x).group;
}

/** m: how wide the wreath is at most, its leaves under the flowers and its bow included. */
export const WREATH_WIDTH = 2 * (R + FLOWER * LEAF) + 0.04 + BOW;

function lcm(...xs: number[]): number {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  return xs.reduce((a, b) => (a * b) / gcd(a, b), 1);
}
