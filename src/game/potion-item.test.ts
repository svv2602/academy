/**
 * The place of a world's potion as an item of the description (./potion-item.ts): none while the places are off; on -
 * one item of kind `potion`, its id the place's flag, done by that flag, optional (the finale does not wait for it).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { WORLD_POTIONS } from './cauldron';
import { OPTIONAL_KINDS, finaleWaits } from './describe';
import { potionItems } from './potion-item';
import { placeFlag } from './potion-place';

afterEach(() => { WORLD_POTIONS.on = true; });

describe('the item of a potion\'s place', () => {
  it('none while the places are off: the walkthrough as before', () => {
    WORLD_POTIONS.on = false;
    expect(potionItems({ quests: {}, flags: {}, final: false }, 'sea', { x: 1, z: 2 })).toEqual([]);
  });

  it('on: walked to at its foot, done by the place\'s flag, optional', () => {
    WORLD_POTIONS.on = true;
    const ws = { quests: {}, flags: {} as Record<string, boolean>, final: false };
    const [item, ...rest] = potionItems(ws, 'sky', { x: 1, z: 2 });
    expect(rest).toEqual([]);
    expect([item.kind, item.id, item.how, item.at]).toEqual(['potion', placeFlag('sky'), 'walk', { x: 1, z: 2 }]);
    expect(item.done()).toBe(false);
    ws.flags[placeFlag('sky')] = true;
    expect(item.done()).toBe(true);
    expect(OPTIONAL_KINDS).toContain('potion');
    expect(finaleWaits(item)).toBe(false);
  });
});
