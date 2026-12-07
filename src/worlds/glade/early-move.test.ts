import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld } from '../../core/save';
import { loadBuild, topAt } from '../../game/build/grid';
import { MOVED_TO, moveSeedbed } from './early-move';
import { PLOT_SIZE } from './plot-rules';

const saveWith = (o: { final?: boolean; seed?: boolean; seedbed?: unknown }) => {
  const s = defaultSave();
  const f = { ...defaultWorld(), final: !!o.final, flags: o.seed ? { bed_seed: true } : {} } as unknown as Record<string, unknown>;
  if (o.seedbed !== undefined) f.seedbed = o.seedbed;
  s.worlds.fairy = f as never;
  return s;
};
const bedAt = (glade: Record<string, unknown>) => { const g = loadBuild(glade, PLOT_SIZE).grid!; return topAt(g, MOVED_TO.x, MOVED_TO.z)?.kind ?? null; };

describe('the bed by the first world\'s wicket moves to the glade', () => {
  it('after the finale, once: the bed in the front row with its step and day, the rabbit if it came, the first seed given', () => {
    const s = saveWith({ final: true, seed: true, seedbed: { plant: 'carrot', steps: 2, day: '2026-12-08' } }), glade: Record<string, unknown> = {};
    expect(moveSeedbed(s, glade)).toBe(true);
    expect(bedAt(glade)).toBe('bed');
    expect(glade.beds).toEqual({ [`${MOVED_TO.x},${MOVED_TO.z}`]: { plant: 'carrot', steps: 2, day: '2026-12-08' } });
    expect(glade.guests).toEqual(['rabbit']);
    expect(glade.flags).toEqual({ bed_moved: true, first_seed: true });
    expect(moveSeedbed(s, glade)).toBe(false);                       // once
    expect((s.worlds.fairy as unknown as Record<string, unknown>).seedbed).toBeTruthy();   // the first world only read
  });
  it('a sprout moves without the rabbit; an empty bed moves empty; no seed given - nothing', () => {
    const sprout: Record<string, unknown> = {};
    moveSeedbed(saveWith({ final: true, seed: true, seedbed: { plant: 'carrot', steps: 0, day: '2026-12-08' } }), sprout);
    expect(sprout.guests).toBeUndefined();
    const empty: Record<string, unknown> = {};
    expect(moveSeedbed(saveWith({ final: true, seed: true }), empty)).toBe(true);
    expect(bedAt(empty)).toBe('bed');
    expect(empty.beds).toBeUndefined();
    expect(moveSeedbed(saveWith({ final: true }), {})).toBe(false);
    expect(moveSeedbed(saveWith({ seed: true }), {})).toBe(false);   // before the finale
  });
  it('a plot with its front cell taken: the next free cell of the row; guests kept', () => {
    const glade: Record<string, unknown> = { guests: ['mouse'] };
    const s = saveWith({ final: true, seed: true, seedbed: { plant: 'carrot', steps: 2, day: '2026-12-08' } });
    // the front middle taken by a wall
    const first: Record<string, unknown> = {};
    moveSeedbed(saveWith({ final: true, seed: true }), first);
    glade.build = first.build;
    moveSeedbed(s, glade);
    expect(Object.keys(glade.beds as object)).toEqual([`0,${MOVED_TO.z}`]);
    expect(glade.guests).toEqual(['mouse', 'rabbit']);
  });
});
