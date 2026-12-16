/** What she has done, for the praise at home (./family-day.ts). */
import { describe, expect, it } from 'vitest';
import { defaultSave, familyLogOf, type Save } from '../core/save';
import { deedsOf, greatDeeds, markFamilyDay, noteGreat, notePraised } from './family-day';

const DAY = '2026-12-16';
const world = (over: Partial<Save['worlds'][string]> = {}): Save['worlds'][string] => ({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null, ...over });

describe('the deeds praised at home', () => {
  it('after a praise only what was done since counts, the tasks of the day too', () => {
    const save = defaultSave();
    markFamilyDay(save, DAY);
    save.stars += 5;
    save.skillDays = { [DAY]: { add: { n: 5, ok: 4 } } } as unknown as Save['skillDays'];
    expect(deedsOf(save, DAY)).toMatchObject({ many: true, task: true, mistake: true, busy: true });
    notePraised(save, DAY);
    expect(Object.values(deedsOf(save, DAY)).some(Boolean)).toBe(false);
    save.skillDays = { [DAY]: { add: { n: 6, ok: 5 } } } as unknown as Save['skillDays'];
    expect(deedsOf(save, DAY)).toMatchObject({ many: false, task: true, mistake: false, busy: false });
    expect(save.family?.praised).toBe(true);
  });
  it('what an old save holds was done long ago: counted, never due', () => {
    const save = defaultSave();
    save.worlds.fairy = world({ final: true, flags: { easel: true } });
    expect(noteGreat(save)).toBe(true);
    expect(save.familyLog).toEqual({ seen: ['world:fairy', 'picture:fairy'] });
    expect(noteGreat(save)).toBe(false);
  });
  it('a new great deed is due once; of several at once the newest, the others taken as praised', () => {
    const save = defaultSave();
    noteGreat(save);
    save.worlds.forest = world({ final: true });
    noteGreat(save);
    expect(save.familyLog?.due).toBe('world:forest');
    save.worlds.sea = world({ final: true, flags: { easel: true } });
    noteGreat(save);
    expect(save.familyLog?.due).toBe('picture:sea');
    expect(save.familyLog?.seen).toEqual(greatDeeds(save));
  });
  it('a damaged memory of the home is dropped, its sound parts kept', () => {
    expect(familyLogOf({ seen: 'x' })).toBeUndefined();
    expect(familyLogOf({ seen: ['world:sea', 3, 'world:sea'], due: 'world:sky', last: 'cat' })).toEqual({ seen: ['world:sea'] });
  });
});
