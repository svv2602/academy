import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLLECT_COUNT, DONE, ERRAND_STARS, errandDue, errandMark, lastDone, listFaults, ringOf, thanker, thingsOf, type ErrandMark } from './errand-rule';

const LIST = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
const marks = (m: Record<string, string>) => (key: string): ErrandMark | null => {
  const id = key.replace(/^errand_/, '');
  return m[id] ? { v: DONE, day: m[id] } : null;
};

describe('the errand of the day (src/game/errand-rule.ts)', () => {
  it('none before the world\'s finale, none with an empty list', () => {
    expect(errandDue(false, marks({}), '2026-12-20', LIST)).toBeNull();
    expect(errandDue(true, marks({}), '2026-12-20', [])).toBeNull();
  });
  it('the four in turn: the first never done, then the one done longest ago', () => {
    expect(errandDue(true, marks({}), '2026-12-20', LIST)?.id).toBe('a');
    expect(errandDue(true, marks({ a: '2026-12-19' }), '2026-12-20', LIST)?.id).toBe('b');
    expect(errandDue(true, marks({ a: '2026-12-16', b: '2026-12-17', c: '2026-12-18', d: '2026-12-19' }), '2026-12-20', LIST)?.id).toBe('a');
    expect(errandDue(true, marks({ a: '2026-12-18', b: '2026-12-16', c: '2026-12-17', d: '2026-12-19' }), '2026-12-20', LIST)?.id).toBe('b');
  });
  it('one a day: an errand done today - none more until tomorrow', () => {
    expect(errandDue(true, marks({ a: '2026-12-20' }), '2026-12-20', LIST)).toBeNull();
    expect(errandDue(true, marks({ a: '2026-12-20' }), '2026-12-21', LIST)?.id).toBe('b');
  });
  it('a damaged mark reads as never done', () => {
    const bad = (key: string) => (key === errandMark('a') ? { v: 'what', day: '2026-12-20' } : null);
    expect(lastDone(bad, 'a')).toBeNull();
    expect(errandDue(true, bad, '2026-12-20', LIST)?.id).toBe('a');
  });
  it('who thanks: the one it is carried to, else the asker; three things to collect, one to bring, none to carry', () => {
    expect(thanker({ kind: 'carry', from: 'x', to: 'y' })).toBe('y');
    expect(thanker({ kind: 'collect', from: 'x' })).toBe('x');
    expect([thingsOf('collect'), thingsOf('bring'), thingsOf('carry')]).toEqual([COLLECT_COUNT, 1, 0]);
  });
  it('the ring of the things: n apart round the place, one at the place itself', () => {
    expect(ringOf({ x: 1, z: 2 }, 1)).toEqual([{ x: 1, z: 2 }]);
    const r = ringOf({ x: 0, z: 0 }, 3, 2);
    expect(r).toHaveLength(3);
    for (const p of r) expect(Math.hypot(p.x, p.z)).toBeCloseTo(2);
    expect(Math.hypot(r[0].x - r[1].x, r[0].z - r[1].z)).toBeGreaterThan(3);
  });
  it('names the faults of a list', () => {
    expect(listFaults([{ id: 'a', kind: 'carry', from: 'x', to: 'x', thing: 'book', ask: 'x_a', thanks: 'x_a_thx' }], ['x'])).toContain('a: carried to the asker');
    expect(listFaults([{ id: 'a', kind: 'bring', from: 'x', thing: 'book', ask: 'x_a', thanks: 'x_a_thx' }], ['x'])).toContain('a: a bring with no place');
    expect(listFaults([{ id: 'a', kind: 'carry', from: 'x', to: 'y', thing: 'book', ask: 'x_a', thanks: 'x_a_thx' }], ['x', 'y'])).toContain("a: the thanks x_a_thx is not y's line");
  });
  it('the stars of an errand are the number in the call of the play (src/game/no-penalties.test.ts wants a number there)', () => {
    const play = readFileSync(join(__dirname, 'errand-play.ts'), 'utf8');
    const calls = [...play.matchAll(/addStars\((\d+),/g)].map((m) => Number(m[1]));
    expect(calls).toEqual([ERRAND_STARS]);
  });
});
