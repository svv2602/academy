/**
 * The plot of «Моя галявина» (./plot.ts): its beds grow a step on her first visit of a new day, ripe stays ripe; a new
 * bed takes the next of the four plants; the plot lies where the layout says, the button reaches round it, not the wicket.
 */
import { describe, expect, it } from 'vitest';
import { PLOT, SPAWN, WICKET } from './layout';
import { BUILD_REACH, PLOT_KINDS, PLOT_SIZE, growBeds, nextPlant, type BedState } from './plot-rules';

describe('the plot of the glade', () => {
  it('the beds: a step on the first visit of a new day, none again that day, ripe stays ripe', () => {
    const beds: Record<string, BedState> = { '1,1': { plant: 'carrot', steps: 0, day: '2026-12-05' }, '2,2': { plant: 'pumpkin', steps: 2, day: '2026-12-05' } };
    expect(growBeds(beds, '2026-12-06')).toBe(true);
    expect([beds['1,1'].steps, beds['2,2'].steps]).toEqual([1, 2]);
    expect(growBeds(beds, '2026-12-06')).toBe(false);
    expect(beds['1,1'].steps).toBe(1);
  });
  it('a new bed: the next of the four plants', () => {
    expect(nextPlant({})).toBe('carrot');
    expect(nextPlant({ a: { plant: 'carrot', steps: 0, day: '' } })).toBe('pumpkin');
  });
  it('8×8, three high; the bar has the bed; the button reaches round the plot, not to where she arrives or the wicket', () => {
    expect(PLOT_SIZE).toEqual({ w: 8, d: 8, h: 3 });
    expect(PLOT_KINDS).toContain('bed');
    expect(BUILD_REACH).toBeGreaterThan(Math.hypot(PLOT.w / 2, PLOT.d / 2) - 1);
    expect(Math.hypot(SPAWN.x - PLOT.x, SPAWN.z - PLOT.z)).toBeGreaterThan(BUILD_REACH);
    expect(Math.hypot(WICKET.x - PLOT.x, WICKET.z - PLOT.z)).toBeGreaterThan(BUILD_REACH + 2.2);
  });
});
