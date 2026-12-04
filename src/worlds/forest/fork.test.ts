/**
 * The fork of the way to the grove and the prints between the roots (PLAY-60, ./fork.ts): the fork stands on the way
 * from the maze to the grove; the squirrel's trail leaves it to the side away from the roots' cave; the feather lies on
 * the way on to the grove; the prints between the roots lead into the cave's opening and stay out of its mound. None of
 * it is drawn from the views over the village (the budget of the forest's draw calls, tools/forest-grey.mjs --budget).
 */
import { describe, expect, it } from 'vitest';
import { FORK_SHOW_R, ROOTS_SHOW_R, WONDER_AWAY, WONDER_R, forkPlaces, rootPrints } from './fork';
import { PATHS, ROOTS, ZONES } from './layout';
import { ROOTS_R } from './roots';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** m from `p` to the segment a-b. */
function toSegment(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}
const WAY = PATHS.find((p) => p[0] === ZONES.maze && p.at(-1) === ZONES.grove)!;
const toWay = (p: { x: number; z: number }) => Math.min(...WAY.slice(1).map((b, i) => toSegment(p, WAY[i], b)));

describe('the fork of the way to the grove', () => {
  const f = forkPlaces();

  it('stands on the way from the maze to the grove, its feather on the way on', () => {
    expect(toWay(f.at)).toBeLessThan(0.01);
    expect(toWay(f.feather)).toBeLessThan(0.01);
    expect(dist(f.feather, ZONES.grove)).toBeLessThan(dist(f.at, ZONES.grove));
  });

  it('the squirrel\'s trail leaves the way, to the side away from the roots\' cave', () => {
    expect(f.prints.length).toBeGreaterThan(8);
    expect(toWay(f.prints.at(-1)!)).toBeGreaterThan(3);
    for (const p of f.prints) expect(dist(p, ROOTS)).toBeGreaterThan(dist(f.at, ROOTS));
  });

  it('the wonder begins at the fork and sinks back once she has gone on', () => {
    expect(WONDER_R).toBeLessThan(WONDER_AWAY);
    expect(dist(f.acorn, f.at)).toBeLessThan(WONDER_R);
  });

  it('never drawn from the views over the village', () => {
    for (const z of ['village', 'owl', 'center'] as const) expect(dist(ZONES[z], f.at), z).toBeGreaterThan(FORK_SHOW_R + 5);
  });
});

describe('the prints between the roots', () => {
  const prints = rootPrints();

  it('lead from the way\'s side into the cave\'s opening, out of the mound', () => {
    expect(prints.length).toBeGreaterThan(6);
    expect(dist(prints[0], ROOTS)).toBeGreaterThan(ROOTS_R + 2);
    expect(dist(prints.at(-1)!, ROOTS)).toBeLessThan(ROOTS_R);
    // into the opening: each within the half-width of its turn to `face` (./roots.ts ROOTS_OPEN), once inside the ring
    for (const p of prints.filter((q) => dist(q, ROOTS) < ROOTS_R + 0.5)) {
      const a = Math.atan2(p.x - ROOTS.x, p.z - ROOTS.z);
      expect(Math.abs(Math.atan2(Math.sin(a - ROOTS.face), Math.cos(a - ROOTS.face)))).toBeLessThan(0.62);
    }
  });

  it('never drawn from the views over the village', () => {
    for (const z of ['village', 'owl', 'center'] as const) expect(dist(ZONES[z], ROOTS), z).toBeGreaterThan(ROOTS_SHOW_R + 5);
  });
});
