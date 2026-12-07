/** Chirika's own letter (./postcard.ts): when it is due, what is kept, where its button is. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHIRIKA_AT, GIVE_UP, PICTURES, POST_AT, POST_R, TALK_R, givenUp, postcardDue, postcardOf, type Phase } from './postcard';
import { islandAt } from './terrain';
import type { LetterMark } from './letter-rule';

const marks = (m: Record<string, LetterMark | unknown>) => (k: string) => (m[k] as LetterMark) ?? null;
const letter = { v: 'delivered', day: '2026-12-06' };

describe('Chirika\'s own letter', () => {
  it('due once her chain is done, until the postcard is hers', () => {
    expect(postcardDue(false, marks({ letter_mills: letter }))).toBe(false);
    expect(postcardDue(true, marks({}))).toBe(true);
    expect(postcardDue(true, marks({ letter_pier: letter }))).toBe(true);
    expect(postcardDue(true, marks({ letter_pier: letter, postcard: { v: 'heart', day: '2026-12-07' } }))).toBe(false);
  });
  it('the picture she chose is kept; a damaged mark is none (and the scene due again)', () => {
    for (const p of PICTURES) expect(postcardOf(marks({ postcard: { v: p, day: '2026-12-07' } }))).toBe(p);
    expect(postcardOf(marks({ postcard: { v: 'rose', day: '2026-12-07' } }))).toBeNull();
    expect(postcardDue(true, marks({ letter_mills: letter, postcard: { v: 7, day: 'x' } }))).toBe(true);
  });
  it('the button before her, on her island, out of her talk\'s reach; walked far before the bag - the scene starts over', () => {
    const src = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/id: 'chirika', emoji: '🐦', x: ZONES\.mills\.x - 3, z: ZONES\.mills\.z \+ 3, heading: 4\.4,/);
    expect(islandAt(POST_AT.x, POST_AT.z)).toBe('mills');
    expect(Math.hypot(POST_AT.x - CHIRIKA_AT.x, POST_AT.z - CHIRIKA_AT.z)).toBeGreaterThan(TALK_R + POST_R);
    const far = { x: CHIRIKA_AT.x + GIVE_UP + 1, z: CHIRIKA_AT.z }, near = { x: CHIRIKA_AT.x + 2, z: CHIRIKA_AT.z };
    for (const p of ['ask', 'pick', 'signs', 'map', 'bag'] as Phase[]) { expect(givenUp(p, far), p).toBe(true); expect(givenUp(p, near), p).toBe(false); }
    for (const p of ['idle', 'mine', 'open', 'done'] as Phase[]) expect(givenUp(p, far), p).toBe(false);
  });
});
