// The queen's look (./queen-look.ts) is one in her world and in the Great Tree's final chapter (src/worlds/hub/final.ts):
// the chapter cannot read the first world's folder, so the two are held equal here.
import { describe, expect, it } from 'vitest';
import { QUEEN_LOOK, QUEEN_REGALIA } from './queen-look';
import { RESIDENTS } from '../hub/final';

describe('the queen\'s look', () => {
  it('is the same in the final chapter at the Great Tree', () => {
    const look = RESIDENTS.find((r) => r.world === 'fairy' && r.shelf === 0)!.look;
    expect(look).toMatchObject({ kind: 'adult', ...QUEEN_LOOK, regalia: QUEEN_REGALIA });
  });
  it('is not the kit\'s olive outfit of a famous fairy any more: lilac with gold, a mantle, her crown', () => {
    expect(QUEEN_LOOK.dress).not.toBe('#ffd54f');
    expect(QUEEN_REGALIA).toMatchObject({ mantle: expect.any(String), crown: expect.any(Number) });
  });
});
