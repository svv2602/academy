import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { firstEntry } from './hand-hint';

describe('the first entry of the hand that shows how to walk', () => {
  it('a new game is a first entry although the first world starts with flags already true', () => {
    const s = defaultSave();
    const ws = { quests: {}, final: false, starsTaken: [], flags: { chains1: true, chains2: true, story_prologue: true }, pos: null as null };
    expect(firstEntry(s, ws as never)).toBe(true);
  });

  it('a step of a chain, a task done or a thing found ends it', () => {
    const ws = { quests: { unicorn: 1 }, flags: {} } as never;
    expect(firstEntry(defaultSave(), ws)).toBe(false);
    const s = defaultSave(); s.skills.count = { ...(s.skills.count ?? {}), tasks: 1 } as never;
    expect(firstEntry(s, { quests: {}, flags: {} } as never)).toBe(false);
    expect(firstEntry(defaultSave(), { quests: {}, flags: {}, found: [3] } as never)).toBe(false);
  });
});
