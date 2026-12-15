import { describe, expect, it } from 'vitest';
import { exploreRowShows } from './explore';

const e = (got: number, of = 12) => ({ got, of, need: 6 }) as Parameters<typeof exploreRowShows>[0];

describe('the row of the explorer\'s points', () => {
  it('is hidden before the first point, shown with one, shown for a world already played', () => {
    expect(exploreRowShows(e(0), false)).toBe(false);
    expect(exploreRowShows(e(1), false)).toBe(true);
    expect(exploreRowShows(e(0), true)).toBe(true);
    expect(exploreRowShows(null, true)).toBe(false);
    expect(exploreRowShows(e(0, 0), true)).toBe(false);
  });
});
