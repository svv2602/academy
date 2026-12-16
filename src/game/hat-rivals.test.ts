import { describe, expect, it } from 'vitest';
import { GEAR } from './gear';
import { HAT_RIVALS, HAT_SPARES } from './hat-rivals';

describe('the head things that quarrel with the winter hat', () => {
  it('every head thing of the game is a rival unless it is named a spare', () => {
    const heads = Object.entries(GEAR).filter(([, v]) => v.slot === 'head').map(([k]) => k);
    expect(heads.filter((id) => !HAT_RIVALS.has(id) && !HAT_SPARES.includes(id))).toEqual([]);
    expect([...HAT_RIVALS].filter((id) => !heads.includes(id))).toEqual([]);
  });
});
