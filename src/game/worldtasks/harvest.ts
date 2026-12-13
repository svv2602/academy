/**
 * The harvest in the world (WORLD-31 step 6, docs/worlds/seasons.md «Обжинки»: sheaves of ten ears - how many ears are
 * there in all): sheaves tied with a ribbon in two rows, loose ears before them in fives, and number cards on stakes
 * nearest the child. A tap on a card answers; the count's model judges it (`tasks/count.ts`), and a mistake goes the way
 * of every task (`taskviews/flow.ts`): "count the sheaves by tens" said, then the sheaves hop one by one and the ears
 * after them, then the right card pulses. No number stands on a sheaf: they are counted.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { randInt } from '../../core/util';
import type { Rng } from '../../core/rng';
import type { SpokenKey } from '../../ui/strings';
import { count, type CountSpec } from '../tasks/count';
import { tensChoices } from '../tasks/tens';
import { ladder, numberChoices } from '../tasks/types';
import type { WorldScope } from '../scope';
import { hintOf, type ShownHint } from '../taskviews/flow';
import type { TaskHooks } from '../taskviews/panel';
import { taskCore, type WorldTaskShow } from './core';

/** The ears of a sheaf. */
export const PER_SHEAF = 10;

export interface HarvestLines { ask: SpokenKey; tens: SpokenKey; together: SpokenKey }

/**
 * What the harvest is made of (a world's own things counted by tens; none - the sheaves and the ears): `ten()` stands on
 * y = 0, its front to -z, and is no wider than ~0.6 m once scaled (the tens stand 0.74 m apart); `one()` lies with its
 * head away (+z), no wider than ~0.23 m once scaled (the ones lie 0.25 m apart, their rows 0.8 m) - both coloured by
 * their vertices (the material is one). `tenTop` - m from the ground to the top of a ten as it stands, scaled: the frame
 * reaches over the far row's. `thing` - the emoji of what is counted (`body.thing`).
 */
export interface HarvestLook {
  ten(): THREE.BufferGeometry;
  one(): THREE.BufferGeometry;
  tenSize: number;
  oneSize: readonly [number, number, number];
  tenTop: number;
  thing: string;
}

/**
 * The harvest of a level of «Counting»: `tens` sheaves and the loose ears (`n - 10 * tens`). Levels 1-4 give one sheaf
 * and up to five ears (there is no sheaf in a number under ten), 5 up to twenty, 6 whole sheaves, 7 sheaves and ears,
 * 8 ten to nineteen ears beside the sheaves (a ten to be gathered from them).
 */
export function generateHarvest(level: number, rng: Rng, lines: HarvestLines, look: Pick<HarvestLook, 'thing'> = SHEAVES): CountSpec {
  const lv = Math.min(8, Math.max(1, Math.round(level)));
  let tens: number, ears: number;
  if (lv <= 4) { tens = 1; ears = randInt(1, 5, rng); }
  else if (lv === 5) { const n = randInt(11, 20, rng); tens = Math.floor(n / PER_SHEAF); ears = n % PER_SHEAF; }
  else if (lv === 6) { tens = randInt(2, 5, rng); ears = 0; }
  else if (lv === 7) { tens = randInt(1, 9, rng); ears = randInt(1, 9, rng); }
  else { tens = randInt(1, 8, rng); ears = randInt(10, 19, rng); }
  const n = tens * PER_SHEAF + ears;
  const options = lv >= 6 ? tensChoices(rng, n, lv) : numberChoices(rng, n, 30);
  return {
    type: 'count', level: lv, prompt: lines.ask,
    hint: ladder(lines.tens, { key: lines.together, steps: [{ do: 'countTens', which: 'all' }] }, [{ do: 'pulseNext' }]),
    body: { thing: look.thing, n, tilt: [], options, answer: n, tens },
  };
}

/** Where the harvest lies: its middle, and the direction the child looks across it (radians, 0 = +z). */
export interface HarvestPlace { x: number; z: number; facing: number }

export interface WorldHarvestOptions {
  groundY(x: number, z: number): number;
  /** The farthest a tap may land from a card on the screen, in pixels. */
  reach: number;
  scope: WorldScope;
  /** A phone held upright: rows of three sheaves, not five. */
  upright?: boolean;
  /** What is counted: the sheaves and the ears when none. */
  look?: HarvestLook;
}

export interface WorldHarvest extends WorldTaskShow {
  readonly sheaves: THREE.InstancedMesh;
  readonly ears: THREE.InstancedMesh;
  readonly cards: readonly THREE.Group[];
}

const STRAW = '#d9a62e', EAR = '#f2c24a', RIBBON = '#d8334f';
const CARD_Y = 0.55, CARD_R = 0.3;
/** How much larger than their shapes the task's sheaves and loose ears are: counted from the camera's height. */
const SHEAF_SIZE = 1.25, EAR_SIZE = 1.8;
/** A loose ear is shorter than it is wide in scale, and its rows this far apart: two rows of ears must not run together. */
const EAR_LENGTH = 1.2, EAR_ROW = 0.8;

const tint = (g: THREE.BufferGeometry, hex: string) => {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = flat.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return flat;
};
const merged = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts)!; for (const p of parts) p.dispose(); return g; };

/** A sheaf standing on y = 0: straws spreading from the middle up and down, an ear on each, a ribbon round them. */
export function sheafGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0), waist = new THREE.Vector3(0, 0.32, 0);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.399, r = 0.06 + 0.09 * ((i % 3) / 2);
    const foot = new THREE.Vector3(Math.cos(a) * r * 1.2, 0, Math.sin(a) * r * 1.2), head = new THREE.Vector3(-Math.cos(a) * r * 1.7, 0.68 + 0.04 * (i % 2), -Math.sin(a) * r * 1.7);
    for (const [from, to] of [[foot, waist], [waist, head]]) {
      const d = to.clone().sub(from);
      const straw = new THREE.CylinderGeometry(0.018, 0.018, d.length(), 3);
      straw.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize())).translate(from.x + d.x / 2, from.y + d.y / 2, from.z + d.z / 2);
      parts.push(tint(straw, STRAW));
    }
    parts.push(tint(new THREE.OctahedronGeometry(0.055).scale(0.8, 2.1, 0.8).translate(head.x, head.y + 0.09, head.z), EAR));
  }
  parts.push(tint(new THREE.TorusGeometry(0.1, 0.035, 5, 12).rotateX(Math.PI / 2).translate(0, 0.32, 0), RIBBON));
  return merged(parts);
}

/** A loose ear lying on the ground, its head away from the child (+z of its own). */
function earGeometry(): THREE.BufferGeometry {
  const parts = [tint(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 4).rotateX(Math.PI / 2).translate(0, 0.03, -0.09), STRAW),
    tint(new THREE.OctahedronGeometry(0.06).scale(0.8, 0.8, 2).translate(0, 0.05, 0.08), EAR)];
  for (const side of [-1, 1]) parts.push(tint(new THREE.ConeGeometry(0.012, 0.11, 3).rotateX(Math.PI / 2).rotateY(side * 0.35).translate(side * 0.05, 0.05, 0.2), EAR));
  return merged(parts);
}

/** The sheaves of ten ears and the loose ears: the harvest's own look. */
export const SHEAVES: HarvestLook = { ten: sheafGeometry, one: earGeometry, tenSize: SHEAF_SIZE, oneSize: [EAR_SIZE, EAR_SIZE, EAR_LENGTH], tenTop: 0.8, thing: '🌾' };

/** The size of a card's number: «100» is three digits wide and takes a smaller one to stay on its card. */
export const cardFontSize = (n: number) => (n > 99 ? 50 : 68);
const cardTexture = (n: number) => labelTexture(128, 128, canvasFont(700, cardFontSize(n)), String(n), (x) => {
  x.fillStyle = '#f4e4c2'; x.beginPath(); x.roundRect(6, 6, 116, 116, 24); x.fill();
  x.fillStyle = '#5a1640'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n), 64, 70);
});

export function showHarvestInWorld(scene: THREE.Scene, spec: CountSpec, at: HarvestPlace, hooks: Pick<TaskHooks, 'prompt' | 'wrong' | 'hint' | 'good'>, o: WorldHarvestOptions): WorldHarvest {
  const { n, options } = spec.body, tens = spec.body.tens ?? Math.floor(n / PER_SHEAF), loose = n - tens * PER_SHEAF;
  const look = o.look ?? SHEAVES;
  const fx = Math.sin(at.facing), fz = Math.cos(at.facing), rx = -fz, rz = fx;
  /** u to the child's right, v away from the child, on the ground. */
  const local = (u: number, v: number, y = 0) => {
    const x = at.x + rx * u + fx * v, z = at.z + rz * u + fz * v;
    return new THREE.Vector3(x, o.groundY(x, z) + y, z);
  };
  const group = new THREE.Group();
  group.name = 'harvest';
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { owned.push(x); return x; };
  const straw = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }));

  const STEP = 0.74, COL = 0.25;
  const perRow = o.upright ? 3 : 5, rows = Math.ceil(tens / perRow);
  const sheafAt = Array.from({ length: tens }, (_, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, tens - row * perRow);
    // every second row stands in the gaps of the one before it: a ribbon is not hidden behind the sheaf in front
    const shift = row ? ((perRow - inRow + row) % 2) * (STEP / 2) : 0;
    return local(((i % perRow) - (inRow - 1) / 2) * STEP + shift, 0.75 + row * STEP);
  });
  const sheaves = new THREE.InstancedMesh(own(look.ten()), straw, Math.max(1, tens));
  // ears in fives: two fives side by side with a gap between them, a row under a row
  const earAt = Array.from({ length: loose }, (_, i) => {
    const inFive = i % 5, five = Math.floor(i / 5), inRow = Math.min(10, loose - Math.floor(i / 10) * 10);
    const column = inFive + (five % 2) * 5, width = inRow > 5 ? 10 : inRow;
    const gap = column >= 5 ? COL * 0.8 : 0, middle = width > 5 ? (width - 1) / 2 * COL + COL * 0.4 : (width - 1) / 2 * COL;
    return local(column * COL + gap - middle, -0.05 - Math.floor(i / 10) * EAR_ROW);
  });
  const ears = new THREE.InstancedMesh(own(look.one()), straw, Math.max(1, loose));
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.facing), m = new THREE.Matrix4();
  const size = new Map<THREE.InstancedMesh, THREE.Vector3>([[sheaves, new THREE.Vector3().setScalar(look.tenSize)], [ears, new THREE.Vector3(...look.oneSize)]]);
  const put = (mesh: THREE.InstancedMesh, i: number, p: THREE.Vector3, lift: number) => {
    m.compose(new THREE.Vector3(p.x, p.y + lift, p.z), turn, size.get(mesh)!);
    mesh.setMatrixAt(i, m);
    mesh.instanceMatrix.needsUpdate = true;
  };
  sheafAt.forEach((p, i) => put(sheaves, i, p, 0));
  earAt.forEach((p, i) => put(ears, i, p, 0));
  sheaves.count = tens; ears.count = loose;
  sheaves.castShadow = true;
  sheaves.computeBoundingSphere(); ears.computeBoundingSphere();
  group.add(sheaves, ears);

  const boardGeo = own(new THREE.BoxGeometry(0.5, 0.5, 0.06)), stakeGeo = own(new THREE.CylinderGeometry(0.035, 0.035, CARD_Y, 6).translate(0, CARD_Y / 2, 0));
  const stakeMat = own(new THREE.MeshStandardMaterial({ color: '#8a5230', roughness: 0.8 }));
  const front = -1.05 - (loose > 10 ? EAR_ROW : 0);
  const cards = options.map((value, i) => {
    const card = new THREE.Group();
    card.name = `harvest-card-${i}`;
    card.position.copy(local((i - (options.length - 1) / 2) * 0.7, front));
    const mat = own(new THREE.MeshStandardMaterial({ color: '#c98f4a', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.7 }));
    const board = new THREE.Mesh(boardGeo, mat);
    board.position.y = CARD_Y; board.rotation.y = at.facing + Math.PI; board.castShadow = true;
    const texture = cardTexture(value);
    if (texture) own(texture);
    const label = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: texture, depthTest: false, color: texture ? 0xffffff : 0xf4e4c2 })));
    label.scale.setScalar(0.42); label.position.y = CARD_Y; label.renderOrder = 3;
    card.add(new THREE.Mesh(stakeGeo, stakeMat), board, label);
    card.userData = { value, x: card.position.x, y: card.position.y, mat };
    group.add(card);
    return card;
  });
  scene.add(group);
  hooks.prompt(spec.prompt);

  let pulse: THREE.Group | null = null, moves = 0, time = 0;
  /** The second rung: from when the sheaves hop one by one, then the ears (-1: from the next frame). */
  let counting: number | null = null;
  const shake = new Map<THREE.Group, number>();
  const right = () => cards.find((c) => c.userData.value === spec.body.answer)!;
  const hint: ShownHint | null = hintOf(spec.hint, null, {
    countTens: () => { counting = -1; },
    pulseNext: () => { pulse = right(); },
  });
  const core = taskCore(o.scope, hooks, hint, () => {
    pulse = null; counting = null;
    scene.remove(group);
    sheaves.dispose(); ears.dispose();
    for (const x of owned) x.dispose();
  });

  function pick(card: THREE.Group) {
    if (!core.alive) return;
    if (count.answer(spec, null, card.userData.value as number) !== 'right') {
      shake.set(card, -1);
      void core.mistake();
      return;
    }
    moves = 1; pulse = card; counting = null;
    (card.userData.mat as THREE.MeshStandardMaterial).emissiveIntensity = 0.6;
    hooks.good();
    core.solve(900);
  }
  const top = (c: THREE.Group) => c.position.clone().setY(c.position.y + CARD_Y);

  // along the view: from below the cards to over the far sheaves' ears (their height seen as depth)
  const lo = front - 0.35, hi = 0.75 + (rows - 1) * STEP + look.tenTop, center = local(0, (lo + hi) / 2, 0.35);
  const side = Math.max((Math.min(tens, perRow) * STEP) / 2 + 0.2, (options.length * 0.7) / 2, loose > 5 ? 10 * COL / 2 + 0.3 : 0);
  // the question's scroll is over the top of the screen: the things go into what is left under it
  const depth = ((hi - lo) / 2) * 1.3;
  return {
    kind: 'harvest', done: core.done, sheaves, ears, cards, center, facing: at.facing,
    extent: { side, depth }, lookUp: depth * 0.34,
    tap: (screenDist) => {
      if (!core.alive) return false;
      let best: THREE.Group | null = null, bd = o.reach;
      for (const c of cards) { const d = screenDist(top(c)); if (d < bd) { bd = d; best = c; } }
      if (best) pick(best);
      return true;
    },
    reach: o.reach,
    solve: () => pick(right()),
    wrong: () => {
      if (!core.alive) return false;
      pick(cards.find((c) => c.userData.value !== spec.body.answer)!);
      return true;
    },
    close: () => core.close(),
    state: () => ({ kind: 'harvest', phase: core.phase, wrongs: core.wrongs, moves, rung: core.rung, progress: [] }),
    targets: () => (core.alive ? cards.map((c) => ({ pos: top(c), right: c.userData.value === spec.body.answer, r: CARD_R, lit: c === pulse })) : []),
    progress: () => [],
    resume: () => {},
    update: (t) => {
      time = t;
      if (counting === -1) counting = time;
      if (counting !== null) {
        const since = time - counting, hop = (k: number) => (k > 0 && k < 1 ? Math.sin(k * Math.PI) * 0.22 : 0);
        const afterSheaves = tens * 0.6;
        sheafAt.forEach((p, i) => put(sheaves, i, p, hop((since - i * 0.6) / 0.6)));
        earAt.forEach((p, i) => put(ears, i, p, hop((since - afterSheaves - i * 0.3) / 0.3)));
        if (since > afterSheaves + loose * 0.3 + 0.1) counting = null;
      }
      for (const c of cards) {
        let s = shake.get(c);
        if (s === -1) { shake.set(c, time); s = time; }
        const k = s === undefined ? 0 : time - s;
        if (s !== undefined && k > 0.4) shake.delete(c);
        c.position.x = (c.userData.x as number) + (s === undefined ? 0 : Math.sin(k * 40) * 0.05 * (1 - k / 0.4));
        c.scale.setScalar(c === pulse ? 1 + 0.1 * (0.5 + 0.5 * Math.sin(time * 6)) : 1);
      }
    },
  };
}
