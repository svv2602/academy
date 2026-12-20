import { describe, expect, it } from 'vitest';
import type { Save } from '../core/save';
import { beats, noteRecord, recordCaption, recordOf } from './records';

const save = (): Pick<Save, 'records'> => ({});

describe('her records in the games of motion (src/game/records.ts)', () => {
  it('the first play sets the best and is no record; a better one is, the same or a worse one is not', () => {
    const s = save();
    expect(noteRecord(s, 'flower', 6)).toBe(false);
    expect(recordOf(s, 'flower')).toBe(6);
    expect(noteRecord(s, 'flower', 6)).toBe(false);
    expect(noteRecord(s, 'flower', 4)).toBe(false);
    expect(recordOf(s, 'flower')).toBe(6);
    expect(noteRecord(s, 'flower', 9)).toBe(true);
    expect(recordOf(s, 'flower')).toBe(9);
  });

  it('the catches of the cat and of the dolphin: fewer is better, nought too', () => {
    const s = save();
    noteRecord(s, 'cat', 3);
    expect(noteRecord(s, 'cat', 4)).toBe(false);
    expect(noteRecord(s, 'cat', 0)).toBe(true);
    expect(recordOf(s, 'cat')).toBe(0);
    expect(beats('dolphin', 2, 1)).toBe(true);
    expect(beats('dolphin', 2, 3)).toBe(false);
    expect(beats('jelly', undefined, 5)).toBe(false);
  });

  it('a number that is not a whole one from 0 to 999 changes nothing', () => {
    const s = save();
    for (const v of [-1, 1.5, 1000, NaN]) expect(noteRecord(s, 'leaf', v)).toBe(false);
    expect(s.records).toBeUndefined();
  });

  it('each play keeps its own best', () => {
    const s = save();
    noteRecord(s, 'cat', 2); noteRecord(s, 'jelly', 5); noteRecord(s, 'leaf', 7);
    expect(s.records).toEqual({ cat: 2, jelly: 5, leaf: 7 });
  });

  it('the caption before a play: none without a best; the number after a colon', () => {
    const s = save();
    expect(recordCaption(s, 'cat')).toBeNull();
    noteRecord(s, 'cat', 2); noteRecord(s, 'jelly', 5); noteRecord(s, 'flower', 7);
    expect(recordCaption(s, 'cat')).toBe('🏆 Твій рекорд — упіймань: 2. Спробуєш менше?');
    expect(recordCaption(s, 'jelly')).toBe('🏆 Твій рекорд — найвищих стрибків поспіль: 5. Спробуєш більше?');
    expect(recordCaption(s, 'flower', 12)).toBe('🏆 Твій рекорд — кілець: 7 з 12. Спробуєш більше?');
  });
});
