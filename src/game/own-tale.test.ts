/** A friend asks for help with its own trouble (the audit of 2026-12-22): a shared story only when no own one fits. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { RESIDENT_TALES } from '../s3/resident-tales';
import { ownTale } from './own-tale';
import { capOfLevel } from './tasks/number-cap';

const friends = [...new Set(RESIDENT_TALES.map((t) => t.who))];
const caps = (level: number) => ({ add: capOfLevel(level), sub: capOfLevel(level) });
const told = (who: string, level: number, cap: number) => ownTale(who, level, createRng('tale'), caps(cap)).body.id;

describe('the story a friend tells', () => {
  it('is its own on every level of the skill while her sums go to 8 or further, a lower one where its own of that level does not fit', () => {
    for (const cap of [2, 3, 4, 5]) for (const level of [1, 2, 3, 4, 5]) for (const who of friends) expect(told(who, level, cap), `${who} L${level} cap${cap}`).toMatch(new RegExp(`^${who}_own_`));
  });
  it('is the one of her level where that fits', () => {
    for (const who of friends) for (const level of [1, 2, 3, 4]) expect(told(who, level, 5)).toBe(`${who}_own_${level}`);
  });
});
