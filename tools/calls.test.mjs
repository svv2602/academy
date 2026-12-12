// The measure of the draw calls (tools/calls.mjs, a tool for a person): it holds whatever would come over the start, so
// that a new card of the start breaks this test, not the measure silently (2026-12-04: the card of the achievement
// first_shard held its start, the measure never came to the world). The tool runs on import, so it is read as text.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const calls = readFileSync(new URL('./calls.mjs', import.meta.url), 'utf8');
const debug = readFileSync(new URL('../src/game/debug.ts', import.meta.url), 'utf8');

describe('tools/calls.mjs holds the start', () => {
  it('holds every lever of the tab the game has (src/game/debug.ts *_HOLD): the gift, the deal, the break, the stars, the trades', () => {
    const levers = [...debug.matchAll(/export const \w+_HOLD = '(amw-[\w-]+)'/g)].map((m) => m[1]).sort();
    expect(levers.length).toBeGreaterThanOrEqual(5);
    const list = /export const START_HOLDS = \[([^\]]*)\]/.exec(calls);
    expect(list, 'the list START_HOLDS of tools/calls.mjs').not.toBeNull();
    const held = [...list[1].matchAll(/'(amw-[\w-]+)'/g)].map((m) => m[1]).sort();
    expect(held).toEqual(levers);
  });

  it('sets them before the page loads, and holds the scenes of the achievements as soon as the game is there', () => {
    const init = /addInitScript\(([\s\S]*?)\}, \[JSON\.stringify\(save\), START_HOLDS(?:, \w+)*\]\)/.exec(calls);
    expect(init, 'the init script of the page, given START_HOLDS').not.toBeNull();
    expect(init[1]).toMatch(/sessionStorage\.setItem\(k, '1'\)/);
    expect(init[1]).toMatch(/\.ach\.hold\(\)/);
  });
});
