import { afterEach, describe, expect, it } from 'vitest';
import { READY, SEASONS, enterSeason, isWinter, placeSeason, realSeason, season, seasonOfMonth, seasonState, uSnow } from './season';

const day = (m: number) => new Date(2026, m, 15);

describe('the seasons of the worlds (WORLD-31)', () => {
  afterEach(() => { seasonState.pinned = null; enterSeason('fairy', { season: 'summer' }); });

  it('the months go by the meteorological seasons of Ukraine', () => {
    expect(Array.from({ length: 12 }, (_, m) => seasonOfMonth(m))).toEqual([
      'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
    expect(seasonOfMonth(-1)).toBe('winter');
    expect(seasonOfMonth(12)).toBe('winter');
  });

  it('the calendar unless the parent chose «always the summer»; the pin of ?debug before both', () => {
    expect(realSeason({}, day(11))).toBe('winter');
    expect(realSeason({ season: 'clock' }, day(3))).toBe('spring');
    expect(realSeason({ season: 'summer' }, day(0))).toBe('summer');
    seasonState.pinned = 'autumn';
    expect(realSeason({ season: 'summer' }, day(0))).toBe('autumn');
  });

  it('a place shows a season only once it is made for it, else its summer', () => {
    expect(READY.fairy).toContain('winter');
    expect(placeSeason('fairy', {}, day(0))).toBe('winter');
    expect(placeSeason('sea', {}, day(0))).toBe('summer');
    expect(placeSeason('fairy', {}, day(4))).toBe(READY.fairy.includes('spring') ? 'spring' : 'summer');
    for (const s of Object.values(READY).flat()) expect(SEASONS).toContain(s);
  });

  it('entering a world takes its season and lays the snow only in its winter', () => {
    expect(enterSeason('fairy', {}, day(0))).toBe('winter');
    expect([season.place, isWinter(), uSnow.value]).toEqual(['fairy', true, 1]);
    enterSeason('sea', {}, day(0));
    expect([season.now, isWinter(), uSnow.value]).toEqual(['summer', false, 0]);
  });
});
