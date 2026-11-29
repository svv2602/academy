/**
 * The garden by the Tree (part C3 of the cauldron, ./garden.ts): a bed a world, shown once it is open; the first seed
 * once; seed, sprout, ripe over two days; five fruits picked into the stash; all picked - sown again that day; a day
 * missed loses nothing.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { GARDEN_BEDS, GARDEN_FRUITS, anyRipe, fruitsLeft, pick, shownBeds, sowFirst, stageOf } from './garden';
import { COLLECT_KINDS } from './collections';

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {}, pos: null });
const open = (...ids: string[]): Save => { const s = defaultSave(); s.worlds = Object.fromEntries(ids.map((w) => [w, part()])) as never; return s; };

describe('the garden by the Tree', () => {
  it('a bed a world, its fruit of that world, grown (never laid out); shown once its world is open', () => {
    expect(GARDEN_BEDS.map((b) => b.world)).toEqual(['fairy', 'forest', 'sea', 'sweet', 'sky']);
    for (const b of GARDEN_BEDS) { expect(COLLECT_KINDS[b.fruit].world).toBe(b.world); expect('grown' in COLLECT_KINDS[b.fruit]).toBe(true); }
    expect(shownBeds(open('fairy', 'hub', 'forest')).map((b) => b.world)).toEqual(['fairy', 'forest']);
  });

  it('the first seed once, only of an open world with a bed; seed, sprout, ripe', () => {
    const s = open('fairy', 'hub');
    expect(sowFirst(s, 'hub', '2026-11-29')).toBe(false);          // the hub has no bed
    expect(sowFirst(s, 'forest', '2026-11-29')).toBe(false);       // not open
    expect(stageOf(s, 'fairy', '2026-11-29')).toBe('none');
    expect(sowFirst(s, 'fairy', '2026-11-29')).toBe(true);
    expect(sowFirst(s, 'fairy', '2026-11-30')).toBe(false);        // once
    expect(stageOf(s, 'fairy', '2026-11-29')).toBe('seed');
    expect(stageOf(s, 'fairy', '2026-11-30')).toBe('sprout');
    expect(stageOf(s, 'fairy', '2026-12-01')).toBe('ripe');
    expect(stageOf(s, 'fairy', '2026-12-09')).toBe('ripe');        // never wilts
    expect(fruitsLeft(s, 'fairy', '2026-11-30')).toBe(0);
    expect(anyRipe(s, '2026-11-30')).toBe(false);
    expect(anyRipe(s, '2026-12-01')).toBe(true);
  });

  it('five fruits picked into the stash; the last sows it again that day', () => {
    const s = open('fairy', 'hub');
    sowFirst(s, 'fairy', '2026-11-29');
    expect(pick(s, 'fairy', '2026-11-30')).toBeNull();              // a sprout: nothing to pick
    for (let i = 1; i < GARDEN_FRUITS; i++) expect(pick(s, 'fairy', '2026-12-02')).toBe('picked');
    expect(fruitsLeft(s, 'fairy', '2026-12-02')).toBe(1);
    expect(pick(s, 'fairy', '2026-12-02')).toBe('all');
    expect(s.stash).toEqual({ fairyflower: GARDEN_FRUITS });
    expect(s.garden).toEqual({ fairy: { planted: '2026-12-02', picked: 0 } });
    expect(stageOf(s, 'fairy', '2026-12-02')).toBe('seed');
    expect(pick(s, 'fairy', '2026-12-02')).toBeNull();
  });
});
