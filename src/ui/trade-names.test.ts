// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { WORLD_WINGS_IDS } from '../game/world-wings';
import { WORLD_POTION_IDS } from '../game/shop';
import type { Trades } from '../game/trade';
import { isSharedKey } from './strings';
import { findName } from './trade';

const worlds = import.meta.glob<{ TRADES: Trades }>('../worlds/*/trade.ts', { eager: true });
const offers = Object.values(worlds).flatMap((m) => Object.values(m.TRADES).flat());

describe('the names on the cards of a trade', () => {
  it('names every find a resident asks or gives', () => {
    const kinds = offers.flatMap((o) => [...Object.keys(o.need), ...(o.gives !== 'stars' && 'find' in o.gives ? [o.gives.find] : [])]);
    expect(kinds.length).toBeGreaterThan(0);
    for (const k of kinds) expect(isSharedKey(`find_${k}`), k).toBe(true);
  });

  it('names every thing and potion of a card', () => {
    const things = offers.flatMap((o) => (o.gives !== 'stars' && 'item' in o.gives ? [o.gives.item] : []));
    for (const id of [...things, ...WORLD_WINGS_IDS]) expect(isSharedKey(`gift_${id}`), id).toBe(true);
    for (const id of WORLD_POTION_IDS) expect(isSharedKey(`brew_${id}`), id).toBe(true);
  });

  it('says how many when more than one is meant', () => {
    expect(findName('butterfly', 3)).toBe('Метелики ×3');
    expect(findName('fairyflower')).toBe('Феїна квітка');
    expect(findName('treefeather', 1)).toBe('Золоте перо Древа');
  });
});
