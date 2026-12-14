/**
 * «Ланцюжок доміно» of «Моя галявина» (the customer 2026-12-13: «Праздник фонарей, цепная реакция на галявине и
 * дверь-тайник - делаем»; «Набор ×10 + подарки ×5», «Нет, это игрушка», «Угадайка позже, голос да»): big wooden dominoes
 * of her height stood on the plot as any piece, one in a cell on the ground; a push on the first, and they fall one by one,
 * each with a note, a chime at the end; a while after, they stand up again in a wave. A toy: no star, no task, no loss - a
 * chain with a gap simply ends there.
 *
 * Pure but for the shape: the chain is read from the plot (./grid.ts), the fall is a little machine of states (not
 * physics) the place steps each frame (src/worlds/glade/plot.ts) and the view draws by (./render.ts `tilt`).
 *
 * The way a domino falls is its turn: its face looks along its own +z, turned a quarter a step as every piece (`rot` 0:
 * +z of the plot, 1: +x, 2: -z, 3: -x). Falling, it pushes the domino in the next cell that way, whatever that one's turn:
 * the pushed one falls its own way - so turns make a snake and a corner. No diagonals and no forks: a rule she sees.
 */
import * as THREE from 'three';
import { PALETTE } from '../../core/style';
import { box, coloured, merge } from './parts';
import type { Grid } from './grid';

/** The kind of a domino on the plot; one kind, its colour by its place in its chain (DOMINO_COLOURS). */
export const DOMINO = 'domino';
export const isDomino = (kind: string) => kind === DOMINO;
/** m: a domino, her height (≈1.1 m): wide, tall, thick. */
export const DOMINO_SIZE = { w: 0.5, h: 1.15, d: 0.16 } as const;
/** The colours of a chain, one domino after another: the five worlds' (the first world's rose, the sea, the forest, Sweet Land's, the sky's gold). */
export const DOMINO_COLOURS = [PALETTE.rose, PALETTE.sky, PALETTE.leaf, PALETTE.lilac, PALETTE.gold] as const;

/** The way a domino of turn `rot` falls, in cells: [dx, dz]. */
export const fallWay = (rot: number): readonly [number, number] => [[0, 1], [1, 0], [0, -1], [-1, 0]][((rot % 4) + 4) % 4] as [number, number];

/** A domino of the plot: its cell and turn. */
export interface Stone { x: number; z: number; rot: number }
const key = (x: number, z: number) => `${x},${z}`;

/** The dominoes standing on the plot (on the ground: the building lets them stand nowhere else). */
export function dominoes(g: Grid): Stone[] {
  const out: Stone[] = [];
  g.cols.forEach((col, i) => { const p = col[0]; if (p && isDomino(p.kind)) out.push({ x: i % g.w, z: Math.floor(i / g.w), rot: p.rot }); });
  return out;
}

/** The chain a push on the domino at (x, z) brings down, in order: each the next that way, until a cell with none or one fallen already. */
export function chainFrom(g: Grid, x: number, z: number): Stone[] {
  const by = new Map(dominoes(g).map((s) => [key(s.x, s.z), s]));
  const out: Stone[] = [], seen = new Set<string>();
  for (let s = by.get(key(x, z)); s && !seen.has(key(s.x, s.z)); ) {
    seen.add(key(s.x, s.z)); out.push(s);
    const [dx, dz] = fallWay(s.rot);
    s = by.get(key(s.x + dx, s.z + dz));
  }
  return out;
}

/**
 * The heads of the plot's chains: dominoes no other one falls onto (where a push starts a chain); a ring of them has no
 * head - its first in the plot's order stands for one. Longest chain first.
 */
export function heads(g: Grid): Stone[] {
  const all = dominoes(g), hit = new Set(all.map((s) => { const [dx, dz] = fallWay(s.rot); return key(s.x + dx, s.z + dz); }));
  const out = all.filter((s) => !hit.has(key(s.x, s.z)));
  // a domino in a ring only (every one hit): the first of the ring heads it
  const covered = new Set(out.flatMap((h) => chainFrom(g, h.x, h.z).map((s) => key(s.x, s.z))));
  for (const s of all) if (!covered.has(key(s.x, s.z))) { out.push(s); for (const c of chainFrom(g, s.x, s.z)) covered.add(key(c.x, c.z)); }
  return out.sort((a, b) => chainFrom(g, b.x, b.z).length - chainFrom(g, a.x, a.z).length);
}

/** The place of each domino in its chain (from its head, 0 first): its colour (DOMINO_COLOURS). */
export function orderOf(g: Grid): Map<string, number> {
  const out = new Map<string, number>();
  for (const h of heads(g)) chainFrom(g, h.x, h.z).forEach((s, i) => { if (!out.has(key(s.x, s.z))) out.set(key(s.x, s.z), i); });
  return out;
}

/** rad: a domino leans on the next one at this angle as it hits it (its top reaches the next one's back face). */
export const LEAN = Math.asin((1 - DOMINO_SIZE.d) / DOMINO_SIZE.h);
/** rad: a domino resting on one that lies flat (it cannot lie down over it). */
export const REST = 1.25;
/** rad: the last one lies on the ground (a little short of flat: its thickness). */
export const FLAT = Math.PI / 2 - 0.08;
/** s: a domino falls from standing to flat in this, quicker and quicker. */
export const FALL_S = 0.5;
/** s: everything down - the chain lies this long before it stands up again. */
export const STAND_AFTER_S = 3;
/** s: one stands up in this, the next a STAND_STEP_S later (a wave from the first). */
export const STAND_S = 0.4, STAND_STEP_S = 0.12;

/** The angle of a free fall `t` s after it began. */
const freeFall = (t: number) => (t <= 0 ? 0 : (Math.PI / 2) * (t / FALL_S) ** 2);
/** s after its start a domino hits the next one: its free fall reaches LEAN. */
export const HIT_S = FALL_S * Math.sqrt(LEAN / (Math.PI / 2));

export type RunPhase = 'falling' | 'down' | 'rising' | 'over';
export interface DominoRun {
  readonly chain: readonly Stone[];
  /** Steps the run `dt` s: the indices that started to fall now (a note each), whether the last came to rest now. */
  step(dt: number): { fell: number[]; ended: boolean };
  /** The angle each domino of the chain leans now, by "x,z" (0 standing). */
  angles(): Record<string, number>;
  readonly phase: RunPhase;
  /** s since the push. */
  readonly time: number;
  /** The game time each domino started to fall, s since the push (the walkthrough's: in order, HIT_S apart). */
  readonly started: readonly number[];
}

/**
 * The fall of `chain` (`chainFrom`): the first falls at once, each next as the one before hits it; a domino rests leaning
 * on the next (LEAN, more as that one lies lower: up to REST), the last lies flat. STAND_AFTER_S after the last came to
 * rest they stand up, a wave from the first, and the run is over.
 */
export function createRun(chain: readonly Stone[]): DominoRun {
  const n = chain.length, start = chain.map((_, i) => i * HIT_S), started: number[] = [];
  const a = new Array<number>(n).fill(0);
  let t = 0, phase: RunPhase = n ? 'falling' : 'over', restAt = 0, riseAt = 0, laid: number[] = [];
  const restOf = (i: number) => (i === n - 1 ? FLAT : LEAN + (REST - LEAN) * Math.min(1, Math.max(0, (a[i + 1] - LEAN) / (FLAT - LEAN))));
  const lay = () => {
    // from the last back: each leans on the next as that one lies now
    for (let i = n - 1; i >= 0; i--) a[i] = Math.min(freeFall(t - start[i]), restOf(i));
  };
  return {
    chain,
    get phase() { return phase; },
    get time() { return t; },
    started,
    step(dt) {
      const fell: number[] = [];
      let ended = false;
      t += dt;
      if (phase === 'falling') {
        for (let i = started.length; i < n && t >= start[i]; i++) { started.push(start[i]); fell.push(i); }
        lay();
        if (started.length === n && a[n - 1] >= FLAT - 1e-6) { phase = 'down'; restAt = t; ended = true; }
      } else if (phase === 'down') {
        if (t - restAt >= STAND_AFTER_S) { phase = 'rising'; riseAt = t; laid = [...a]; }
      }
      if (phase === 'rising') {
        let up = true;
        for (let i = 0; i < n; i++) {
          const u = Math.min(1, Math.max(0, (t - riseAt - i * STAND_STEP_S) / STAND_S));
          a[i] = laid[i] * (1 - u * u * (3 - 2 * u));
          if (u < 1) up = false;
        }
        if (up) phase = 'over';
      }
      return { fell, ended };
    },
    angles: () => Object.fromEntries(chain.map((s, i) => [key(s.x, s.z), a[i]])),
  };
}

/**
 * The matrix of a domino leaning by `angle` on its base matrix `base` (its cell, its turn): turned about its front foot
 * (local +z face, at the ground) toward +z.
 */
export function leanMatrix(base: THREE.Matrix4, angle: number, out = new THREE.Matrix4()): THREE.Matrix4 {
  if (!angle) return out.copy(base);
  const h = DOMINO_SIZE.d / 2;
  return out.copy(base).multiply(new THREE.Matrix4().makeTranslation(0, 0, h)).multiply(new THREE.Matrix4().makeRotationX(angle)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -h));
}

/** «Скільки впаде?» (the customer 2026-12-13 «Угадайка позже», 2026-12-14 «Отдельная кнопка»): asked of a chain of this many at least. */
export const GUESS_FROM = 3;
/**
 * The three numbers she picks from, smallest first: the chain's length (the right one), the dominoes of the whole plot
 * (what one counts who misses a gap or a turn) and a neighbour of the length; with no other domino, three in a row.
 */
export function guessChoices(length: number, total: number): number[] {
  // the whole plot is the chain: three in a row, the right one first, middle or last by the length
  if (total === length) return [0, 1, 2].map((d) => length - (length % 3) + d);
  const other = (length + total) % 2 === 1 ? length - 1 : length + 1;
  return [...new Set([length, total, other === total ? 2 * length - other : other])].sort((a, b) => a - b);
}
/** How her guess came out: as many fell, more than she said, or fewer. */
export const guessOutcome = (guess: number, fell: number): 'right' | 'more' | 'less' => (fell === guess ? 'right' : fell > guess ? 'more' : 'less');

/** A big wooden domino, its face to +z: white by vertex (its copy's tint is its colour), a dark line across and the pips of 3|5 on both faces. */
export function dominoGeometry(): THREE.BufferGeometry {
  const { w, h, d } = DOMINO_SIZE, P = PALETTE;
  // a pip: a flat hexagon facing out of its face
  const pip = (x: number, y: number, z: number) => coloured(new THREE.CircleGeometry(0.045, 6).rotateY(z < 0 ? Math.PI : 0).translate(x, y, z), '#3a2a22');
  const face = (z: number) => {
    const s = Math.sign(z), top = h * 0.75, low = h * 0.25, o = 0.12, q = h * 0.11;
    return [box(w * 0.86, 0.025, 0.012, 0, h / 2 - 0.0125, z, P.woodDark),
      // three on the top half (a diagonal), five on the low one (corners and middle)
      pip(-o, top + q, z + s * 0.001), pip(0, top, z + s * 0.001), pip(o, top - q, z + s * 0.001),
      ...[[-o, low + q], [o, low + q], [0, low], [-o, low - q], [o, low - q]].map(([x, y]) => pip(x, y, z + s * 0.001))];
  };
  return merge([box(w, h, d, 0, 0, 0, '#ffffff'), box(w - 0.04, 0.03, d + 0.01, 0, h - 0.03, 0, '#f2f2f2'), ...face(d / 2 + 0.006), ...face(-d / 2 - 0.006)]);
}

/** Hz: the note of the `i`-th domino to fall - up a major pentatonic from C5, two octaves, then round again (a tune, never a wrong note). */
export function noteOf(i: number): number {
  const steps = [0, 2, 4, 7, 9], k = i % 10;
  return 523.25 * 2 ** ((steps[k % 5] + 12 * Math.floor(k / 5)) / 12);
}

/**
 * The place's record of «Ланцюжок доміно»: its own optional field `chain = { best }` in the place's state (the longest
 * chain she brought down). A field of a wrong shape reads as none and is written anew.
 */
export function chainBest(ws: Record<string, unknown>): number {
  const c = ws.chain as { best?: unknown } | undefined;
  return c && typeof c === 'object' && Number.isInteger(c.best) && (c.best as number) > 0 ? c.best as number : 0;
}
/** A chain of `n` came down: the record raised if it is longer; true - a new record (of RECORD_FROM at least: a short first one is no record). */
export const RECORD_FROM = 5;
export function markChain(ws: Record<string, unknown>, n: number): boolean {
  const best = chainBest(ws);
  if (n <= best) return false;
  const c = ws.chain && typeof ws.chain === 'object' && !Array.isArray(ws.chain) ? ws.chain as Record<string, unknown> : (ws.chain = {}) as Record<string, unknown>;
  c.best = n;
  return n >= RECORD_FROM;
}
