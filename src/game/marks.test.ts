// What she changed in a world and it keeps (./marks.ts, PLAY-46): set, read, remarked, mended where read.
import { describe, expect, it } from 'vitest';
import { defaultWorld, type WorldState } from '../core/save';
import { markOf, markTold, marksOf, setMark, stampMark } from './marks';

const world = (): WorldState => defaultWorld();

describe('the marks of a world', () => {
  it('none at first; set, it reads back with its day; the same again changes nothing', () => {
    const ws = world();
    expect(markOf(ws, 'sign')).toBeNull();
    expect(ws.marks).toBeUndefined();
    expect(setMark(ws, 'sign', 'star', '2026-12-03')).toBe(true);
    expect(markOf(ws, 'sign')).toEqual({ v: 'star', day: '2026-12-03' });
    markTold(ws, 'sign');
    expect(setMark(ws, 'sign', 'star', '2026-12-04')).toBe(false);
    expect(markOf(ws, 'sign')).toEqual({ v: 'star', day: '2026-12-03', told: true });
  });

  it('a change takes the new day and is not remarked yet', () => {
    const ws = world();
    setMark(ws, 'sign', 'star', '2026-12-03'); markTold(ws, 'sign');
    expect(setMark(ws, 'sign', 'heart', '2026-12-05')).toBe(true);
    expect(markOf(ws, 'sign')).toEqual({ v: 'heart', day: '2026-12-05' });
  });

  it('mended where read: a damaged mark is none, the others and unknown ones are kept as they are', () => {
    const ws = { ...world(), marks: { sign: { v: 5 }, bed: { v: 'bloom', day: '2026-12-01', later: 1 }, flag: 'x' } } as unknown as WorldState;
    expect(markOf(ws, 'sign')).toBeNull();
    expect(marksOf(ws)).toEqual({ bed: { v: 'bloom', day: '2026-12-01', later: 1 } });
    setMark(ws, 'sign', 'heart', '2026-12-03');
    expect(ws.marks).toEqual({ sign: { v: 'heart', day: '2026-12-03' }, bed: { v: 'bloom', day: '2026-12-01', later: 1 }, flag: 'x' });
    const broken = { ...world(), marks: [1, 2] } as unknown as WorldState;
    expect(marksOf(broken)).toEqual({});
    setMark(broken, 'sign', 'star', '2026-12-03');
    expect(broken.marks).toEqual({ sign: { v: 'star', day: '2026-12-03' } });
  });

  it('stampMark: the same thing done again on a later day moves its day on and keeps whether it was remarked', () => {
    const ws = world();
    expect(stampMark(ws, 'errand_x', 'done', '2026-12-20')).toBe(true);
    markTold(ws, 'errand_x');
    expect(stampMark(ws, 'errand_x', 'done', '2026-12-20')).toBe(false);
    expect(stampMark(ws, 'errand_x', 'done', '2026-12-22')).toBe(true);
    expect(markOf(ws, 'errand_x')).toEqual({ v: 'done', day: '2026-12-22', told: true });
  });
});
