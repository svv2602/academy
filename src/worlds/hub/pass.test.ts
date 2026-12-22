/** The walk through an open arch of the hub (./portals.ts archPassed): only her step across its opening counts. */
import { describe, expect, it } from 'vitest';
import { PORTALS, arrivalAt } from './layout';
import { PASS, archPassed } from './portals';

const arch = PORTALS[1];
/** The point `out` m past the arch (negative: on the Tree's side), `side` m along it. */
const at = (out: number, side = 0) => ({ x: arch.x + Math.sin(arch.facing) * out + Math.cos(arch.facing) * side, z: arch.z + Math.cos(arch.facing) * out - Math.sin(arch.facing) * side });
/** Walks the points in steps of 0.1 m; the arches passed, in order. */
function walk(points: { x: number; z: number }[], up = 0, armed = new Set<(typeof PORTALS)[number]>()) {
  const out: number[] = [];
  let was: { x: number; z: number } | null = null;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let k = 0; k <= n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
      const hit = archPassed(was, p, up, PORTALS, armed);
      if (hit) out.push(hit.shelf);
      was = p;
    }
  }
  return out;
}

describe('archPassed', () => {
  it('from the Tree through the opening, and back from outside', () => {
    expect(walk([at(-5), at(2)])).toEqual([1]);
    expect(walk([at(5), at(-2)])).toEqual([1]);
  });
  it('beside it, up to it and off again, along it, over it in flight: nothing', () => {
    expect(walk([at(-5), at(-0.2), at(-5)])).toEqual([]);
    expect(walk([at(-5, 2), at(2, 2)])).toEqual([]);           // past its post
    expect(walk([at(-1, -4), at(-1, 4)])).toEqual([]);
    expect(walk([at(-5), at(2)], PASS.top + 0.5)).toEqual([]);
  });
  it('once: not again until she has gone off', () => {
    expect(walk([at(-5), at(1), at(-1), at(1)])).toEqual([1]);
    expect(walk([at(-5), at(1), at(5), at(-1)])).toEqual([1, 1]);
  });
  it('the page opened in the opening, a leap of the game, a screen not hers: nothing', () => {
    expect(walk([at(-0.5), at(0.5)])).toEqual([]);
    const armed = new Set(PORTALS);
    expect(archPassed(at(-3), at(3), 0, PORTALS, armed)).toBeNull();
    expect(archPassed(null, at(0.1), 0, PORTALS, armed)).toBeNull();
  });
  it('where she arrives from each world she stands clear of every opening', () => {
    for (const p of PORTALS) { const a = arrivalAt(p.shelf); expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(PASS.armed); }
  });
});
