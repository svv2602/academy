import { describe, expect, it } from 'vitest';
import { dailyAsks, dailyReward } from './daily-play';

describe('the card and the star of a play of the day', () => {
  it('3 stars the first prize of a day, none after it, none with the clock turned back', () => {
    const s: { jelly?: { asked?: string; paid?: string; played?: true } } = {};
    expect(dailyReward(s, 'jelly', '2026-12-17')).toBe(3);
    expect(dailyReward(s, 'jelly', '2026-12-17')).toBe(0);
    expect(dailyReward(s, 'jelly', '2026-12-16')).toBe(0);
    expect(dailyReward(s, 'jelly', '2026-12-18')).toBe(3);
    expect(s.jelly?.played).toBe(true);
  });

  it('the cat asks once a day until she has played, and only after a first request of a resident', () => {
    const s: { jelly?: { asked?: string; paid?: string; played?: true } } = {};
    expect(dailyAsks(s, 'jelly', '2026-12-17', false)).toBe(false);
    expect(dailyAsks(s, 'jelly', '2026-12-17', true)).toBe(true);
    s.jelly = { asked: '2026-12-17' };
    expect(dailyAsks(s, 'jelly', '2026-12-17', true)).toBe(false);
    expect(dailyAsks(s, 'jelly', '2026-12-18', true)).toBe(true);
    s.jelly = { played: true };
    expect(dailyAsks(s, 'jelly', '2026-12-30', true)).toBe(false);
  });

  it('the sea dolphin keeps its own mark: three stars the first play of a day, none after, none for a clock turned back', () => {
    const s: { dolphin?: { asked?: string; paid?: string; played?: true } } = {};
    expect(dailyReward(s, 'dolphin', '2026-12-18')).toBe(3);
    expect(dailyReward(s, 'dolphin', '2026-12-18')).toBe(0);
    expect(dailyReward(s, 'dolphin', '2026-12-17')).toBe(0);
    expect(dailyReward(s, 'dolphin', '2026-12-19')).toBe(3);
    expect(dailyAsks({ dolphin: { played: true } }, 'dolphin', '2026-12-30', true)).toBe(false);
  });
});
