/**
 * The guests of the glade (./visitor-rules.ts): the customer's pairs, a place for each off the plot and the way, the field
 * read through.
 */
import { describe, expect, it } from 'vitest';
import { GUESTS } from '../../game/build/guests';
import { GARDEN_PLANTS as PLANTS, WORLD_PLANTS } from '../../game/build/plants';
import { RADIUS, kept } from './layout';
import { GUEST_OF, guestOf, HOMES, PLANT_OF, guestsOf } from './visitor-rules';

describe('the guests of the glade', () => {
  it('the customer\'s pairs: carrot - rabbit, pumpkin - mouse, sunflower - tit, strawberry - snail; one each way', () => {
    expect(GUEST_OF).toEqual({ carrot: 'rabbit', pumpkin: 'mouse', sunflower: 'tit', strawberry: 'snail' });
    expect(new Set(PLANTS.map((p) => GUEST_OF[p]))).toEqual(new Set(GUESTS));
    for (const p of PLANTS) expect(PLANT_OF[GUEST_OF[p]]).toBe(p);
  });
  it('the worlds\' own plants bring no guest (their crops feed the worlds\' pets)', () => {
    for (const p of WORLD_PLANTS) expect(guestOf(p), p).toBeNull();
    for (const p of PLANTS) expect(guestOf(p)).toBe(GUEST_OF[p]);
  });
  it('each lives on the meadow, off the plot and the way to the wicket (1 m clear), 3 m from another', () => {
    for (const id of GUESTS) {
      const h = HOMES[id];
      expect(kept(h.x, h.z, 1), id).toBe(false);
      expect(Math.hypot(h.x, h.z)).toBeLessThan(RADIUS - 3);
      for (const o of GUESTS) if (o !== id) expect(Math.hypot(h.x - HOMES[o].x, h.z - HOMES[o].z)).toBeGreaterThanOrEqual(3);
    }
  });
  it('the field: not a list - none; strangers and repeats dropped', () => {
    expect(guestsOf({ guests: 'rabbit' })).toEqual([]);
    expect(guestsOf({ guests: ['rabbit', 'cat', 'rabbit', 'snail', 3] })).toEqual(['rabbit', 'snail']);
  });
});
