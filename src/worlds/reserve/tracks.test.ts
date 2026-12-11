/**
 * Burmylo's trail (./tracks.ts): for every seed it runs inside the forest, and its end - where the cards of «Чий це
 * слід?» stand, a little beyond the last find - keeps clear of the oak in the forest's middle (./scenery.ts: the walkthrough
 * found the oak's crown on the cards' place, 2026-12-11). The finds go 3-5 by the level of «Класифікація».
 */
import { describe, expect, it } from 'vitest';
import { lengthOf } from '../../game/trail';
import { HOMES, LANDS } from './layout';
import { findsFor, trailOf } from './tracks';

const OAK = { x: LANDS.forest.x - 2, z: LANDS.forest.z - 3 }, CROWN = 3.4;

describe('Burmylo\'s trail', () => {
  it('runs inside the forest; its end and the cards beyond it stand clear of the oak and its crown', () => {
    for (let seed = 0; seed < 500; seed++) {
      const line = trailOf(HOMES.burmylo, seed), f = LANDS.forest;
      for (const p of line) expect(Math.hypot(p.x - f.x, p.z - f.z), `seed ${seed}`).toBeLessThan(f.r);
      const a = line[line.length - 2], b = line[line.length - 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      const cards = { x: b.x + ((b.x - a.x) / len) * 2.6, z: b.z + ((b.z - a.z) / len) * 2.6 };
      expect(Math.hypot(cards.x - f.x, cards.z - f.z), `seed ${seed}: the cards in the forest`).toBeLessThan(f.r);
      expect(Math.hypot(cards.x - OAK.x, cards.z - OAK.z), `seed ${seed}: the cards off the oak`).toBeGreaterThan(CROWN + 2);
      expect(lengthOf(line)).toBeGreaterThan(15);
    }
  });

  it('3-5 finds by the level', () => {
    expect([1, 2, 3, 4, 5].map(findsFor)).toEqual([3, 3, 4, 4, 5]);
  });
});
