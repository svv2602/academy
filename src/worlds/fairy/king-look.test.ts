// The mushroom king's look (./king-look.ts) is one in his world and in the Great Tree's final chapter
// (src/worlds/hub/final.ts): the chapter cannot read the first world's folder, so the two are held equal here.
import { describe, expect, it } from 'vitest';
import { KING_HIDDEN, KING_REGALIA, KING_TINT } from './king-look';
import { RESIDENTS } from '../hub/final';

describe('the mushroom king\'s look', () => {
  it('is the same in the final chapter at the Great Tree', () => {
    const look = RESIDENTS.find((r) => r.id === 'mushking')!.look;
    expect(look).toMatchObject({ kind: 'model', tint: KING_TINT, hide: KING_HIDDEN, regalia: KING_REGALIA });
  });
  it('is a chestnut cap with a crown, not the kit\'s pink one with a mushroom in hand', () => {
    expect(KING_TINT.MushroomKing_Secondary).not.toBe('#fff3e0');
    expect(KING_HIDDEN).toBe('Mushroom');
    expect(KING_REGALIA.mantle).toBeUndefined();
  });
});
