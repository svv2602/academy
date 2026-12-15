import { describe, expect, it } from 'vitest';
import { dueHere, seenNothing } from './next-coming';

describe('a game offered by itself waits for her next coming when its chain ends by its place (next-coming.ts)', () => {
  it('due on a frame while she is near: disarm once; due already when the visit began, or turned due far away: nothing', () => {
    const s = seenNothing();
    expect(dueHere(s, false, true)).toBe(false);
    expect(dueHere(s, true, true)).toBe(true);         // the chain's last task by the resident
    expect(dueHere(s, true, true)).toBe(false);        // once
    const loaded = seenNothing();
    expect(dueHere(loaded, true, true)).toBe(false);    // the visit began with the chain done
    const far = seenNothing();
    expect([dueHere(far, false, false), dueHere(far, true, false)]).toEqual([false, false]);
  });
});
