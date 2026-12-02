/**
 * The steps of Pip's request made of the world's own (./pip-steps.ts `worldStep`, plan §2): in the worlds 3-5 "listen and
 * touch" names a thing of the world and the sign to read is the world's; the worlds 1-2 and the other steps are the planner's.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/util';
import { WORLD_WORDS, worldStep } from './pip-steps';
import { TELLS } from '../s2/tells';

describe('his request by the words of the world', () => {
  for (const world of ['sea', 'sweet', 'sky']) {
    it(`${world}: listen and touch names a thing of the world, on every level`, () => {
      for (let level = 1; level <= 5; level++) for (let seed = 1; seed <= 20; seed++) {
        const s = worldStep('en_tap', level, world, mulberry32(seed));
        expect(s?.type).toBe('en_tap');
        expect(WORLD_WORDS[world]).toContain((s as { body: { word: string } }).body.word);
      }
    });
  }

  it('the Sweet Land\'s sign to read is its own (its menu board), on every level it has one', () => {
    for (let level = 1; level <= 5; level++) {
      const s = worldStep('tell', level, 'sweet', mulberry32(level));
      if (!s) continue;
      expect(TELLS[(s as { body: { id: keyof typeof TELLS } }).body.id].world).toBe('sweet');
    }
    expect(worldStep('tell', 5, 'sweet', mulberry32(1))).not.toBeNull();
  });

  it('the worlds 1-2, the note and the other steps: the planner\'s', () => {
    expect(worldStep('en_tap', 3, 'fairy', mulberry32(1))).toBeNull();
    expect(worldStep('en_tap', 3, 'forest', mulberry32(1))).toBeNull();
    expect(worldStep('note', 3, 'sea', mulberry32(1))).toBeNull();
    expect(worldStep('en_give', 3, 'sweet', mulberry32(1))).toBeNull();
  });
});
