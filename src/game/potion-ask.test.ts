/**
 * The residents' asks of a potion (part C2 of the cauldron, ./potion-ask.ts): off while the worlds' potions wait for
 * their places; a hint while the potion's world is not open (a promise), the cat's reminder once it opens, the ask,
 * the potion given from the stock - and a point of the resident's world, of the whole only (./explore.ts). The first
 * star dust named once in the whole game (./stardust.ts).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { WORLD_POTIONS } from './cauldron';
import { POTION_ASKS, askBy, askOf, askStage, canGive, givePotion, markHint, promises, remindNow } from './potion-ask';
import { WORLD_OF_POTION } from './shop';
import { exploreOf, halfExplored } from './explore';
import { giveStardust } from './stardust';
import type { ArtifactWorld } from './artifacts';
import { strings as forestStrings } from '../worlds/forest/strings';
import { strings as seaStrings } from '../worlds/sea/strings';
import { strings as sweetStrings } from '../worlds/sweet/strings';
import { strings as skyStrings } from '../worlds/sky/strings';

const part = () => ({ quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null });
const open = (...ids: string[]): Save => { const s = defaultSave(); s.worlds = Object.fromEntries(ids.map((w) => [w, part()])) as never; return s; };
const ORDER = ['fairy', 'hub', 'forest', 'sea', 'sweet', 'sky'];

beforeEach(() => { WORLD_POTIONS.on = true; });
afterEach(() => { WORLD_POTIONS.on = true; });

describe('who asks what', () => {
  it('one resident of each world 2-5; a potion of the next world, the sky (the last) one of the world before it', () => {
    expect(POTION_ASKS.map((a) => a.world)).toEqual(['forest', 'sea', 'sweet', 'sky']);
    for (const a of POTION_ASKS) {
      const mine = ORDER.indexOf(a.world), its = ORDER.indexOf(WORLD_OF_POTION[a.potion]);
      expect(its).toBe(a.world === 'sky' ? mine - 1 : mine + 1);
    }
    expect(askOf('forest')?.who).toBe('mudrena');
    expect(askBy('veterok')?.potion).toBe('light');
  });

  it('a hint exactly where its line is: the sky\'s has none (with the free pass she may come there before the Sweet Land)', () => {
    const tables: Record<string, { table: { uk: object; ru: object } }> = { forest: forestStrings, sea: seaStrings, sweet: sweetStrings, sky: skyStrings };
    for (const a of POTION_ASKS) {
      const t = tables[a.world].table, key = `${a.who}_potion_hint`;
      expect(key in t.uk, a.who).toBe(a.hint !== false);
      expect(key in t.ru, a.who).toBe(a.hint !== false);
    }
    expect(askBy('veterok')?.hint).toBe(false);
  });

  it('off while the worlds\' potions wait for their places: no hint, no ask, no point', () => {
    WORLD_POTIONS.on = false;
    const s = open('fairy', 'hub', 'forest');
    expect(askStage(s, askBy('mudrena')!)).toBe('off');
    expect(exploreOf(s, { id: 'forest', shelf: 1, secrets: ['a', 'b'] } as ArtifactWorld).ask).toEqual({ got: 0, of: 0 });
  });
});

describe('the hint, the promise, the reminder, the ask', () => {
  it('a hint while the sea is not open; the promise in the book; the sea open - the cat reminds once, then the ask', () => {
    const s = open('fairy', 'hub', 'forest'), mudrena = askBy('mudrena')!, ws = s.worlds.forest;
    expect(askStage(s, mudrena)).toBe('hint');
    expect(promises(s)).toEqual([]);                     // not hinted yet: nothing promised
    markHint(ws, mudrena);
    expect(promises(s)).toEqual([mudrena]);
    expect(remindNow(s, ws, mudrena)).toBe(false);       // the sea not open: nothing to remind of
    s.worlds.sea = part() as never;
    expect(askStage(s, mudrena)).toBe('ask');
    expect(promises(s)).toEqual([]);                     // brewable now: no longer a promise, a recipe
    expect(remindNow(s, ws, mudrena)).toBe(true);
    expect(remindNow(s, ws, mudrena)).toBe(false);       // once
  });

  it('no hint, no reminder: the sea open before she met Mudrena - the ask straight away, nothing to remind of', () => {
    const s = open('fairy', 'hub', 'forest', 'sea'), mudrena = askBy('mudrena')!;
    expect(askStage(s, mudrena)).toBe('ask');
    expect(remindNow(s, s.worlds.forest, mudrena)).toBe(false);
  });

  it('given from the stock: one potion less, the ask given for ever; none in the stock - nothing given', () => {
    const s = open('fairy', 'hub', 'forest', 'sea'), mudrena = askBy('mudrena')!, ws = s.worlds.forest;
    expect(canGive(s, mudrena)).toBe(false);
    expect(givePotion(s, ws, mudrena)).toBe(false);
    s.supplies = { bubbles: 2 };
    expect(givePotion(s, ws, mudrena)).toBe(true);
    expect(s.supplies).toEqual({ bubbles: 1 });
    expect(askStage(s, mudrena)).toBe('given');
    expect(givePotion(s, ws, mudrena)).toBe(false);      // never asked again
    s.supplies = {};
    const sky = open('fairy', 'hub', 'forest', 'sea', 'sweet', 'sky'), veterok = askBy('veterok')!;
    sky.supplies = { light: 1 };
    expect(givePotion(sky, sky.worlds.sky, veterok)).toBe(true);
    expect(sky.supplies).toEqual({});                    // the last one: its count gone, not a zero
  });
});

describe('the point of the ask (the explorer\'s key)', () => {
  it('of the whole only: the half that wakes the next arch is counted without it', () => {
    const s = open('fairy', 'hub', 'forest', 'sea'), w = { id: 'forest', shelf: 1, secrets: ['a', 'b', 'c', 'd'] } as ArtifactWorld;
    const before = exploreOf(s, w);
    expect(before.ask).toEqual({ got: 0, of: 1 });
    expect(before.of).toBe(4 + 4 + 1 + 1);               // the secrets, the steps of the stars, the ask, the potion's place
    expect(before.need).toBe(4);                         // half of the 8 without the ask and the place
    s.worlds.forest.flags.a = true; s.worlds.forest.flags.b = true; s.worlds.forest.flags.c = true; s.worlds.forest.flags.d = true;
    expect(halfExplored(exploreOf(s, w))).toBe(true);
    s.supplies = { bubbles: 1 };
    givePotion(s, s.worlds.forest, askBy('mudrena')!);
    expect(exploreOf(s, w).ask).toEqual({ got: 1, of: 1 });
  });
});

describe('the first star dust (./stardust.ts)', () => {
  it('named once in the whole game: the world it was found in keeps the mark', () => {
    const s = open('fairy', 'hub', 'forest');
    expect(giveStardust(s, s.worlds.fairy)).toBe(true);
    expect(giveStardust(s, s.worlds.fairy)).toBe(false);
    expect(giveStardust(s, s.worlds.forest)).toBe(false);   // another world: still not the first
    expect(s.stash).toEqual({ stardust: 3 });
  });
});
