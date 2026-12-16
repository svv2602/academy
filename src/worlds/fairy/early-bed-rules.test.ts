import { describe, expect, it } from 'vitest';
import { defaultWorld } from '../../core/save';
import { SEED_STEP_S, bedCalls, bedShown, growSeedbed, rabbitCame, seedDue, seedbedOf, stepSeedbed, type Seedbed } from './early-bed-rules';

const world = (unicorn: number, o: { final?: boolean; seed?: boolean; seedbed?: unknown } = {}) => {
  const w = { ...defaultWorld(), quests: { unicorn }, final: !!o.final, flags: o.seed ? { bed_seed: true } : {} } as unknown as Record<string, unknown> & Parameters<typeof seedDue>[0];
  if (o.seedbed !== undefined) w.seedbed = o.seedbed;
  return w;
};

describe('«своё» before the glade: the bed by the first world\'s wicket', () => {
  it('the cat\'s seed is due once the unicorn\'s chain is done, before the finale, once', () => {
    expect(seedDue(world(0))).toBe(false);                           // the butterflies not yet (its story left the chain, A3c 2026-12-15)
    expect(seedDue(world(1))).toBe(true);
    expect(seedDue(world(1, { seed: true }))).toBe(false);
    expect(seedDue(world(1, { final: true }))).toBe(false);
  });
  it('the bed stands with the seed given, until the finale (then it is the glade\'s)', () => {
    expect(bedShown(world(1))).toBe(false);
    expect(bedShown(world(1, { seed: true }))).toBe(true);
    expect(bedShown(world(1, { seed: true, final: true }))).toBe(false);
  });
  it('a damaged bed is none', () => {
    for (const bad of [null, 7, 'x', {}, { plant: 'rose', steps: 0, day: '2026-12-07' }, { plant: 'carrot', steps: 3, day: '2026-12-07' }, { plant: 'carrot', steps: 1.5, day: '2026-12-07' }, { plant: 'carrot', steps: 0, day: 'today' }])
      expect(seedbedOf(world(1, { seedbed: bad })), JSON.stringify(bad)).toBeNull();
    expect(seedbedOf(world(1, { seedbed: { plant: 'carrot', steps: 1, day: '2026-12-07' } }))).toEqual({ plant: 'carrot', steps: 1, day: '2026-12-07' });
  });
  it('a step only on a day later than the last step\'s; ripe stays; the rabbit comes when ripe', () => {
    const b: Seedbed = { plant: 'carrot', steps: 0, day: '2026-12-07' };
    expect(growSeedbed(b, '2026-12-07')).toBe(false);
    expect(growSeedbed(b, '2026-12-06')).toBe(false);              // clocks put back: nothing
    expect(growSeedbed(b, '2026-12-08')).toBe(true);
    expect(rabbitCame(b)).toBe(false);
    expect(growSeedbed(b, '2026-12-09')).toBe(true);
    expect(b).toEqual({ plant: 'carrot', steps: 2, day: '2026-12-09' });
    expect(rabbitCame(b)).toBe(true);
    expect(growSeedbed(b, '2026-12-10')).toBe(false);
  });
  it('it grows in the same game (2026-12-16): a step every SEED_STEP_S, ripe in about half a minute, the day kept', () => {
    expect(SEED_STEP_S * 2).toBeGreaterThanOrEqual(25);
    expect(SEED_STEP_S * 2).toBeLessThanOrEqual(30);
    const b: Seedbed = { plant: 'carrot', steps: 0, day: '2026-12-07' };
    expect(stepSeedbed(b, '2026-12-07')).toBe(true);             // not by the day: by the time of this visit
    expect(stepSeedbed(b, '2026-12-07')).toBe(true);
    expect(b).toEqual({ plant: 'carrot', steps: 2, day: '2026-12-07' });
    expect(rabbitCame(b)).toBe(true);
    expect(stepSeedbed(b, '2026-12-07')).toBe(false);            // ripe stays; none is no step either
    expect(stepSeedbed(null, '2026-12-07')).toBe(false);
  });
  it('the sparkles lead to the bed: the seed in her hands, or the ripe carrot whose rabbit she has not met', () => {
    const ws = world(1, { seed: true });
    expect(bedCalls(ws, null, 1, false)).toBe(true);             // the seed waits to be planted
    expect(bedCalls(ws, null, 0, false)).toBe(false);            // nothing in her hands, nothing planted
    expect(bedCalls(ws, { plant: 'carrot', steps: 1, day: '2026-12-07' }, 0, false)).toBe(false);   // growing: the friends go on
    const ripe: Seedbed = { plant: 'carrot', steps: 2, day: '2026-12-07' };
    expect(bedCalls(ws, ripe, 0, false)).toBe(true);
    expect(bedCalls(ws, ripe, 0, true)).toBe(false);             // met
    expect(bedCalls(world(1), null, 1, false)).toBe(false);      // no bed stands
  });
});
