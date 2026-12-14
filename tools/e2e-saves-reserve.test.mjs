// @vitest-environment happy-dom
// The save of the reserve done (tools/e2e-saves.mjs WORLD_DONE.reserve), as the part "reserve-late" starts it, held to
// the world's own lists.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { FRIENDS, FEATHERS, FINALE } from '../src/worlds/reserve/index';
import { RESERVE_INFO } from '../src/worlds/reserve/meta';
import { SAPLING_MARK, readSapling } from '../src/worlds/reserve/sapling';
import { RESERVE_CHAINS, RESERVE_DONE_FLAGS, RESERVE_GLADE_SAID, RESERVE_PET, WORLD_DONE } from './e2e-saves.mjs';

vi.mock('../src/game/fx', () => ({ glowTex: null, Sparks: class {} }));

describe('the reserve done', () => {
  it('has every chain of the world finished', () => {
    expect(RESERVE_CHAINS).toEqual(Object.fromEntries(FRIENDS.map((c) => [c.id, c.steps.length])));
  });

  it('has its feathers, secrets and pet', () => {
    for (const f of FEATHERS) { expect(RESERVE_DONE_FLAGS).toContain(f.flag); expect(RESERVE_DONE_FLAGS).toContain(f.hint); }
    for (const id of RESERVE_INFO.secrets) expect(RESERVE_DONE_FLAGS).toContain(id);
    expect(readFileSync('src/worlds/reserve/index.ts', 'utf8')).toContain(`species: '${RESERVE_PET}'`);
    expect(FINALE).toBe('final');
  });

  it('has the first words of the glade said', () => {
    const words = readFileSync('src/worlds/glade/words.ts', 'utf8');
    for (const k of RESERVE_GLADE_SAID) expect(words).toContain(`'${k}'`);
    const { flags } = WORLD_DONE.reserve().worlds.glade;
    for (const k of RESERVE_GLADE_SAID) expect(flags[`said_${k}`]).toBe(true);
  });

  it('has the sapling planted today and answered, its days not begun', () => {
    const ws = WORLD_DONE.reserve().worlds.reserve, st = readSapling(ws.marks[SAPLING_MARK]);
    expect(st).toMatchObject({ stage: 1, answered: true });
    expect(ws.marks.camera).toBeUndefined();
    expect(ws.final).toBe(true);
  });
});
