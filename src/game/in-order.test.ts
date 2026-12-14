import { describe, expect, it } from 'vitest';
import { shownCharacters } from './in-order';

const ORDER = [
  { id: 'a', steps: [1, 2, 3] }, { id: 'b', steps: [1, 2] }, { id: 'c', steps: [1, 2, 3, 4] }, { id: 'd', steps: [1] },
];
const ALL = ['a', 'b', 'c', 'd'];

describe('the characters one at a time (WorldDef.inOrder)', () => {
  it('a new game shows the first alone', () => {
    expect(shownCharacters(ORDER, {})).toEqual(['a']);
  });
  it('the next one begun is still the last seen; done, the one after it appears and those done stay', () => {
    expect(shownCharacters(ORDER, { a: 2 })).toEqual(['a']);
    expect(shownCharacters(ORDER, { a: 3 })).toEqual(['a', 'b']);
    expect(shownCharacters(ORDER, { a: 3, b: 1 })).toEqual(['a', 'b']);
    expect(shownCharacters(ORDER, { a: 3, b: 2, c: 4 })).toEqual(ALL);
    expect(shownCharacters(ORDER, { a: 3, b: 0, c: 0 })).toEqual(['a', 'b']);   // zeros are steps not begun
  });
  it('a save that went out of order shows everyone', () => {
    expect(shownCharacters(ORDER, { b: 1 })).toEqual(ALL);              // one begun out of turn
    expect(shownCharacters(ORDER, { a: 3, c: 4 })).toEqual(ALL);        // one finished out of turn
    expect(shownCharacters(ORDER, { a: 1, d: 1 })).toEqual(ALL);
    expect(shownCharacters(ORDER, { a: 3, b: 2, d: 1 })).toEqual(ALL);
  });
  it('every chain done: everyone', () => {
    expect(shownCharacters(ORDER, { a: 3, b: 2, c: 4, d: 1 })).toEqual(ALL);
    expect(shownCharacters(ORDER, { a: 9, b: 9, c: 9, d: 9 })).toEqual(ALL);
  });
  it('no characters: none', () => {
    expect(shownCharacters([], {})).toEqual([]);
  });
});
