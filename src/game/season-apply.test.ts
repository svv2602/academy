import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterSeason, season, seasonStale, seasonState } from './season';
import { applySeasonLater, seasonApplyDue } from './season-apply';

const DEC = new Date(2026, 11, 19), JUL = new Date(2026, 6, 1);
const was = { ...seasonState };
afterEach(() => { Object.assign(seasonState, was); season.place = ''; season.now = 'summer'; season.chosen = null; vi.useRealTimers(); });
const free = (calendar: typeof seasonState.calendar = null) => Object.assign(seasonState, { pinned: null, set: false, calendar });

describe('the parent\'s season applies at once (the customer\'s word of 2026-12-19)', () => {
  it('a place entered in the winter is stale once «Завжди літо» is chosen, and fresh again when it is taken back', () => {
    free();
    const save: { season?: 'summer' } = {};
    expect(enterSeason('fairy', save, DEC)).toBe('winter');
    expect(seasonStale(save, DEC)).toBe(false);
    save.season = 'summer';
    expect(seasonStale(save, DEC)).toBe(true);
    delete save.season;
    expect(seasonStale(save, DEC)).toBe(false);
  });
  it('a place not made for the season (the glade) never changes: always its summer', () => {
    free();
    enterSeason('glade', {}, DEC);
    expect(seasonStale({ season: 'summer' }, DEC)).toBe(false);
    expect(seasonStale({}, DEC)).toBe(false);
  });
  it('in the summer of the calendar «Завжди літо» changes nothing', () => {
    free();
    enterSeason('sea', {}, JUL);
    expect(seasonStale({ season: 'summer' }, JUL)).toBe(false);
  });
  it('the season chosen at the arch with the amulet stays chosen', () => {
    free();
    enterSeason('fairy', {}, DEC, 'autumn');
    expect(season.chosen).toBe('autumn');
    expect(seasonStale({ season: 'summer' }, DEC)).toBe(false);
  });
  it('under ?debug the walkthrough\'s pin wins over the parent\'s choice; its calendar lets the choice count', () => {
    Object.assign(seasonState, { pinned: 'winter', set: true, calendar: null });
    enterSeason('fairy', {}, JUL);
    expect(season.now).toBe('winter');
    expect(seasonStale({ season: 'summer' }, JUL)).toBe(false);
    free('winter');
    enterSeason('fairy', {}, JUL);
    expect(season.now).toBe('winter');
    expect(seasonStale({ season: 'summer' }, JUL)).toBe(true);
  });
  it('nothing before a place is entered', () => {
    free();
    expect(seasonStale({ season: 'summer' }, DEC)).toBe(false);
  });
  it('the decision: nothing when not stale; now when calm; wait in a scene, a change or a pause', () => {
    const calm = { stale: true, travelling: false, busy: false, paused: false };
    expect(seasonApplyDue({ ...calm, stale: false })).toBe('no');
    expect(seasonApplyDue({ ...calm, stale: false, busy: true })).toBe('no');
    expect(seasonApplyDue(calm)).toBe('now');
    expect(seasonApplyDue({ ...calm, busy: true })).toBe('wait');
    expect(seasonApplyDue({ ...calm, travelling: true })).toBe('wait');
    expect(seasonApplyDue({ ...calm, paused: true })).toBe('wait');
  });
  it('builds the place anew once the scene is over, and not at all when the season did not change', () => {
    vi.useFakeTimers();
    free('winter');
    enterSeason('fairy', {}, DEC);
    const again = vi.fn(async () => true);
    const g = { busy: true, paused: false };
    applySeasonLater(g, {}, { again, active: () => false });
    vi.advanceTimersByTime(2000);
    expect(again).not.toHaveBeenCalled();   // not stale: nothing, not even a wait
    applySeasonLater(g, { season: 'summer' }, { again, active: () => false });
    vi.advanceTimersByTime(2000);
    expect(again).not.toHaveBeenCalled();   // a scene: it waits
    g.busy = false;
    vi.advanceTimersByTime(600);
    expect(again).toHaveBeenCalledTimes(1);
  });
});
