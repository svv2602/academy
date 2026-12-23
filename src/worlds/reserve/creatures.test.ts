/** The creatures of the reserve (./creatures.ts, PLAY-11): four kinds and more, each in its land, a tap plays and ends. */
import { describe, expect, it } from 'vitest';
import { KINDS, REACT_S, herdOf, kindsAlive, poseOf } from './creatures';
import { CLOCK, HOMES, LANDS, RINK, SCALES_AT, landOf } from './layout';
import { PLANT_AT } from './sapling';
import { TABLE } from './camera';
import { DUNE_FRONT } from './secrets';
import { FIELD_HARES, FIELD_STONES, STONES } from './creatures';

describe('the creatures of the reserve', () => {
  const land = { gull: 'shore', lark: 'steppe', hare: 'forest', fish: 'polar', lizard: 'desert' } as const;
  it('at least three kinds of the template, each kept in its land over a minute (but the hares and lizards of the fields)', () => {
    const herd = herdOf();
    expect(new Set(herd.map((c) => c.kind)).size).toBeGreaterThanOrEqual(3);
    const out = (h: { x: number; z: number }) => [...FIELD_HARES, ...FIELD_STONES].includes(h);
    for (const c of herd.filter((x) => !out(x.home))) for (let t = 0; t < 60; t += 0.25) {
      const p = poseOf(c, t);
      expect(landOf(p.x, p.z, 4), `${c.kind} ${c.i} at ${t}`).toBe(land[c.kind]);
      expect(p.y, `${c.kind} under the ground`).toBeGreaterThanOrEqual(c.kind === 'fish' ? -0.31 : 0);
      expect(Math.hypot(p.x - LANDS[land[c.kind]].x, p.z - LANDS[land[c.kind]].z)).toBeLessThan(LANDS[land[c.kind]].r + 1);   // the far ice holes lie at the polar land's edge
    }
  });
  it('the hares and the lizards of the fields are out between the lands, off the places of the tasks', () => {
    for (const h of [...FIELD_HARES, ...FIELD_STONES]) {
      for (const [id, l] of Object.entries(LANDS)) expect(Math.hypot(h.x - l.x, h.z - l.z), `${h.x},${h.z} in ${id}`).toBeGreaterThan(l.r - 1.5);
      for (const at of [...Object.values(HOMES), CLOCK, RINK, SCALES_AT, PLANT_AT, TABLE]) expect(Math.hypot(h.x - at.x, h.z - at.z)).toBeGreaterThan(6);
    }
  });
  it('the birds keep 6 m off the places of the tasks: a task\'s frame shows only its own things', () => {
    for (const c of herdOf().filter((x) => x.kind === 'gull' || x.kind === 'lark')) for (let t = 0; t < 60; t += 0.25) {
      const p = poseOf(c, t);
      for (const at of [SCALES_AT, PLANT_AT, CLOCK, RINK, TABLE, HOMES.leleka, HOMES.shustriachka]) expect(Math.hypot(p.x - at.x, p.z - at.z), `${c.kind} ${c.i} at ${t}`).toBeGreaterThan(6);
    }
  });
  it('the stones lie off Povilna, her clock and the dune of the mirage', () => {
    for (const s of STONES) for (const p of [HOMES.povilna, CLOCK, DUNE_FRONT]) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThan(5);
  });
  it('they come back with the feathers: none at first, the birds with the first, all with the third', () => {
    expect(kindsAlive(0)).toEqual([]);
    expect(kindsAlive(1)).toEqual(['gull', 'lark']);
    expect(kindsAlive(2)).toEqual(['gull', 'lark']);
    expect(kindsAlive(3)).toEqual(KINDS);
    expect(kindsAlive(5)).toEqual(KINDS);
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
