/**
 * "The second half" played in the world (WORLD-18): the show of ./half.ts. An open valve lies at the hinge with half a
 * pattern on it, its cells going out from the hinge to the left; before it lie the valves to close it with, each with its
 * cells going out from its own hinge to the right - so the right one looks the very pattern seen in a mirror. A tap on a
 * valve (by its distance on the screen): the right one flies onto the hinge and the shell closes; a wrong one rocks and
 * stays in its place (nothing is taken away), the course of a mistake is the frame's (./core.ts). The hint by its three
 * rungs (LEARN-10): the way said, then the mirror shown - ghosts of the pattern's figures beyond the hinge (`markUnits`),
 * then the right valve pulses.
 *
 * It draws no random numbers; the world opens it, wires its close button and calls `update` in its frame.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SpokenKey } from '../../ui/strings';
import type { WorldScope } from '../scope';
import type { FigColor } from '../tasks/odd';
import { ladder, type Hint } from '../tasks/types';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { taskCore, type WorldTaskShow } from './core';
import { COLS, ROWS, generateHalfBody, type HalfBody, type HalfFigure, type HalfPattern } from './half';

export interface HalfSpec { type: 'half'; level: number; prompt: SpokenKey; hint: Hint; body: HalfBody }

/**
 * The description of a task: the pattern and its valves by the level of "Patterns", the question and the hint lines
 * the world gives (its own voice: the sea's turtle asks, the cat hints - WORLD-18, the lead's decision of 2026-11-22).
 */
export function generateHalf(level: number, rng: () => number, lines: { prompt: SpokenKey; way: SpokenKey; together: SpokenKey }): HalfSpec {
  const lv = Math.min(5, Math.max(1, Math.round(level)));
  return { type: 'half', level: lv, prompt: lines.prompt, hint: ladder(lines.way, { key: lines.together, steps: [{ do: 'markUnits' }] }), body: generateHalfBody(lv, rng) };
}

/** Where the shell lies: its hinge, and the direction the child looks across it, in radians. */
export interface HalfPlace { x: number; z: number; facing: number }
export interface WorldHalfOptions {
  groundY(x: number, z: number): number; reach: number; scope: WorldScope;
  /**
   * The screen is upright (a phone held so: src/core/renderer.ts fovFor): more than three valves to choose from lie in
   * two rows, the second nearer the child, so the frame - the whole width - is near enough for a finger
   * (src/game/worldtasks/frames.test.ts; the lead's decision of 2026-12-03).
   */
  upright?: boolean;
  /**
   * The look of the valves (WORLD-31, the Sweet Land's winter): 'snow' - halves of a sugar snowflake, a disc of ice with a
   * lace edge and three rays with branches in place of a shell; the figures on them, the rule, are the same. One geometry a
   * valve: no draw call more than the shell's.
   */
  look?: 'snow' | 'egg';
}

export interface WorldHalf extends WorldTaskShow {
  /** The valves to choose from, in the order of `body.options`; the open one with the given pattern. */
  readonly valves: readonly THREE.Group[];
  readonly open: THREE.Group;
}

const CELL = 0.22;        // m: one cell of a valve
const R = (COLS + 0.4) * CELL;   // m: the radius of a valve's half disc
const GAP = 0.35;         // m between two valves in the row
const FRONT = 1.3;        // m from the hinge to the row of valves, towards the child
/**
 * The halves of a pysanka (WORLD-31, the first world's spring), m: cut across its waist - the open half the blunt end,
 * `EGG.blunt` long from the cut, the halves to choose the pointed end, `EGG.point` long; `EGG.half` its half width.
 */
export const EGG = { blunt: 0.82, point: 0.95, half: 0.62 } as const;
const FLY = 0.55;         // s of game time the right valve takes to come onto the hinge
const LIFT = 0.06;        // m over the floor

const HEX: Readonly<Record<FigColor, string>> = { red: '#ff5a6e', blue: '#4aa8ff', yellow: '#ffd54f', green: '#5fd07a' };

function figureGeometry(shape: HalfFigure['shape']): THREE.BufferGeometry {
  const s = CELL * 0.38;
  if (shape === 'spot') return new THREE.CircleGeometry(CELL * 0.48, 20);
  if (shape === 'circle') return new THREE.CircleGeometry(s, 18);
  if (shape === 'square') return new THREE.PlaneGeometry(s * 1.7, s * 1.7);
  return new THREE.CircleGeometry(s * 1.15, 3);
}

/**
 * A valve: a half disc on the floor, its straight edge the hinge at the group's origin, its cells going out along
 * `side` (+1: to the right, -1: to the left); its figures lie on it.
 */
/**
 * The half of a sugar snowflake, flat on the floor, its cut edge the hinge, coloured by vertex: a half hexagon of ice
 * for the figures, three rays with branches out of its sides past it (the silhouette of a snowflake) and a lace of
 * little rounds along its edge. White veins on the ice, the rays outside it a deep blue - seen on the powdered ground.
 * A white rim under each figure of `p` parts it from the ice; `side` as `valve` turns the half.
 */
function snowHalf(p: HalfPattern, side: 1 | -1): THREE.BufferGeometry {
  const paint = (geo: THREE.BufferGeometry, hex: string, y: number) => {
    geo.rotateX(-Math.PI / 2).translate(0, y, 0);
    const c = new THREE.Color(hex), n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };
  const DEEP = '#2a5cc0', ICE = '#86b8fa', VEIN = '#e6f0ff';
  /** A stroke `len` long and `w` wide from (x, y) towards the angle `a`. */
  const stroke = (x: number, y: number, a: number, len: number, w: number) => new THREE.PlaneGeometry(len, w).translate(len / 2, 0, 0).rotateZ(a).translate(x, y, 0);
  const round = (d: number, a: number, r: number) => new THREE.CircleGeometry(r, 10).translate(Math.cos(a) * d, Math.sin(a) * d, 0);
  // the body: its corners at 30 and 90 degrees, so each ray leaves through the middle of a side
  const parts = [paint(new THREE.CircleGeometry(R, 3, -Math.PI / 2, Math.PI), ICE, 0)];
  for (const a of [-Math.PI / 2, -Math.PI / 6, Math.PI / 6, Math.PI / 2]) parts.push(paint(round(R * 0.97, a, R * 0.11), DEEP, -0.004));
  for (const a of [-Math.PI / 3, 0, Math.PI / 3]) {
    parts.push(paint(stroke(0, 0, a, R * 0.86, 0.022), VEIN, 0.003));
    parts.push(paint(stroke(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, a, R * 0.4, 0.075), DEEP, -0.002));
    parts.push(paint(round(R * 1.22, a, 0.055), DEEP, -0.002));
    for (const s of [-1, 1]) parts.push(paint(stroke(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, a + s * 0.85, R * 0.24, 0.05), DEEP, -0.003));
  }
  for (const f of p) parts.push(paint(new THREE.CircleGeometry(CELL * 0.6, 20).translate((f.col + 0.5) * CELL, side * (f.row - (ROWS - 1) / 2) * CELL, 0), VEIN, 0.006));
  const out = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return out;
}

/**
 * A valve of a sea shell, flat on the floor, its cut edge the hinge, coloured by vertex: cream inside a deep rim with
 * ribs out from the hinge - a pale disc alone was all but lost on the sand (the audit of 2026-12-23). The figures lie
 * on the cream.
 */
export function shellHalf(): THREE.BufferGeometry {
  const paint = (geo: THREE.BufferGeometry, hex: string, y: number) => {
    geo.rotateX(-Math.PI / 2).translate(0, y, 0);
    const c = new THREE.Color(hex), n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };
  const parts = [paint(new THREE.CircleGeometry(R, 24, -Math.PI / 2, Math.PI), SHELL.rim, 0), paint(new THREE.CircleGeometry(R * 0.88, 24, -Math.PI / 2, Math.PI), SHELL.inside, 0.002)];
  for (let i = -3; i <= 3; i++) parts.push(paint(new THREE.PlaneGeometry(R * 0.86, 0.022).translate(R * 0.43, 0, 0).rotateZ(i * 0.4), SHELL.rib, 0.004));
  parts.push(paint(new THREE.PlaneGeometry(0.07, R * 2).translate(0.035, 0, 0), SHELL.rim, 0.005));
  const out = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return out;
}
/** The colours of a shell's valve: its rim and hinge, its inside, its ribs. */
export const SHELL = { rim: '#8d4a7c', inside: '#fbe3bd', rib: '#e3b489' } as const;

/**
 * The half of a pysanka, flat on the floor, its cut edge the hinge, coloured by vertex: a dark field for the figures in a
 * red border with a thin yellow line inside it, a light round under each figure of `p` (the wax's white, so that a
 * figure of every colour reads on the dark), and a yellow star towards its end. `side` -1 is the open half - the blunt
 * end - and +1 a half to choose, the pointed end (`EGG`); turned as `valve` turns it.
 */
export function eggHalf(p: HalfPattern, side: 1 | -1): THREE.BufferGeometry {
  const len = side < 0 ? EGG.blunt : EGG.point, w = EGG.half;
  /** The outline scaled by `k` about the middle of the cut: a half ellipse, the pointed end narrowing towards its tip. */
  const outline = (k: number) => {
    const shape = new THREE.Shape(), n = 28;
    for (let i = 0; i <= n; i++) {
      const t = -Math.PI / 2 + (i / n) * Math.PI, x = Math.cos(t) * len * k;
      const narrow = side > 0 ? 1 - 0.22 * (x / (len * k)) ** 2 : 1;
      const y = Math.sin(t) * w * k * narrow;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.lineTo(0, -w * k);
    return new THREE.ShapeGeometry(shape);
  };
  const paint = (geo: THREE.BufferGeometry, hex: string, y: number) => {
    geo.rotateX(-Math.PI / 2).translate(0, y, 0);
    const c = new THREE.Color(hex), n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };
  const RED = '#c8283a', YELLOW = '#f2c230', FIELD = '#2c1a1e', WAX = '#f7ecd6';
  const parts = [paint(outline(1), RED, 0), paint(outline(0.9), YELLOW, 0.001), paint(outline(0.86), FIELD, 0.002)];
  const star = new THREE.CircleGeometry(0.07, 8).translate(len * 0.8, 0, 0);
  parts.push(paint(star, YELLOW, 0.004));
  for (const f of p) parts.push(paint(new THREE.CircleGeometry(CELL * 0.6, 20).translate((f.col + 0.5) * CELL, side * (f.row - (ROWS - 1) / 2) * CELL, 0), WAX, 0.006));
  const out = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  for (const p of parts) p.dispose();
  return out;
}

function valve(p: HalfPattern, side: 1 | -1, geos: THREE.BufferGeometry[], mats: THREE.Material[], ghost = false, look?: 'snow' | 'egg'): THREE.Group {
  const g = new THREE.Group();
  if (!ghost) {
    const shellGeo = look === 'snow' ? snowHalf(p, side) : look === 'egg' ? eggHalf(p, side) : shellHalf();
    if (side < 0) shellGeo.rotateY(Math.PI);
    geos.push(shellGeo);
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6, emissive: '#ffd27a', emissiveIntensity: 0, side: THREE.DoubleSide });
    mats.push(m);
    g.add(new THREE.Mesh(shellGeo, m));
  }
  for (const f of p) {
    const geo = figureGeometry(f.shape); geo.rotateX(-Math.PI / 2); geos.push(geo);
    const m = new THREE.MeshStandardMaterial({ color: HEX[f.color], roughness: 0.5, transparent: ghost, opacity: ghost ? 0.45 : 1 });
    mats.push(m);
    const fig = new THREE.Mesh(geo, m);
    fig.position.set(side * (f.col + 0.5) * CELL, 0.012, ((ROWS - 1) / 2 - f.row) * CELL);
    g.add(fig);
  }
  return g;
}

export function showHalfInWorld(scene: THREE.Scene, spec: HalfSpec, at: HalfPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldHalfOptions): WorldHalf {
  const { body } = spec;
  const group = new THREE.Group();
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing);       // away from the child
  const sx = Math.cos(at.facing), sz = -Math.sin(at.facing);      // to the child's right
  const y = (x: number, z: number) => o.groundY(x, z) + LIFT;
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const turn = at.facing;      // the valves turn with the place: their "right" is the child's right

  // the open valve at the hinge, its pattern going out to the left
  const open = valve(body.given, -1, geos, mats, false, o.look);
  open.position.set(at.x, y(at.x, at.z), at.z); open.rotation.y = turn;
  group.add(open);
  const hinge = open.position.clone();
  // the ghosts of the mirror (rung 2 of the hint): where the right valve's figures would lie, beyond the hinge
  const ghosts = valve(body.given, 1, geos, mats, true);
  ghosts.position.copy(hinge); ghosts.rotation.y = turn; ghosts.visible = false;
  group.add(ghosts);

  // the valves to choose from, in a row before the shell, towards the child
  const w = R + GAP, n = body.options.length;
  // upright and more than three: two rows (the first half, then the rest nearer the child), each as the one row is
  const rows = o.upright && n > 3 ? 2 : 1, per = Math.ceil(n / rows);
  // the rays of a snowflake reach past its half disc; a pysanka is wider than one across the cut
  const rowStep = R + GAP + (o.look === 'snow' ? 0.4 : o.look === 'egg' ? 2 * EGG.half - R + 0.1 : 0);
  const first = FRONT + (o.look === 'egg' ? 2 * EGG.half + 0.15 - FRONT : 0);
  const valves = body.options.map((p, i) => {
    const v = valve(p, 1, geos, mats, false, o.look);
    const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), k = i - row * per;
    const off = (k - (inRow - 1) / 2) * w - R / 2;      // their hinges in a row, each valve going out to the right of its own
    const front = first + row * rowStep;
    const x = at.x - fx * front + sx * off, z = at.z - fz * front + sz * off;
    v.position.set(x, y(x, z), z); v.rotation.y = turn;
    v.userData = { i, home: v.position.clone() };
    group.add(v);
    return v;
  });
  // a valve is tapped by its middle
  const middle = (v: THREE.Group) => v.position.clone().add(new THREE.Vector3(sx * R / 2, 0.05, sz * R / 2));
  const center = new THREE.Vector3(at.x - fx * FRONT / 2, hinge.y, at.z - fz * FRONT / 2);
  scene.add(group);
  hooks.prompt(spec.prompt);

  let pulse: THREE.Group | null = null, flying: { t: number } | null = null, time = 0;
  const rock = new Map<THREE.Group, number>();
  const right = valves[body.answer];
  const hint: ShownHint | null = hintOf(spec.hint, () => { pulse = right; }, { markUnits: () => { ghosts.visible = true; } });
  const core = taskCore(o.scope, hooks, hint, () => {
    pulse = null;
    scene.remove(group);
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  });

  function pick(v: THREE.Group) {
    if (!core.alive || flying) return;
    if (v !== right) { rock.set(v, -1); void core.mistake(); return; }
    pulse = null; ghosts.visible = false;
    flying = { t: -1 };
    hooks.good();
    core.solve(FLY * 1000 + 300);     // the valve comes onto the hinge, the shell closes, then the task ends
  }

  return {
    kind: 'half', done: core.done, center, facing: at.facing, valves, open,
    extent: {
      side: Math.max(...valves.map((v) => Math.abs((v.position.x - center.x) * sx + (v.position.z - center.z) * sz))) + R + 0.2,
      depth: FRONT / 2 + (rows - 1) * rowStep + R + 0.3,
    },
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: THREE.Group | null = null, bd = o.reach;
      for (const v of valves) { const d = screenDist(middle(v)); if (d < bd) { bd = d; best = v; } }
      if (best) pick(best);
      return true;
    },
    reach: o.reach,
    targets: () => (core.alive && !flying ? valves.map((v) => ({ pos: middle(v), right: v === right, r: R / 2, lit: v === pulse })) : []),
    solve: () => pick(right),
    wrong: () => {
      const v = valves.find((x) => x !== right);
      if (!core.alive || flying || !v) return false;
      pick(v);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'half', phase: core.phase, wrongs: core.wrongs, moves: flying ? 1 : 0, rung: core.rung, progress: [] }),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      if (flying) {
        if (flying.t < 0) flying.t = t;
        const k = Math.min(1, (t - flying.t) / FLY);
        right.position.lerpVectors(right.userData.home as THREE.Vector3, hinge, k).y += Math.sin(k * Math.PI) * 0.4;
      }
      for (const [v, r] of rock) {
        const t0 = r < 0 ? t : r;
        if (r < 0) rock.set(v, t);
        const k = t - t0;
        v.rotation.z = k < 0.5 ? Math.sin(k * 30) * 0.15 * (1 - k / 0.5) : 0;
        if (k >= 0.5) rock.delete(v);
      }
      // the hint's last rung: the right valve glows on and off as it swells - a size of ±10 % alone was hardly seen (2026-12-04)
      for (const v of valves) {
        const on = v === pulse, k = 0.5 + 0.5 * Math.sin(time * 6);
        v.scale.setScalar(on ? 1 + 0.1 * k : 1);
        v.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && 'emissiveIntensity' in m && m.emissive?.getHexString() === 'ffd27a') m.emissiveIntensity = on ? 0.35 + 0.45 * k : 0; });
      }
    },
  };
}
