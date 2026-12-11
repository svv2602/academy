/**
 * «Сніговик» - the winter request of the first world (WORLD-31, docs/worlds/seasons.md «Просьбы сезона»): "numbers in
 * order" played in the world as the stones are (./stones.ts), the description the panel's (`tasks/order.ts`). The
 * balls of snow lie before the snowman's place in two rows, each with its number; a tap on one (by its distance on the
 * screen) answers with its number: the right one rolls onto the snowman, a size smaller than the one under it, a wrong
 * one rocks and stays (nothing is taken away). The balls on the snow are all of one size: the size says nothing of
 * the answer. The last ball on, the snowman gets its eyes, its carrot and its hat, and stays (`keep`).
 *
 * The hint goes by the rungs of the description: the way said only, then the balls lit one by one from the smallest
 * (`track`), then the next ball pulses (`pulseNext`). Like every show of a task it draws no random numbers.
 */
import * as THREE from 'three';
import type { WorldScope } from '../scope';
import { order, type OrderSpec } from '../tasks/order';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { numberTexture } from '../../core/canvas-text';
import { taskCore, type WorldTaskShow } from './core';

/** Where the snowman stands (its foot) and the direction the child looks at it from the balls, in radians. */
export interface SnowmanPlace { x: number; z: number; facing: number }

export interface WorldSnowmanOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a ball on the screen, in pixels. */
  reach: number;
  scope: WorldScope;
  /** Solved, the snowman is handed to the world (it stands on); closed, it goes. */
  keep?(snowman: THREE.Group): void;
}

export interface WorldSnowman extends WorldTaskShow {
  /** The balls in the order of `shown`; each holds its number in `userData.n` and, once on, its place in `userData.at`. */
  readonly balls: readonly THREE.Mesh[];
  /** The places of the balls on the snowman, from its foot up. */
  readonly places: readonly THREE.Vector3[];
}

const GAP = 0.95;         // m between two balls of a row
const ROW = 0.95;         // m between the two rows
const LABEL = 0.5;        // m: the number over a ball
/** m: a ball on the snow, for a finger (tools/world-pass.mjs MIN_TAP_PX). */
export const BALL_R = 0.38;
const TAP_UP = 0.25;      // m over a ball's middle where a tap on it is measured from
/** m from the middle of the rows of balls to the snowman's foot. */
export const AHEAD = 1.8;
/** m: the radius of the ball at the foot, and how much smaller each one over it. */
export const FOOT_R = 0.5, SMALLER = 0.82;
const ROLL = 0.55;        // s of game time a ball takes to roll onto its place
// The snow of the balls and the tint of their numbers stay under the bloom's threshold (src/core/renderer.ts, 0.9): on
// white snow lit by the winter sun a ball of near white and its cream label glowed into one blur at q2 - the numbers
// could not be read (the walkthrough's pictures, 2026-12-11). The colour of the ground's snow (fairy/terrain.ts snowB).
const SNOW = '#dde5f3';
const LABEL_TINT = '#d6d6d6';

/** The places of `n` balls on a snowman standing at `foot` (the ground under it): from the foot up, each sitting a little into the one under it. */
export function snowmanPlaces(foot: THREE.Vector3, n: number): { at: THREE.Vector3; r: number }[] {
  const out: { at: THREE.Vector3; r: number }[] = [];
  let r = FOOT_R, y = foot.y + r * 0.85;      // the foot sits a little into the snow
  for (let i = 0; i < n; i++) {
    out.push({ at: new THREE.Vector3(foot.x, y, foot.z), r });
    const next = r * SMALLER;
    y += (r + next) * 0.78; r = next;         // each sits into the one under it
  }
  return out;
}

export function showSnowmanInWorld(scene: THREE.Scene, spec: OrderSpec, at: SnowmanPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldSnowmanOptions): WorldSnowman {
  const st = order.start(spec), { shown, sorted } = spec.body;
  const group = new THREE.Group();
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing);          // from the balls to the snowman
  const sx = Math.cos(at.facing), sz = -Math.sin(at.facing);         // along the rows
  const ground = (x: number, z: number) => o.groundY(x, z);
  const fx0 = at.x + fx * AHEAD, fz0 = at.z + fz * AHEAD;
  const foot = new THREE.Vector3(fx0, ground(fx0, fz0), fz0);
  const stack = snowmanPlaces(foot, sorted.length), places = stack.map((p) => p.at);

  // one geometry, one material for the snow: the lit and pulsing ball is told by its emissive - a material each
  const ballGeo = new THREE.IcosahedronGeometry(1, 3);
  const textures: THREE.Texture[] = [];
  // where the next ball goes: a ring of light on the snow at first, then round the top ball
  const ghostGeo = new THREE.TorusGeometry(1, 0.06, 8, 32);
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.7, depthWrite: false });
  const ghost = new THREE.Mesh(ghostGeo, ghostMat);
  ghost.rotation.x = -Math.PI / 2;
  group.add(ghost);
  const cols = Math.ceil(shown.length / 2);
  const balls = shown.map((n, i) => {
    const row = i < cols ? 0 : 1, col = row === 0 ? i : i - cols, inRow = row === 0 ? cols : shown.length - cols;
    const off = (col - (inRow - 1) / 2) * GAP, back = row * ROW;
    const x = at.x + sx * off - fx * back, z = at.z + sz * off - fz * back;
    const mat = new THREE.MeshStandardMaterial({ color: SNOW, emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.9 });
    mat.userData.noSnow = true;
    const b = new THREE.Mesh(ballGeo, mat);
    b.scale.setScalar(BALL_R);
    b.position.set(x, ground(x, z) + BALL_R * 0.85, z);
    b.userData = { n, home: b.position.clone(), at: -1 };
    b.castShadow = true;
    const tex = numberTexture(n);
    if (tex) {
      textures.push(tex);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, color: LABEL_TINT }));
      // the label is a child of a scaled ball: its size and its height over it divided by the ball's scale
      label.scale.setScalar(LABEL / BALL_R); label.position.y = 0.5 / BALL_R + 0.5; label.renderOrder = 2;
      b.add(label);
    }
    group.add(b);
    return b;
  });
  // the face, the carrot and the hat: shown on the top ball once the last one is on
  const face = new THREE.Group();
  const coal = new THREE.MeshStandardMaterial({ color: '#2b2b33', roughness: 0.6 }), carrotMat = new THREE.MeshStandardMaterial({ color: '#ff8a2a', roughness: 0.6 });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#c0395a', roughness: 0.7 });
  const eyeGeo = new THREE.SphereGeometry(0.06, 8, 6), noseGeo = new THREE.ConeGeometry(0.06, 0.3, 8), hatGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.26, 14), brimGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(eyeGeo, coal); e.position.set(s * 0.12, 0.08, 0.27); face.add(e); }
  const nose = new THREE.Mesh(noseGeo, carrotMat); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.02, 0.4); face.add(nose);
  const hat = new THREE.Mesh(hatGeo, hatMat); hat.position.y = 0.4; face.add(hat);
  const brim = new THREE.Mesh(brimGeo, hatMat); brim.position.y = 0.27; face.add(brim);
  for (const m of [coal, carrotMat, hatMat]) m.userData.noSnow = true;
  face.visible = false;
  group.add(face);

  const center = new THREE.Vector3(at.x + fx * AHEAD * 0.45, ground(at.x, at.z), at.z + fz * AHEAD * 0.45);
  scene.add(group);
  hooks.prompt(spec.prompt);

  const rolls = new Map<THREE.Mesh, { from: THREE.Vector3; to: THREE.Vector3; r: number; t: number }>();
  const rock = new Map<THREE.Mesh, number>();
  let pulse: THREE.Mesh | null = null, tracking: { t: number } | null = null, time = 0;
  const left = () => balls.filter((b) => (b.userData.at as number) < 0);
  const tapPoint = (b: THREE.Mesh) => b.position.clone().setY(b.position.y + TAP_UP);
  const hint: ShownHint | null = hintOf(spec.hint, null, {
    track: () => { tracking = { t: time }; },
    pulseNext: () => { pulse = balls.find((b) => b.userData.n === order.solution(spec, st)[0]) ?? null; },
  });
  const free = () => {
    scene.remove(group);
    for (const x of [ballGeo, ghostGeo, eyeGeo, noseGeo, hatGeo, brimGeo]) x.dispose();
    for (const m of [ghostMat, coal, carrotMat, hatMat]) m.dispose();
    for (const b of balls) (b.material as THREE.Material).dispose();
    for (const t of textures) t.dispose();
  };
  const placeGhost = () => {
    const i = st.next;
    ghost.visible = i < places.length;
    if (!ghost.visible) return;
    const p = stack[i];
    if (i === 0) { ghost.position.set(foot.x, foot.y + 0.05, foot.z); ghost.scale.setScalar(p.r); ghost.rotation.x = -Math.PI / 2; }
    else { ghost.position.copy(p.at); ghost.scale.setScalar(p.r * 1.05); ghost.rotation.x = -Math.PI / 2; }
  };
  placeGhost();
  const core = taskCore(o.scope, hooks, hint, (solved) => {
    pulse = null; tracking = null;
    if (solved && o.keep) {
      ghost.visible = false;
      for (const b of balls) { (b.material as THREE.MeshStandardMaterial).emissiveIntensity = 0; for (const c of b.children) c.visible = false; }
      o.keep(group);
    } else free();
  });

  function pick(b: THREE.Mesh) {
    if (!core.alive || (b.userData.at as number) >= 0) return;
    const out = order.answer(spec, st, b.userData.n as number);
    if (out === 'ignored') return;
    if (out === 'wrong') { rock.set(b, -1); void core.mistake(); return; }
    const i = st.next - 1;
    b.userData.at = i;
    rolls.set(b, { from: b.position.clone(), to: places[i].clone(), r: stack[i].r, t: -1 });
    for (const c of b.children) c.visible = false;     // on the snowman its number is not needed: the order is made
    pulse = null; tracking = null;
    placeGhost();
    hooks.good();
    if (out === 'right') core.solve(ROLL * 1000 + 400);
  }
  const solve = () => { for (const n of order.solution(spec, st)) { const b = balls.find((x) => x.userData.n === n && (x.userData.at as number) < 0); if (b) pick(b); } };

  return {
    kind: 'snowman', done: core.done, center, balls, places, facing: at.facing,
    extent: {
      side: Math.max(...balls.map((b) => Math.abs((b.position.x - center.x) * sx + (b.position.z - center.z) * sz))) + 0.5,
      depth: Math.max(...[...balls.map((b) => b.position), foot].map((p) => Math.abs((p.x - center.x) * fx + (p.z - center.z) * fz))) + 0.6,
    },
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: THREE.Mesh | null = null, bd = o.reach;
      for (const b of left()) { const d = screenDist(tapPoint(b)); if (d < bd) { bd = d; best = b; } }
      if (best) pick(best);
      return true;
    },
    solve,
    wrong: () => {
      if (!core.alive) return false;
      const want = order.solution(spec, st)[0];
      const b = left().find((x) => x.userData.n !== want);
      if (!b) return false;
      pick(b);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'snowman', phase: core.phase, wrongs: core.wrongs, moves: st.next, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => (core.alive ? left().map((b) => ({ pos: tapPoint(b), right: b.userData.n === order.solution(spec, st)[0], r: BALL_R, lit: b === pulse })) : []),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      for (const [b, h] of rolls) {
        if (h.t < 0) h.t = t;
        const k = Math.min(1, (t - h.t) / ROLL);
        b.position.lerpVectors(h.from, h.to, k).y += Math.sin(k * Math.PI) * 0.6;
        b.scale.setScalar(THREE.MathUtils.lerp(BALL_R, h.r, k));
        b.rotation.x += 0.15;
        if (k >= 1) {
          rolls.delete(b); b.rotation.set(0, 0, 0);
          if (st.next === places.length && rolls.size === 0) {
            const top = stack[stack.length - 1];
            face.position.copy(top.at); face.rotation.y = at.facing + Math.PI; face.scale.setScalar(top.r / 0.3);
            face.visible = true;
          }
        }
      }
      for (const [b, r] of rock) {
        const t0 = r < 0 ? t : r;
        if (r < 0) rock.set(b, t);
        const k = t - t0;
        b.rotation.z = k < 0.5 ? Math.sin(k * 30) * 0.2 * (1 - k / 0.5) : 0;
        if (k >= 0.5) rock.delete(b);
      }
      const rest = sorted.filter((n) => left().some((b) => b.userData.n === n));
      const lit = tracking ? rest[Math.floor((t - tracking.t) / 0.6)] : undefined;
      if (tracking && lit === undefined) tracking = null;
      for (const b of left()) {
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity = b.userData.n === lit ? 0.6 : 0;
        if (!rolls.has(b)) b.scale.setScalar(b === pulse ? BALL_R * (1 + 0.12 * (0.5 + 0.5 * Math.sin(t * 6))) : BALL_R);
      }
      ghostMat.opacity = 0.45 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3));
    },
  };
}
