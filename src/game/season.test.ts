import { afterEach, describe, expect, it } from 'vitest';
import { READY, SEASONS, SUMMER_LOOK, SNOW_TINT, SNOW_WHITE, enterSeason, isWinter, placeSeason, realSeason, season, seasonAsked, seasonOfMonth, seasonState, uSeason, uSnow, uSnowTint } from './season';

const day = (m: number) => new Date(2026, m, 15);

describe('the seasons of the worlds (WORLD-31)', () => {
  afterEach(() => { seasonState.pinned = null; seasonState.set = false; enterSeason('fairy', { season: 'summer' }); });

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

  it('a request of a season is asked in the game; under ?debug only once the walkthrough set the season, the summer too', () => {
    expect(seasonAsked()).toBe(true);
    seasonState.pinned = 'summer';                       // the summer of ?debug by itself
    expect(seasonAsked()).toBe(false);
    seasonState.set = true;                              // __game.season.set('summer')
    expect(seasonAsked()).toBe(true);
    seasonState.pinned = 'winter';
    expect(seasonAsked()).toBe(true);
  });

  it('a place shows a season only once it is made for it, else its summer', () => {
    expect(READY.fairy).toContain('winter');
    expect(placeSeason('fairy', {}, day(0))).toBe('winter');
    expect(placeSeason('reserve', {}, day(0))).toBe('summer');
    expect(placeSeason('fairy', {}, day(4))).toBe(READY.fairy.includes('spring') ? 'spring' : 'summer');
    for (const s of Object.values(READY).flat()) expect(SEASONS).toContain(s);
  });

  it('entering a world takes its season and lays the snow only in its winter', () => {
    expect(enterSeason('fairy', {}, day(0))).toBe('winter');
    expect([season.place, isWinter(), uSnow.value]).toEqual(['fairy', true, 1]);
    enterSeason('reserve', {}, day(0));
    expect([season.now, isWinter(), uSnow.value]).toEqual(['summer', false, 0]);
  });

  it('gives the shaders the season of the place entered, and the colour of its snow (its own line, else the white)', () => {
    const tint = uSnowTint.value;
    enterSeason('fairy', {}, day(0));
    expect([uSeason.value, [...uSnowTint.value]]).toEqual([1, [...SNOW_WHITE]]);
    (SNOW_TINT as Record<string, readonly [number, number, number]>).fairy = [0.7, 0.72, 0.8];
    try {
      enterSeason('fairy', {}, day(0));
      expect([...uSnowTint.value]).toEqual([0.7, 0.72, 0.8]);
      expect(uSnowTint.value).toBe(tint);   // changed in place: the programs hold this array
    } finally { delete (SNOW_TINT as Record<string, unknown>).fairy; }
    enterSeason('reserve', {}, day(0));
    expect([uSeason.value, [...uSnowTint.value]]).toEqual([0, [...SNOW_WHITE]]);
  });

  it('the summer of a place made for it is its own (4); every other place keeps the summer it had (0)', () => {
    expect(SUMMER_LOOK.has('fairy')).toBe(true);
    // the forest's summer of its own (its leaves a deeper green), with Kolyuchka's «Ягоди» (src/worlds/forest/summer-request.ts)
    expect(SUMMER_LOOK.has('forest')).toBe(true);
    expect(enterSeason('fairy', {}, day(6))).toBe('summer');
    expect(uSeason.value).toBe(4);
    expect(enterSeason('reserve', {}, day(6))).toBe('summer');
    expect(uSeason.value).toBe(0);
    // «Завжди літо» of the parents is that summer as well
    enterSeason('fairy', { season: 'summer' }, day(0));
    expect([season.now, uSeason.value]).toEqual(['summer', 4]);
  });
});
