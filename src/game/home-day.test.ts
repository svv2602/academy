/** A new day begins at home (./home-day.ts). */
import { describe, expect, it } from 'vitest';
import { beginHomeDay, homeMorning, onwardOf } from './home-day';
import { defaultSave, worldState } from '../core/save';

describe('a new day at home', () => {
  it('is the first launch of a day, a new game among them', () => {
    const s = defaultSave();
    expect(homeMorning(s, '2026-12-14')).toBe(true);
    beginHomeDay(s, '2026-12-14');
    expect(s.home).toEqual({ day: '2026-12-14', first: true });
    expect(homeMorning(s, '2026-12-14')).toBe(false);
    expect(homeMorning(s, '2026-12-15')).toBe(true);
  });
  it('offers the journey she stopped in while it is not finished, else another begun one, else none', () => {
    const s = defaultSave();
    s.played = true;
    expect(onwardOf(s)).toBeNull();
    worldState(s, 'fairy').final = true;
    worldState(s, 'forest'); worldState(s, 'sea');
    s.lastWorld = 'sea';
    expect(onwardOf(s)).toBe('sea');
    s.lastWorld = 'hub';
    expect(onwardOf(s)).toBe('forest');
    beginHomeDay(s, '2026-12-14');
    expect(s.home).toEqual({ day: '2026-12-14', onward: 'forest' });
  });
});
