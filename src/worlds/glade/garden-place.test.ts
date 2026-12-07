import { describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { seedsOf } from '../../game/gifts';
import { createGardenPlace } from './garden-place';
import type { GladePets } from './pets-here';
import type { GladePlot } from './plot';
import type { PetFeed } from './pet-feed';
import type { Visitors } from './visitors';

/** The handler of the tasks of her plot (./garden-place.ts) over a plot, guests and pets of its own. */
function place(o: { empty?: number; guests?: string[]; pets?: string[] } = {}) {
  const save = defaultSave(), ws = defaultWorld();
  const g = { save, ws, persist: vi.fn() } as unknown as Game;
  let empty = o.empty ?? 2;
  const planted: string[] = [];
  const plot = {
    catPlant: (n: number, plant: string) => { const k = Math.min(n, empty); empty -= k; for (let i = 0; i < k; i++) planted.push(plant); return k; },
    beds: () => ({ all: empty + planted.length, planted: planted.length }),
    setBeds: vi.fn(),
  } as unknown as GladePlot;
  const guests = o.guests ?? ['rabbit', 'mouse'], pets = o.pets ?? ['owlet'];
  const treated: string[] = [];
  const visitors = { treat: (who: readonly string[] | 'all') => { const t = guests.filter((x) => who === 'all' || who.includes(x)); treated.push(...t); return t.length; }, ids: () => guests } as unknown as Visitors;
  const gp = { levers: { list: () => pets.map((id) => ({ id, look: 'figure', at: [0, 0], home: [0, 0], joys: 0 })), joy: () => true } } as unknown as GladePets;
  const feed = { treat: (who: readonly string[] | 'all') => { const t = pets.filter((x) => who === 'all' || who.includes(x)); treated.push(...t); return t.length; } } as unknown as PetFeed;
  return { g, save, planted, treated, plot, ...createGardenPlace(g, plot, visitors, gp, feed) };
}

describe('the right answer of a task of her plot changes the glade', () => {
  it('plant: the cat plants the empty beds with his seeds, hers untouched; no more than there are empty', () => {
    const p = place({ empty: 2 });
    p.save.seeds = { carrot: 1 };
    expect(p.place.reward('plant', 3, { plant: 'pumpkin' })).toEqual({ done: 2 });
    expect(p.planted).toEqual(['pumpkin', 'pumpkin']);
    expect(seedsOf(p.save)).toEqual({ carrot: 1 });
    expect(p.levers.last()).toMatchObject({ kind: 'plant', n: 3, done: 2 });
    expect(place().place.reward('plant', 1)).toEqual({ done: 1 });            // a carrot when no plant is named
  });
  it('seeds: into her hands, of the plant named (a carrot without)', () => {
    const p = place();
    expect(p.place.reward('seeds', 3, { plant: 'sunflower' })).toEqual({ done: 3 });
    p.place.reward('seeds', 2);
    expect(seedsOf(p.save)).toEqual({ sunflower: 3, carrot: 2 });
  });
  it('treat: the guests and pets named, or all of them; nothing written', () => {
    const p = place();
    const before = JSON.stringify(p.save);
    expect(p.place.reward('treat', 1, { who: ['rabbit', 'owlet'] })).toEqual({ done: 2 });
    expect(p.place.reward('treat', 3, { who: 'all' })).toEqual({ done: 3 });
    expect(p.treated).toEqual(['rabbit', 'owlet', 'rabbit', 'mouse', 'owlet']);
    expect(JSON.stringify(p.save)).toBe(before);
  });
  it('the state the tasks read; the pets living here; the walkthrough\'s plot', () => {
    const p = place({ empty: 3 });
    p.place.reward('plant', 1);
    expect(p.levers.state()).toMatchObject({ beds: 3, planted: 1, empty: 2, guests: ['rabbit', 'mouse'], pets: ['owlet'] });
    expect(p.place.pets()).toEqual(['owlet']);
    p.levers.set({ beds: 2, planted: 1, seeds: 0 });
    expect(p.plot.setBeds).toHaveBeenCalledWith(2, 1);
    expect(p.save.seeds).toBeUndefined();
    expect((p.g.ws as unknown as Record<string, unknown>).guests).toEqual([]);
  });
});
