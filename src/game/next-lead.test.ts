import { describe, expect, it } from 'vitest';
import { GO_NEXT_MS, NEXT_AFTER, bump, heardHalf, nextFirst, tellFind, type Streak } from './next-lead';

describe('the way to the next friend', () => {
  it('«Далі» goes first only after two games in a row with the same resident and while a friend is left', () => {
    let s: Streak = { id: null, n: 0 };
    expect(nextFirst(s, 'a', true)).toBe(false);
    s = bump(s, 'a'); expect(nextFirst(s, 'a', true)).toBe(false);
    s = bump(s, 'a'); expect(s.n).toBe(NEXT_AFTER);
    expect(nextFirst(s, 'a', true)).toBe(true);
    expect(nextFirst(s, 'a', false)).toBe(false);       // nobody left to go to
    expect(nextFirst(s, 'b', true)).toBe(false);        // another resident
    s = bump(s, 'b'); expect(s).toEqual({ id: 'b', n: 1 });   // a game elsewhere starts the count again
    expect(nextFirst(s, 'a', true)).toBe(false);
  });

  it('the cat\'s «go on» heard to more than half is not owed again', () => {
    expect(heardHalf(1000, 1000 + GO_NEXT_MS / 2 - 1)).toBe(false);
    expect(heardHalf(1000, 1000 + GO_NEXT_MS / 2 + 1)).toBe(true);
    expect(heardHalf(1000, 1100)).toBe(false);          // cut off by a quick «Привіт!»
  });

  it('the find is told once a day and for a kind she has none of', () => {
    expect(tellFind(undefined, '2026-12-15', true)).toBe(true);        // the first of the day
    expect(tellFind('2026-12-15', '2026-12-15', true)).toBe(false);    // again, the same day, a kind she has
    expect(tellFind('2026-12-15', '2026-12-15', false)).toBe(true);    // a new kind
    expect(tellFind('2026-12-14', '2026-12-15', true)).toBe(true);     // the next day
  });
});
