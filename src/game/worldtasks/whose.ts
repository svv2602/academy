/**
 * "Whose track is it?" played in the world (the reserve's tracks, docs/worlds/world-6.md «Задания, разыгранные в мире»
 * item 1, the sequel of WORLD-15): at the end of a trail the animal that left it stands, one of its prints lies big on
 * the ground before it, and three cards stand in a row, each with a print. A tap on a card answers: the one with the
 * animal's print is right - it lifts and the task ends; another sways (nothing is taken away), the course of a mistake
 * and the end are the frame's (./core.ts). The cards are of three kinds of animal, never the roe's and the boar's
 * together (two halves of a hoof both: too alike for the age, the document). From level 3 a look-alike of the answer is
 * among them when it has one (a paw among paws). It is a task of «Класифікація»: the world records it.
 *
 * The hint: "look once more"; then the print on the ground ringed and a wrong card gone pale (`frameAlike`, "let us find
 * the ones alike together"); then the right card glowing (`pulseAnswer`).
 *
 * Like every show of a task it draws no random numbers. It is the world's to open it, to wire the close button and to
 * call `update` in its frame.
 */
import * as THREE from 'three';
import { shuffle } from '../../core/util';
import type { Rng } from '../../core/rng';
import { PRINTS, drawPrint, type PrintKind } from '../prints';
import type { WorldScope } from '../scope';
import { ladder, type Hint } from '../tasks/types';
import { hintOf } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { taskCore, type WorldTaskShow } from './core';

/** The animals whose trail may be followed, and the prints that are only ever a card beside them. */
export const TRAIL_ANIMALS = ['hare', 'lis', 'roe', 'boar', 'badger'] as const satisfies readonly PrintKind[];
export type TrailAnimal = typeof TRAIL_ANIMALS[number];
const CARD_KINDS: readonly PrintKind[] = ['hare', 'lis', 'roe', 'boar', 'badger', 'bird', 'bear'];
/** Prints alike: a paw with its toes in a row, two halves of a hoof. */
const ALIKE: readonly (readonly PrintKind[])[] = [['lis', 'badger', 'bear'], ['roe', 'boar']];
/** Never on the cards together (the document: «следы кабана и оленя рядом не ставятся — похожи»). */
const APART: readonly [PrintKind, PrintKind][] = [['roe', 'boar']];

export interface WhoseSpec {
  type: 'whose';
  level: number;
  /** The animal of the trail. */
  animal: TrailAnimal;
  /** The prints on the cards, left to right as the child sees them. */
  cards: PrintKind[];
  /** The card with the animal's print. */
  answer: number;
  hint: Hint;
}

export const WHOSE_HINT: Hint = ladder('h_simon', { key: 'h2_odd', steps: [{ do: 'frameAlike' }] });

const apart = (a: PrintKind, b: PrintKind) => APART.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const alikeOf = (k: PrintKind) => ALIKE.find((g) => g.includes(k))?.filter((x) => x !== k) ?? [];

/** The cards for `animal` at `level`: its print and two others, none of them kept apart from another. */
export function generateWhose(level: number, animal: TrailAnimal, rng: Rng): WhoseSpec {
  const others = CARD_KINDS.filter((k) => k !== animal && !apart(k, animal));
  const near = alikeOf(animal).filter((k) => others.includes(k));
  const far = others.filter((k) => !near.includes(k));
  // up to level 2 the two others are unlike the answer; from 3 one of them is alike, where it has one
  const pool = level >= 3 && near.length ? [shuffle(near, rng)[0], ...shuffle(far, rng)] : shuffle(far, rng);
  const two: PrintKind[] = [];
  for (const k of pool) if (two.length < 2 && !two.some((t) => apart(t, k))) two.push(k);
  const cards = shuffle([animal, ...two], rng);
  return { type: 'whose', level, animal, cards, answer: cards.indexOf(animal), hint: WHOSE_HINT };
}

/** Where the task stands: the middle of the row of cards, the ground's height there, the direction the child looks. */
export interface WhosePlace { x: number; z: number; y: number; facing: number }
export interface WorldWhoseOptions {
  reach: number;
  scope: WorldScope;
  /** The prompt said as it opens (the world's own line); the shared one by default. */
  prompt?: () => void;
}
export interface WorldWhose extends WorldTaskShow {
  /** The cards, left to right; each holds its index in `userData.i`. */
  readonly cards: readonly THREE.Group[];
}

const CARD = 0.8;          // m: a card's side (a finger on a phone: tools/world-pass.mjs MIN_TAP_PX)
const GAP = 1.05;          // m between the middles of two cards
const CARD_Y = 0.75;       // m: the middle of a card over the ground
const LIFT = 0.5;          // s the right card takes to lift before the task ends
const INK = '#4a2f17';     // the prints' colour, the trail's own

/** A card's face: a light board with the print in the middle (null with no canvas - a unit test). */
function cardTexture(kind: PrintKind): THREE.Texture | null {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const x = c?.getContext?.('2d');
  if (!c || !x) return null;
  c.width = c.height = 256;
  x.fillStyle = '#f3e6c8'; x.beginPath(); x.roundRect(8, 8, 240, 240, 36); x.fill();
  x.strokeStyle = '#8a6a3f'; x.lineWidth = 8; x.stroke();
  drawPrint(x, kind, 128, 140, 620, INK);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function showWhoseInWorld(scene: THREE.Scene, spec: WhoseSpec, at: WhosePlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldWhoseOptions): WorldWhose {
  const group = new THREE.Group();
  group.name = 'whose-cards';
  group.position.set(at.x, at.y, at.z); group.rotation.y = at.facing + Math.PI;
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const boardGeo = own(new THREE.BoxGeometry(CARD + 0.08, CARD + 0.08, 0.06)), faceGeo = own(new THREE.PlaneGeometry(CARD, CARD));
  const postGeo = own(new THREE.CylinderGeometry(0.035, 0.04, CARD_Y, 6).translate(0, CARD_Y / 2, 0));
  const wood = own(new THREE.MeshStandardMaterial({ color: '#8a6a3f', roughness: 0.9 }));
  // the cards in the group's frame: x across (left to right as the child sees them: the group is turned to face her)
  const cards = spec.cards.map((kind, i) => {
    const g = new THREE.Group();
    g.position.set((i - 1) * GAP, 0, 0);      // -x of the group is her left (as the rink's button)
    g.userData = { i, kind };
    const post = new THREE.Mesh(postGeo, wood); post.position.y = -CARD_Y;
    const board = new THREE.Mesh(boardGeo, wood);
    const tex = cardTexture(kind);
    if (tex) own(tex);
    const faceMat = own(new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.8, emissive: '#ffc21a', emissiveIntensity: 0 }));
    const face = new THREE.Mesh(faceGeo, faceMat); face.position.z = 0.035;      // facing her (+z of the group)
    g.add(post, board, face);
    g.position.y = CARD_Y;
    group.add(g);
    return g;
  });
  // the print on the ground before the cards, big: the sample the trail ended with; its ring is the second rung
  const sample = new THREE.Group();
  const inkMat = own(new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  for (const [x, z, rx, rz, turn = 0] of PRINTS[spec.animal] as readonly (readonly number[])[]) {
    const m = new THREE.Mesh(own(new THREE.CircleGeometry(1, 12).scale(rx * 2.4, rz * 2.4, 1).rotateZ(-turn).translate(x * 2.4, z * 2.4, 0).rotateX(-Math.PI / 2)), inkMat);
    sample.add(m);
  }
  const ring = new THREE.Mesh(own(new THREE.RingGeometry(0.4, 0.47, 32).rotateX(-Math.PI / 2)), own(new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9 })));
  ring.visible = false;
  sample.add(ring);
  // between her and the cards (+z of the group is toward her), its toes toward the cards
  sample.position.set(0, 0.03, 0.95);
  group.add(sample);
  scene.add(group);
  group.updateMatrixWorld(true);
  if (o.prompt) o.prompt(); else hooks.prompt('task_go_2');

  let time = 0, alike = false, pulse = false, pale = -1, sway: { i: number; t: number } | null = null, liftAt = -1;
  const core = taskCore(o.scope, hooks, hintOf(spec.hint, () => { pulse = true; }, {
    // the second rung: the sample ringed, the first wrong card from the left gone pale
    frameAlike: () => { alike = true; pale = spec.cards.findIndex((_, i) => i !== spec.answer); },
  }), () => { scene.remove(group); for (const d of disposables) d.dispose(); });
  const centerOf = (g: THREE.Group) => g.getWorldPosition(new THREE.Vector3());

  function pick(i: number) {
    if (!core.alive || liftAt >= 0) return;
    if (i !== spec.answer) { sway = { i, t: -1 }; void core.mistake(); return; }
    alike = false; pulse = false; pale = -1;
    liftAt = time;
    hooks.good();
    core.solve(LIFT * 1000 + 300);
  }

  return {
    kind: 'whose', done: core.done, cards, facing: at.facing,
    center: group.localToWorld(new THREE.Vector3(0, CARD_Y * 0.6, 0.4)),
    extent: { side: GAP + CARD / 2 + 0.15, depth: 1.3 },
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best = -1, bd = o.reach;
      cards.forEach((g, i) => { const d = screenDist(centerOf(g)); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) pick(best);
      return true;
    },
    solve: () => pick(spec.answer),
    wrong: () => {
      if (!core.alive || liftAt >= 0) return false;
      pick(spec.answer === 0 ? 1 : 0);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'whose', phase: core.phase, wrongs: core.wrongs, moves: core.phase === 'solved' ? 1 : 0, rung: core.rung, progress: [] }),
    reach: o.reach,
    targets: () => (core.alive && liftAt < 0 ? cards.map((g, i) => ({ pos: centerOf(g), right: i === spec.answer, r: CARD / 2, lit: pulse && i === spec.answer })) : []),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      ring.visible = alike;
      cards.forEach((g, i) => {
        const face = g.children[2] as THREE.Mesh, m = face.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = pulse && i === spec.answer ? 0.35 + Math.sin(t * 6) * 0.2 : 0;
        m.color.set(i === pale ? '#9a9a9a' : '#ffffff');
        g.position.y = CARD_Y + (liftAt >= 0 && i === spec.answer ? Math.sin(Math.min(1, (t - liftAt) / LIFT) * Math.PI) * 0.25 : 0);
      });
      if (sway) {
        if (sway.t < 0) sway.t = t;
        const k = t - sway.t;
        cards[sway.i].rotation.z = k < 0.6 ? Math.sin(k * 25) * 0.15 * (1 - k / 0.6) : 0;
        if (k >= 0.6) sway = null;
      }
    },
  };
}
