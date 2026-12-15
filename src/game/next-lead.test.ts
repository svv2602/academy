import { describe, expect, it, vi } from 'vitest';
import { GO_NEXT_WAIT_MS, NEXT_AFTER, bump, heard, nextFirst, tellFind, type Streak } from './next-lead';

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

  it('a conversation waits for the cat\'s line, but not for ever', async () => {
    vi.useFakeTimers();
    let end!: () => void;
    const line = new Promise<void>((r) => { end = r; });
    let went = false;
    void heard(line).then(() => { went = true; });
    await vi.advanceTimersByTimeAsync(GO_NEXT_WAIT_MS - 1);
    expect(went).toBe(false);
    end();
    await vi.advanceTimersByTimeAsync(0);
    expect(went).toBe(true);
    let late = false;
    void heard(new Promise(() => {})).then(() => { late = true; });
    await vi.advanceTimersByTimeAsync(GO_NEXT_WAIT_MS);
    expect(late).toBe(true);
    await expect(heard(null)).resolves.toBeUndefined();
    vi.useRealTimers();
  });

  it('the find is told once a day and for a kind she has none of', () => {
    expect(tellFind(undefined, '2026-12-15', true)).toBe(true);        // the first of the day
    expect(tellFind('2026-12-15', '2026-12-15', true)).toBe(false);    // again, the same day, a kind she has
    expect(tellFind('2026-12-15', '2026-12-15', false)).toBe(true);    // a new kind
    expect(tellFind('2026-12-14', '2026-12-15', true)).toBe(true);     // the next day
  });
});
