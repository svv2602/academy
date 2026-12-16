/** The sparkles' way past the chocolate river (./way.ts): over the bridge or round its end, never through it. */
import { describe, expect, it } from 'vitest';
import { COLLECT } from './collect';
import { SPAWN, type Place } from './layout';
import { AT_END, acrossRiver, straight, sweetWay, EAST, WEST } from './way';

function walk(from: Place, to: Place): void {
  let at = from;
  for (let hops = 0; hops < 8; hops++) {
    const next = sweetWay(at, to) ?? to;
    expect(straight(at, next) || (at === EAST || at === WEST), `through the river from ${at.x},${at.z} to ${next.x},${next.z}`).toBe(true);
    if (next === to) return;
    at = next;
  }
  throw new Error(`no way from ${from.x},${from.z} to ${to.x},${to.z}`);
}

describe('the way past the river', () => {
  it('from the way in and from every piece to every other piece', () => {
    const pieces = COLLECT.items.filter((i) => i.kind === 'piece');
    for (const from of [SPAWN, ...pieces]) for (const to of pieces) if (from !== to) walk(from, to);
  });
  it('some pieces are across it from others, and the way to them turns', () => {
    const pieces = COLLECT.items.filter((i) => i.kind === 'piece');
    const pairs = pieces.flatMap((a) => pieces.filter((b) => acrossRiver(a, b)).map((b) => [a, b] as const));
    expect(pairs.length).toBeGreaterThan(0);
    for (const [a, b] of pairs) { const n = sweetWay(a, b)!; expect(n).not.toBeNull(); expect(Math.hypot(n.x - a.x, n.z - a.z)).toBeGreaterThan(AT_END); }
  });
});
