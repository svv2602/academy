/** The creatures of the reserve (./creatures.ts, PLAY-11): four kinds and more, each in its land, a tap plays and ends. */
import { describe, expect, it } from 'vitest';
import { KINDS, REACT_S, herdOf, poseOf } from './creatures';
import { LANDS, landOf } from './layout';

describe('the creatures of the reserve', () => {
  const land = { gull: 'shore', lark: 'steppe', hare: 'forest', fish: 'polar', lizard: 'desert' } as const;
  it('at least three kinds of the template, each kept in its land over a minute', () => {
    const herd = herdOf();
    expect(new Set(herd.map((c) => c.kind)).size).toBeGreaterThanOrEqual(3);
    for (const c of herd) for (let t = 0; t < 60; t += 0.25) {
      const p = poseOf(c, t);
      expect(landOf(p.x, p.z, 4), `${c.kind} ${c.i} at ${t}`).toBe(land[c.kind]);
      expect(p.y, `${c.kind} under the ground`).toBeGreaterThanOrEqual(c.kind === 'fish' ? -0.31 : 0);
      expect(Math.hypot(p.x - LANDS[land[c.kind]].x, p.z - LANDS[land[c.kind]].z)).toBeLessThan(LANDS[land[c.kind]].r + 1);   // the far ice holes lie at the polar land's edge
    }
  });
  it('a tap starts its own reaction, which ends where it began', () => {
    for (const kind of KINDS) {
      const c = herdOf().find((x) => x.kind === kind)!;
      const t = 10, before = poseOf(c, t);
      c.tapped = t;
      const mid = poseOf(c, t + REACT_S[kind] / 2), after = poseOf(c, t + REACT_S[kind] + 1e-6);
      expect(JSON.stringify(mid), kind).not.toBe(JSON.stringify(before));
      const free = { ...c, tapped: -1e9 };
      expect(after).toEqual(poseOf(free, t + REACT_S[kind] + 1e-6));
    }
  });
});
