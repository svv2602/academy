/**
 * The garden of «Моя галявина» as the customer's word of 2026-12-09 asks it («ок, делаем сразу все пункты по максимуму»):
 * a picked bed stays empty for a new seed (./harvest.ts), the seeds chosen by their kinds (./plot-rules.ts seedKinds),
 * her very first carrot grown ripe in the same visit (quickFirst) - not the bed moved from the first world's wicket, not
 * a bed the cat plants - and the treats of the kitchen (./kitchen-rules.ts).
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld } from '../../core/save';
import { PLANTS } from '../../game/build/plants';
import { MOVED_TO, moveSeedbed } from './early-move';
import { pick } from './harvest';
import { COOK_COST, TREATS_MAX, canCook, cook, eatTreat, treatsOf } from './kitchen-rules';
import { QUICK_FLAG, quickFirst, seedKinds, type BedState } from './plot-rules';

describe('the garden: a picked bed waits for a new seed', () => {
  it('picking takes the crop and leaves the bed empty (its state gone, nothing else of the place touched)', () => {
    const ws: Record<string, unknown> = {}, beds: Record<string, BedState> = { '3,7': { plant: 'carrot', steps: 2, day: '2026-12-08' } };
    expect(pick(ws, beds, 3, 7, '2026-12-09')).toEqual({ plant: 'carrot', first: true });
    expect(beds).toEqual({});
    expect(ws.crops).toEqual({ carrot: 1 });
  });
});

describe('the garden: the seeds she plants', () => {
  it('one kind - planted at once; several - their kinds in the order of the plants, for a card of their pictures', () => {
    expect(seedKinds({ carrot: 2 }, PLANTS)).toEqual(['carrot']);
    expect(seedKinds({ strawberry: 1, carrot: 0, pumpkin: 3, raspberry: 1 }, PLANTS)).toEqual(['pumpkin', 'strawberry', 'raspberry']);
    expect(seedKinds({}, PLANTS)).toEqual([]);
  });
});

describe('the garden: her first carrot ripe in the same visit', () => {
  it('a carrot, while no carrot was picked and the quick growth not given yet; not another plant', () => {
    expect(quickFirst({}, 'carrot')).toBe(true);
    expect(quickFirst({}, 'pumpkin')).toBe(false);
    expect(quickFirst({ first: { carrot: '2026-12-08' } }, 'carrot')).toBe(false);
    expect(quickFirst({ flags: { [QUICK_FLAG]: true } }, 'carrot')).toBe(false);
    expect(quickFirst({ first: 'broken' }, 'carrot')).toBe(true);
  });

  it('the bed moved from the first world\'s wicket keeps its days: the move gives no quick growth, her own carrot after it still has it', () => {
    const s = defaultSave();
    s.worlds.fairy = { ...defaultWorld(), final: true, flags: { bed_seed: true }, seedbed: { plant: 'carrot', steps: 1, day: '2026-12-08' } } as never;
    const glade: Record<string, unknown> = {};
    expect(moveSeedbed(s, glade)).toBe(true);
    // the moved bed: its own step and day, no flag of the quick growth
    expect((glade.beds as Record<string, BedState>)[`${MOVED_TO.x},${MOVED_TO.z}`]).toEqual({ plant: 'carrot', steps: 1, day: '2026-12-08' });
    expect((glade.flags as Record<string, unknown>)[QUICK_FLAG]).toBeUndefined();
    // a carrot she plants herself on the glade, no carrot picked yet: the quick growth is hers
    expect(quickFirst(glade, 'carrot')).toBe(true);
  });

  it('the moved bed ripe and picked first: her carrot after it grows by the days', () => {
    const s = defaultSave();
    s.worlds.fairy = { ...defaultWorld(), final: true, flags: { bed_seed: true }, seedbed: { plant: 'carrot', steps: 2, day: '2026-12-08' } } as never;
    const glade: Record<string, unknown> = {};
    moveSeedbed(s, glade);
    expect(pick(glade, glade.beds as Record<string, BedState>, MOVED_TO.x, MOVED_TO.z, '2026-12-09')).toEqual({ plant: 'carrot', first: true });
    expect(quickFirst(glade, 'carrot')).toBe(false);
  });
});

describe('the kitchen: treats from her crop', () => {
  it('cooks from COOK_COST crops, the largest store first; one treat more; none without the crops', () => {
    const ws: Record<string, unknown> = { crops: { carrot: 1 } };
    expect(canCook(ws)).toBe(false);
    expect(cook(ws)).toBeNull();
    ws.crops = { carrot: 1, pumpkin: 3 };
    expect(COOK_COST).toBe(2);
    expect(cook(ws)).toEqual(['pumpkin', 'pumpkin']);
    expect(ws.crops).toEqual({ carrot: 1, pumpkin: 1 });
    expect(treatsOf(ws)).toBe(1);
    expect(cook(ws)?.sort()).toEqual(['carrot', 'pumpkin']);
    expect(ws.crops).toEqual({});
    expect(treatsOf(ws)).toBe(2);
  });

  it('up to TREATS_MAX treats; one eaten at a time; a damaged count reads 0', () => {
    const ws: Record<string, unknown> = { crops: { carrot: 40 }, treats: TREATS_MAX };
    expect(canCook(ws)).toBe(false);
    expect(eatTreat(ws)).toBe(true);
    expect(treatsOf(ws)).toBe(TREATS_MAX - 1);
    expect(canCook(ws)).toBe(true);
    const one: Record<string, unknown> = { treats: 1 };
    expect(eatTreat(one)).toBe(true);
    expect('treats' in one).toBe(false);
    expect(eatTreat(one)).toBe(false);
    for (const bad of [0, -1, 1.5, '3', null, 99]) { const w: Record<string, unknown> = { treats: bad }; expect(treatsOf(w)).toBe(0); expect('treats' in w).toBe(false); }
  });
});
