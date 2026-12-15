import { describe, expect, it } from 'vitest';
import { phaseOf } from './daytime';
import { SNOW_TINT, SNOW_WHITE, snowByHour, uSnowFill } from './season';

const at = (place: string, hour: number) => { const p = phaseOf(hour); const t = snowByHour(place, p.dusk, p.dawn, p.night, [0, 0, 0]); return { t, fill: [...uSnowFill.value] }; };

describe('the colour of the snow by the hour', () => {
  it('is the place\'s own by day and has no fill', () => {
    for (const place of ['fairy', 'sweet', 'sky']) {
      const { t, fill } = at(place, 12);
      expect(t).toEqual([...(SNOW_TINT[place] ?? SNOW_WHITE)]);
      expect(fill).toEqual([0, 0, 0]);
    }
  });

  it('leans cold in the evening: less red, more blue than by day, with a fill, no channel over the bloom\'s threshold', () => {
    const day = at('fairy', 12).t, eve = at('fairy', 19);
    expect(eve.t[0]).toBeLessThan(day[0]);
    expect(eve.t[2]).toBeGreaterThan(day[2]);
    expect(eve.fill[2]).toBeGreaterThan(eve.fill[0]);
    for (const c of eve.t) expect(c).toBeLessThanOrEqual(1);
  });

  it('goes by the hour without a jump, from noon to the next noon', () => {
    let was = at('fairy', 0).t, wasFill = at('fairy', 0).fill;
    for (let h = 0.05; h <= 24; h += 0.05) {
      const { t, fill } = at('fairy', h);
      for (let i = 0; i < 3; i++) { expect(Math.abs(t[i] - was[i]), `${h.toFixed(2)} tint`).toBeLessThan(0.03); expect(Math.abs(fill[i] - wasFill[i]), `${h.toFixed(2)} fill`).toBeLessThan(0.03); }
      was = t; wasFill = fill;
    }
  });
});
